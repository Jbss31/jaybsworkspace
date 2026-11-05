// Image Converter - część w procesie głównym Electrona: okna wyboru plików/folderów, nazwy plików wynikowych
// i rozmowa z procesem roboczym (image/worker.js), w którym działa sharp.
// Kanał IPC "img" (tylko z głównej ramki huba; moduł rozmawia z hubem przez postMessage "jaybs-img"), zdarzenia "img-event".
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const F = require("./core/formats");
const { outputPath } = require("./core/outname");

// fork(): utilityProcess z Electrona albo (w testach) child_process.fork - obie wersje mają postMessage/send, on("message"), on("exit")
function createWorkerClient(fork) {
  let child = null, seq = 0;
  const pend = new Map();
  function start() {
    if (child) return child;
    const c = fork();
    child = c;
    c.on("message", m => { const p = m && pend.get(m.id); if (!p) return; pend.delete(m.id); m.ok ? p.res(m.value) : p.rej(new Error(m.err || "Error")); });
    c.on("exit", code => {
      // tylko zadania wysłane do TEGO procesu (po restarcie nowy proces ma własne)
      const err = new Error("The image engine stopped unexpectedly (code " + code + "). It will restart with the next file.");
      for (const [id, p] of pend) if (p.c === c) { pend.delete(id); p.rej(err); }
      if (child === c) child = null;
    });
    return c;
  }
  function call(op, args) {
    return new Promise((res, rej) => {
      const id = ++seq;
      const c = start(); pend.set(id, { res, rej, c });
      try { (c.postMessage || c.send).call(c, { id, op, args }); } catch (e) { pend.delete(id); rej(e); }
    });
  }
  return { call, stop: () => { if (child) try { child.kill(); } catch {} child = null; } };
}

function createImageEngine({ fork, pickFiles, pickDir, reveal, emit }) {
  const w = createWorkerClient(fork);
  const made = new Set();      // pliki utworzone przez moduł (tylko je wolno pokazać w folderze)
  const taken = new Set();     // ścieżki zarezerwowane dla plików w trakcie zapisu
  const jobs = new Map();
  return {
    caps: () => w.call("caps"),
    probe: list => w.call("probe", { paths: (Array.isArray(list) ? list : []).filter(p => typeof p === "string" && F.IMAGE_EXT.test(p)).slice(0, 5000) }),
    preview: (p, settings) => w.call("preview", { path: String(p), settings: F.sanitize(settings) }),
    async start(job) {
      job = job || {};
      const id = String(job.id || ""), input = String(job.input || "");
      if (!id || !input || !F.IMAGE_EXT.test(input)) return { ok: false, error: "Invalid job." };
      const S = F.sanitize(job.settings);
      const outDir = job.outDir ? String(job.outDir) : null;
      if (outDir && !fs.existsSync(outDir)) return { ok: false, error: "The output folder does not exist: " + outDir };
      const out = outputPath(input, F.OUT[S.format].ext, outDir, fs.existsSync, taken);
      taken.add(out); jobs.set(id, out);
      emit({ id, phase: "convert", out });
      try {
        const r = await w.call("convert", { id, input, output: out, settings: S });
        if (r && r.ok) made.add(r.out);
        return r;
      } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
      finally { taken.delete(out); jobs.delete(id); }
    },
    cancel: id => { if (!jobs.has(String(id))) return false; w.call("cancel", { id: String(id) }).catch(() => {}); return true; },
    pickFiles, pickDir,
    reveal: p => { p = String(p || ""); if (made.has(p) && fs.existsSync(p)) { reveal(p); return true; } return false; },
    dispose: () => w.stop()
  };
}

// rejestracja w Electronie (wywoływane z main.js jedną linią)
function register({ ipcMain, dialog, shell, utilityProcess, getWin }) {
  const threads = String(Math.max(4, Math.min(16, (os.cpus() || []).length || 4)));
  const eng = createImageEngine({
    fork: () => utilityProcess.fork(path.join(__dirname, "worker.js"), [], { serviceName: "Jaybs Image Engine", env: Object.assign({}, process.env, { UV_THREADPOOL_SIZE: threads }) }),
    pickFiles: async () => {
      const r = await dialog.showOpenDialog(getWin(), { title: "Wybierz obrazy", properties: ["openFile", "multiSelections"], filters: [{ name: "Obrazy", extensions: ["png", "jpg", "jpeg", "jfif", "webp", "avif", "gif", "bmp", "tif", "tiff", "ico", "svg", "psd", "heic", "heif"] }, { name: "Wszystkie pliki", extensions: ["*"] }] });
      return r.canceled ? [] : r.filePaths;
    },
    pickDir: async () => {
      const r = await dialog.showOpenDialog(getWin(), { title: "Wybierz folder docelowy", properties: ["openDirectory", "createDirectory"] });
      return r.canceled ? null : r.filePaths[0];
    },
    reveal: p => shell.showItemInFolder(p),
    emit: ev => { try { getWin().webContents.send("img-event", ev); } catch {} }
  });
  ipcMain.handle("img", async (e, name, args) => {
    const win = getWin();
    if (!win || e.senderFrame !== win.webContents.mainFrame) return { ok: false, err: "Odrzucono" };
    if (!Array.isArray(args)) return { ok: false, err: "Niepoprawne argumenty" };
    const fn = { caps: 1, probe: 1, preview: 1, start: 1, cancel: 1, pickFiles: 1, pickDir: 1, reveal: 1 }[name] && eng[name];
    if (!fn) return { ok: false, err: "Nieznana funkcja" };
    try { return { ok: true, value: await fn(...args) }; }
    catch (err) { return { ok: false, err: String(err && err.message || err) }; }
  });
  return eng;
}

module.exports = { register, createImageEngine, createWorkerClient };
