"use strict";
const { app, BrowserWindow, Menu, session, desktopCapturer, dialog, ipcMain, shell } = require("electron");
const fs = require("fs");
const path = require("path");
const { createHost } = require("./host");
const { createEngine, AUDIO_EXT } = require("./converter/engine");

let win;
const host = createHost({
  openDirDialog: async () => {
    const r = await dialog.showOpenDialog(win, { title: "Wybierz folder docelowy", properties: ["openDirectory", "createDirectory"] });
    return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
  },
  saveZipDialog: async () => {
    const r = await dialog.showSaveDialog(win, { title: "Zapisz ZIP", defaultPath: "bity.zip", filters: [{ name: "ZIP", extensions: ["zip"] }] });
    return r.canceled || !r.filePath ? null : r.filePath;
  }
});
const ALLOWED = new Set(["chooseFolder", "fileStart", "fileChunk", "fileEnd", "chooseZip", "zipStart", "zipAdd", "zipChunk", "zipFinish"]);

ipcMain.handle("host", async (e, name, args) => {
  // tylko z glownej ramki huba (moduly rozmawiaja z hubem przez postMessage)
  if (e.senderFrame !== win.webContents.mainFrame) return { ok: false, err: "Odrzucono" };
  if (!ALLOWED.has(name) || !Array.isArray(args)) return { ok: false, err: "Nieznana funkcja" };
  try { return { ok: true, value: await host[name](...args) }; }
  catch (err) { return { ok: false, err: String(err && err.message || err) }; }
});

// ---------- konwerter audio (ffmpeg) ----------
function resolveFfmpeg() {
  try {
    let p = require("ffmpeg-static");
    if (p) { p = p.replace(/app\.asar([\\/])/, "app.asar.unpacked$1"); if (fs.existsSync(p)) return p; }
  } catch (e) { /* brak pakietu: probujemy ffmpeg z PATH */ }
  return process.env.JAYBS_FFMPEG || "ffmpeg";
}
let engine = null;
const getEngine = () => engine || (engine = createEngine({ ffmpegPath: resolveFfmpeg() }));
const madeOutputs = new Set(); // sciezki plikow utworzonych przez konwerter (tylko te mozna pokazac w folderze)
ipcMain.handle("conv", async (e, name, args) => {
  if (e.senderFrame !== win.webContents.mainFrame) return { ok: false, err: "Odrzucono" };
  if (!Array.isArray(args)) return { ok: false, err: "Niepoprawne argumenty" };
  try {
    const eng = getEngine();
    switch (name) {
      case "caps": return { ok: true, value: await eng.capabilities() };
      case "probe": {
        const list = Array.isArray(args[0]) ? args[0].slice(0, 500) : [];
        const out = [];
        for (const p of list) out.push(typeof p === "string" && AUDIO_EXT.test(p) ? Object.assign({ path: p }, await eng.probe(p)) : { path: String(p), ok: false, error: "To nie jest obsługiwany plik audio." });
        return { ok: true, value: out };
      }
      case "plan": return { ok: true, value: await eng.plan(args[0] || {}, args[1] || {}) };
      case "start": {
        const job = args[0] || {};
        const r = await eng.start(job, ev => { try { win.webContents.send("conv-event", ev); } catch {} });
        if (r && r.ok && r.out) madeOutputs.add(r.out);
        return { ok: true, value: r };
      }
      case "cancel": return { ok: true, value: eng.cancel(args[0]) };
      case "pickFiles": {
        const r = await dialog.showOpenDialog(win, { title: "Wybierz pliki audio", properties: ["openFile", "multiSelections"], filters: [{ name: "Pliki audio", extensions: ["wav", "mp3", "flac", "m4a", "aac", "ogg", "oga", "opus", "aif", "aiff", "wma", "ape", "wv", "mp4", "mka", "webm"] }, { name: "Wszystkie pliki", extensions: ["*"] }] });
        return { ok: true, value: r.canceled ? [] : r.filePaths };
      }
      case "pickDir": {
        const r = await dialog.showOpenDialog(win, { title: "Wybierz folder docelowy", properties: ["openDirectory", "createDirectory"] });
        return { ok: true, value: r.canceled ? null : r.filePaths[0] };
      }
      case "reveal": {
        const p = String(args[0] || "");
        if (madeOutputs.has(p) && fs.existsSync(p)) { shell.showItemInFolder(p); return { ok: true, value: true }; }
        return { ok: true, value: false };
      }
      default: return { ok: false, err: "Nieznana funkcja" };
    }
  } catch (err) { return { ok: false, err: String(err && err.message || err) }; }
});

// ---------- eksport wideo z Visualizera ----------
let vexp = null, vmedia = null;
const getVideo = () => {
  if (vexp) return vexp;
  let mod;
  try { mod = require("./converter/video"); } catch (e) { throw new Error("Brakuje pliku converter/video.js w programie. Wgraj go do repozytorium i zbuduj program ponownie."); }
  const ff = resolveFfmpeg();
  let med = null;
  try { med = require("./converter/media").createMedia({ ffmpegPath: ff }); } catch (e) { /* Video Editor wymaga media.js; Visualizer dziala bez niego */ }
  vmedia = med;
  return (vexp = mod.createVideoExporter({ ffmpegPath: ff, isMedia: med ? med.isRegistered : null }));
};
const getMedia = () => { getVideo(); if (!vmedia) throw new Error("Brakuje pliku converter/media.js w programie. Wgraj go do repozytorium i zbuduj program ponownie."); return vmedia; };
const savePaths = new Set(); // sciezki wybrane przez uzytkownika w oknie zapisu (tylko do nich wolno zapisywac)
// Video Editor, eksport seryjny: foldery wybrane w oknie wyboru folderu - wolno w nich zapisywac tylko pliki .mp4 (bez podfolderow, bez nadpisywania)
// oraz - przez "saveSide" - pliki obok filmu: miniatura .jpg / .png i opis .txt (2026-11-15)
const saveDirs = new Set();
const dirOut = (p, re) => {
  re = re || /\.mp4$/i;
  if (typeof p !== "string" || !path.isAbsolute(p) || !re.test(p)) return null;
  const full = path.resolve(p), base = path.basename(full), ext = path.extname(full);
  if (!saveDirs.has(path.dirname(full)) || /[\\/:*?"<>|]/.test(base) || base.length > 160) return null;
  let q = full, n = 2; while (fs.existsSync(q) && n < 1000) q = full.slice(0, full.length - ext.length) + ` (${n++})` + ext; // istniejący plik zostaje
  return q;
};
const vidSessions = new Set();
ipcMain.handle("vid", async (e, name, args) => {
  if (e.senderFrame !== win.webContents.mainFrame) return { ok: false, err: "Odrzucono" };
  if (!Array.isArray(args)) return { ok: false, err: "Niepoprawne argumenty" };
  try {
    const v = getVideo();
    switch (name) {
      case "caps": return { ok: true, value: await v.capabilities() };
      case "pickSave": {
        const gif = args[1] === "gif"; // Video Editor: eksport GIF (domyslnie MP4, jak dotad)
        const def = String(args[0] || "visualizer.mp4").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 120);
        const r = await dialog.showSaveDialog(win, { title: gif ? "Zapisz GIF" : "Zapisz wideo", defaultPath: path.join(app.getPath("videos"), def), filters: [gif ? { name: "Animacja GIF", extensions: ["gif"] } : { name: "Wideo MP4", extensions: ["mp4"] }] });
        if (r.canceled || !r.filePath) return { ok: true, value: null };
        let p = r.filePath; if (gif ? !/\.gif$/i.test(p) : !/\.mp4$/i.test(p)) p += gif ? ".gif" : ".mp4";
        savePaths.add(p);
        return { ok: true, value: p };
      }
      case "pickDir": {
        const r = await dialog.showOpenDialog(win, { title: "Folder na filmy (eksport seryjny)", defaultPath: app.getPath("videos"), properties: ["openDirectory", "createDirectory"] });
        if (r.canceled || !r.filePaths || !r.filePaths[0]) return { ok: true, value: null };
        const d = path.resolve(r.filePaths[0]); saveDirs.add(d);
        return { ok: true, value: d };
      }
      case "saveSide": { // plik obok filmu z eksportu seryjnego: tylko .jpg / .png / .txt, tylko w wybranym folderze, do 40 MB, bez nadpisywania
        const q = dirOut(args[0], /\.(jpg|png|txt)$/i), d = args[1];
        if (!q) return { ok: false, err: "Folder nie został wybrany w oknie wyboru folderu." };
        const buf = typeof d === "string" ? Buffer.from(d, "utf8") : d instanceof ArrayBuffer ? Buffer.from(new Uint8Array(d)) : ArrayBuffer.isView(d) ? Buffer.from(d.buffer, d.byteOffset, d.byteLength) : null;
        if (!buf || buf.length > 40 * 1048576) return { ok: false, err: "Niepoprawne dane pliku." };
        fs.writeFileSync(q, buf); madeOutputs.add(q);
        return { ok: true, value: q };
      }
      case "begin": {
        const o = args[0] || {};
        if (!savePaths.has(o.out)) { const q = dirOut(o.out); if (!q) return { ok: false, err: "Ścieżka pliku nie została wybrana w oknie zapisu." }; o.out = q; }
        const r = await v.begin(o); vidSessions.add(r.id); return { ok: true, value: r };
      }
      case "register": return { ok: true, value: getMedia().register(args[0]) };
      case "probe": return { ok: true, value: await getMedia().probe(String(args[0])) };
      case "peaks": return { ok: true, value: await getMedia().peaks(String(args[0])) };
      case "compatStart": return { ok: true, value: await getMedia().compatStart(String(args[0])) };
      case "compatStatus": return { ok: true, value: getMedia().compatStatus(args[0]) };
      case "compatRead": return { ok: true, value: getMedia().compatRead(args[0], args[1], args[2]) };
      case "compatFree": return { ok: true, value: getMedia().compatFree(args[0]) };
      // eksport Video Editora: klatki źródła dekodowane po kolei przez ffmpeg (converter/media.js)
      case "frStart": return { ok: true, value: getMedia().frStart(String(args[0]), args[1] || {}) };
      case "frRead": return { ok: true, value: await getMedia().frRead(args[0], args[1]) };
      case "frStop": return { ok: true, value: getMedia().frStop(args[0]) };
      case "audio": return { ok: true, value: await v.audio(args[0], args[1]) };
      case "start": return { ok: true, value: await v.start(args[0]) };
      case "frame": return { ok: true, value: await v.frame(args[0], args[1]) };
      case "finish": { const r = await v.finish(args[0]); vidSessions.delete(args[0]); if (r && r.ok) madeOutputs.add(r.out); return { ok: true, value: r }; }
      case "cancel": vidSessions.delete(args[0]); return { ok: true, value: await v.cancel(args[0]) };
      case "reveal": {
        const p = String(args[0] || "");
        if (madeOutputs.has(p) && fs.existsSync(p)) { shell.showItemInFolder(p); return { ok: true, value: true }; }
        return { ok: true, value: false };
      }
      default: return { ok: false, err: "Nieznana funkcja" };
    }
  } catch (err) { return { ok: false, err: String(err && err.message || err) }; }
});

// ---------- MIDI Extractor (modele ONNX, zapis .mid) - cała logika w midi/engine.js ----------
try { require("./midi/engine").register({ ipcMain, dialog, app, getWin: () => win }); }
catch (e) { console.error("MIDI Extractor: brak silnika midi/engine.js", e); }
// ---------- Image Converter (sharp w osobnym procesie) - cała logika w image/engine.js ----------
try { require("./image/engine").register({ ipcMain, dialog, shell, utilityProcess: require("electron").utilityProcess, getWin: () => win }); }
catch (e) { console.error("Image Converter: brak silnika image/engine.js", e); }
// ---------- Sample Library (biblioteka sampli: foldery, indeks w userData) - cała logika w sample/engine.js ----------
try { require("./sample/engine").register({ ipcMain, dialog, app, getWin: () => win }); }
catch (e) { console.error("Sample Library: brak silnika sample/engine.js", e); }

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // Dzwiek systemowy (loopback) dla przycisku "System audio" w Visualizerze
  session.defaultSession.setDisplayMediaRequestHandler((req, cb) => {
    desktopCapturer.getSources({ types: ["screen"] }).then(src => cb({ video: src[0], audio: "loopback" })).catch(() => cb({}));
  });
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 600, backgroundColor: "#17181c", title: "Jaybs Workspace",
    webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, preload: path.join(__dirname, "preload.js") }
  });
  win.loadFile(path.join(__dirname, "hub", "index.html"));
  // F11: borderless fullscreen, alt-tab dziala normalnie
  win.webContents.on("before-input-event", (e, i) => {
    if (i.type === "keyDown" && i.key === "F11") { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
  });
  win.on("enter-full-screen", () => win.webContents.send("fs", true));
  win.on("leave-full-screen", () => win.webContents.send("fs", false));
});
app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => { try { if (vmedia) vmedia.dispose(); } catch {} if (vexp) for (const id of [...vidSessions]) { try { vexp.cancel(id); } catch {} } });
