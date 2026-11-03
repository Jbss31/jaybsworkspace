"use strict";
const { app, BrowserWindow, Menu, session, desktopCapturer, dialog, ipcMain } = require("electron");
const path = require("path");
const { createHost } = require("./host");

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
