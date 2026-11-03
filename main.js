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
