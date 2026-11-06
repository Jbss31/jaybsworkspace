// Image Converter - część w procesie głównym Electrona: okna wyboru plików/folderów, przeszukiwanie folderów, nazwy plików
// wynikowych i rozmowa z procesem roboczym (image/worker.js), w którym działa sharp.
// Kanał IPC "img" (tylko z głównej ramki huba; moduł rozmawia z hubem przez postMessage "jaybs-img"), zdarzenia "img-event".
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const F = require("./core/formats");
const { decide, safeRel } = require("./core/outname");
const PT = require("./core/pattern");
const { writeZip } = require("./core/zip");

const MAX_FILES = 20000;
const SKIP_DIRS = /^(\.|\$recycle\.bin$|system volume information$|node_modules$)/i;
// ZIP: pliki partii najpierw trafiają do folderu tymczasowego, po partii są pakowane i folder jest usuwany
const ZIP_ROOT = path.join(os.tmpdir(), "jaybs-image-zip");
const BATCH_ID = /^[\w-]{1,40}$/;
function cleanZipRoot() {   // pozostałości po przerwanych partiach (np. zamknięty program) starsze niż doba
  try { for (const n of fs.readdirSync(ZIP_ROOT)) { const p = path.join(ZIP_ROOT, n); if (Date.now() - fs.statSync(p).mtimeMs > 864e5) fs.rmSync(p, { recursive: true, force: true }); } } catch {}
}
async function listFiles(root) {
  const out = [];
  const walk = async (d, rel) => { for (const e of await fs.promises.readdir(d, { withFileTypes: true })) { const p = path.join(d, e.name), r = rel ? rel + "/" + e.name : e.name; if (e.isDirectory()) await walk(p, r); else if (e.isFile() && !/\.part$/.test(e.name)) out.push({ file: p, name: r }); } };
  await walk(root, "");
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
}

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

// rozwinięcie listy (pliki i foldery) w listę obrazów; rel = podfolder względem folderu NAD dodanym folderem
// (dodanie "Zdjęcia" daje rel "Zdjęcia", "Zdjęcia\\2024" ...), dla pojedynczych plików rel = ""
async function scan(list, opt) {
  const recursive = !!(opt && opt.recursive);
  const files = [], seen = new Set();
  let skipped = 0, truncated = false;
  const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const push = (p, rel) => {
    if (files.length >= MAX_FILES) { truncated = true; return; }
    const k = p.toLowerCase(); if (seen.has(k)) return; seen.add(k);
    files.push({ path: p, rel });
  };
  async function walk(dir, base) {
    let ents;
    try { ents = await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return; }
    ents.sort((a, b) => coll.compare(a.name, b.name));
    for (const e of ents) {
      if (truncated) return;
      const p = path.join(dir, e.name);
      if (e.isFile()) { if (F.IMAGE_EXT.test(e.name)) push(p, path.relative(base, dir)); else skipped++; }
    }
    if (!recursive) return;
    for (const e of ents) if (e.isDirectory() && !SKIP_DIRS.test(e.name)) { if (truncated) return; await walk(path.join(dir, e.name), base); }
  }
  for (const raw of (Array.isArray(list) ? list : []).slice(0, MAX_FILES)) {
    if (typeof raw !== "string" || !raw) continue;
    let st; try { st = await fs.promises.stat(raw); } catch { skipped++; continue; }
    if (st.isDirectory()) await walk(raw, path.dirname(raw));
    else if (st.isFile() && F.IMAGE_EXT.test(raw)) push(raw, "");
    else skipped++;
  }
  return { files, skipped, truncated };
}

function createImageEngine({ fork, pickFiles, pickDir, pickFolder, reveal, emit, saveJson, openJson }) {
  const w = createWorkerClient(fork);
  const made = new Set();      // pliki utworzone przez moduł (tylko je wolno pokazać w folderze)
  const taken = new Set();     // ścieżki zarezerwowane dla plików w trakcie zapisu
  const batches = new Map();   // partia -> Set zapisanych ścieżek (pliki z jednej partii nie nadpisują się nawzajem)
  const jobs = new Map();
  cleanZipRoot();
  const zipDir = b => path.join(ZIP_ROOT, String(b) + "-" + process.pid);
  const batchSet = b => {
    b = String(b || "single");
    if (!batches.has(b)) { batches.set(b, new Set()); if (batches.size > 20) batches.delete(batches.keys().next().value); }
    return batches.get(b);
  };
  return {
    caps: () => w.call("caps"),
    scan,
    probe: list => w.call("probe", { paths: (Array.isArray(list) ? list : []).filter(p => typeof p === "string" && F.IMAGE_EXT.test(p)).slice(0, MAX_FILES) }),
    thumb: p => { p = String(p || ""); if (!F.IMAGE_EXT.test(p)) throw new Error("Not an image"); return w.call("thumb", { path: p }); },
    preview: (p, settings, edge) => w.call("preview", { path: String(p), settings: F.sanitize(settings), edge: Number(edge) || 0 }),
    estimate: (p, settings) => w.call("estimate", { path: String(p), settings: F.sanitize(settings) }),
    region: (p, settings, rect) => w.call("region", { path: String(p), settings: F.sanitize(settings), rect: rect && typeof rect === "object" ? { x: +rect.x, y: +rect.y, w: +rect.w, h: +rect.h } : null }),
    async start(job) {
      job = job || {};
      const id = String(job.id || ""), input = String(job.input || "");
      if (!id || !input || !F.IMAGE_EXT.test(input)) return { ok: false, error: "Invalid job." };
      const S = F.sanitize(job.settings);
      const outDir = job.outDir ? String(job.outDir) : null;
      if (outDir && !fs.existsSync(outDir)) return { ok: false, error: "The output folder does not exist: " + outDir };
      const zip = !!job.zip && BATCH_ID.test(String(job.batch || ""));
      const mode = zip ? "number" : ["number", "skip", "overwrite"].includes(job.exists) ? job.exists : "number";
      const sub = job.keepTree && (outDir || zip) ? safeRel(job.rel) : "";
      const dir = zip ? path.join(zipDir(job.batch), sub) : outDir ? path.join(outDir, sub) : path.dirname(input);
      const B = batchSet(job.batch);
      // nazwa wg wzorca ({w}, {h}, {n}, data... podaje interfejs - zna plan wymiarów i numer w partii)
      const v = job.vars && typeof job.vars === "object" ? job.vars : {};
      const pi = path.parse(input);
      const base = PT.expand(PT.sanitizePattern(job.pattern, PT.DEFAULT), { name: pi.name, ext: pi.ext.slice(1).toLowerCase(), format: F.OUT[S.format].ext, folder: path.basename(pi.dir),
        w: Math.round(+v.w) || 0, h: Math.round(+v.h) || 0, n: Math.max(1, Math.round(+v.n) || 1), date: String(v.date || "").slice(0, 20), time: String(v.time || "").slice(0, 20) });
      let d;
      try {
        if (outDir || zip) await fs.promises.mkdir(dir, { recursive: true });
        // lista zajętych nazw liczona DOPIERO teraz (po await) - inaczej dwa równoległe zadania mogłyby wybrać tę samą nazwę
        d = decide(input, F.OUT[S.format].ext, dir, mode, fs.existsSync, new Set([...taken, ...B]), base);
      } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
      if (d.action === "skip") { return { ok: true, skipped: true, out: d.out }; }
      taken.add(d.out); B.add(d.out); jobs.set(id, d.out);
      emit({ id, phase: "convert", out: d.out });
      try {
        const r = await w.call("convert", { id, input, output: d.out, settings: S, replace: d.action === "replace" });
        if (r && r.ok) made.add(r.out); else B.delete(d.out);
        return r;
      } catch (e) { B.delete(d.out); return { ok: false, error: String(e && e.message || e) }; }
      finally { taken.delete(d.out); jobs.delete(id); }
    },
    // spakowanie gotowych plików partii do ZIP. o: {batch, outDir, name (wzorzec bez .zip), exists, near (plik źródłowy - folder, gdy brak outDir), date, time}
    async zip(o) {
      o = o || {};
      const b = String(o.batch || "");
      if (!BATCH_ID.test(b)) return { ok: false, error: "Invalid batch." };
      const tmp = zipDir(b);
      try {
        const files = fs.existsSync(tmp) ? await listFiles(tmp) : [];
        if (!files.length) return { ok: true, count: 0 };
        const dir = o.outDir ? String(o.outDir) : o.near ? path.dirname(String(o.near)) : null;
        if (!dir || !fs.existsSync(dir)) return { ok: false, error: "The output folder does not exist: " + (dir || "") };
        const name = PT.expand(PT.sanitizePattern(o.name, PT.DEFAULT_ZIP), { name: "images", date: String(o.date || "").slice(0, 20), time: String(o.time || "").slice(0, 20), n: files.length });
        let out = path.join(dir, name + ".zip");
        const overwrite = o.exists === "overwrite";
        if (!overwrite) for (let n = 2; fs.existsSync(out); n++) out = path.join(dir, name + " (" + n + ").zip");
        const r = await writeZip(out, files, { overwrite });
        made.add(out);
        return { ok: true, out, size: r.size, count: r.count, names: files.map(f => f.name) };
      } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
      finally { await fs.promises.rm(tmp, { recursive: true, force: true }).catch(() => {}); batches.delete(b); }
    },
    // bajty gotowego pliku do „Wyślij do…” (tylko pliki utworzone przez moduł, obrazy, do 64 MB)
    readOut: async p => {
      p = String(p || "");
      if (!made.has(p) || !F.IMAGE_EXT.test(p)) throw new Error("Not a file made by the image converter.");
      const st = await fs.promises.stat(p);
      if (st.size > 64 * 1048576) throw new Error("The file is too big to send (over 64 MB).");
      return fs.promises.readFile(p);
    },
    // presety: zapis do pliku .json (okno zapisu) i odczyt (okno otwarcia); treść sprawdza moduł
    exportPresets: async text => {
      text = String(text || "");
      if (text.length > 2 * 1048576) throw new Error("Too much data.");
      const p = saveJson ? await saveJson() : null;
      if (!p) return { ok: false, cancelled: true };
      await fs.promises.writeFile(p, text, "utf8");
      return { ok: true, path: p };
    },
    importPresets: async () => {
      const p = openJson ? await openJson() : null;
      if (!p) return { ok: false, cancelled: true };
      const st = await fs.promises.stat(p);
      if (st.size > 2 * 1048576) return { ok: false, error: "The file is too big for a presets file." };
      return { ok: true, path: p, text: await fs.promises.readFile(p, "utf8") };
    },
    cancel: id => { if (!jobs.has(String(id))) return false; w.call("cancel", { id: String(id) }).catch(() => {}); return true; },
    pickFiles, pickDir, pickFolder,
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
    pickFolder: async () => {
      const r = await dialog.showOpenDialog(getWin(), { title: "Wybierz folder z obrazami", properties: ["openDirectory", "multiSelections"] });
      return r.canceled ? [] : r.filePaths;
    },
    pickDir: async () => {
      const r = await dialog.showOpenDialog(getWin(), { title: "Wybierz folder docelowy", properties: ["openDirectory", "createDirectory"] });
      return r.canceled ? null : r.filePaths[0];
    },
    reveal: p => shell.showItemInFolder(p),
    saveJson: async () => {
      const r = await dialog.showSaveDialog(getWin(), { title: "Eksport presetów", defaultPath: "jaybs-image-presets.json", filters: [{ name: "JSON", extensions: ["json"] }] });
      return r.canceled || !r.filePath ? null : r.filePath;
    },
    openJson: async () => {
      const r = await dialog.showOpenDialog(getWin(), { title: "Import presetów", properties: ["openFile"], filters: [{ name: "JSON", extensions: ["json"] }, { name: "Wszystkie pliki", extensions: ["*"] }] });
      return r.canceled ? null : r.filePaths[0];
    },
    emit: ev => { try { getWin().webContents.send("img-event", ev); } catch {} }
  });
  const ALLOWED = new Set(["caps", "scan", "probe", "thumb", "preview", "estimate", "region", "start", "zip", "readOut", "exportPresets", "importPresets", "cancel", "pickFiles", "pickFolder", "pickDir", "reveal"]);
  ipcMain.handle("img", async (e, name, args) => {
    const win = getWin();
    if (!win || e.senderFrame !== win.webContents.mainFrame) return { ok: false, err: "Odrzucono" };
    if (!Array.isArray(args)) return { ok: false, err: "Niepoprawne argumenty" };
    if (!ALLOWED.has(name)) return { ok: false, err: "Nieznana funkcja" };
    try { return { ok: true, value: await eng[name](...args) }; }
    catch (err) { return { ok: false, err: String(err && err.message || err) }; }
  });
  return eng;
}

module.exports = { register, createImageEngine, createWorkerClient, scan };
