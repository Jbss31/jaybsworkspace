// Sample Library - część w procesie głównym Electrona: okno wyboru folderów i biblioteka (sample/core.js).
// Kanał IPC "sl" (tylko z głównej ramki huba; moduł rozmawia z hubem przez postMessage "jaybs-sl"), zdarzenia "sl-event".
"use strict";
const path = require("path");
const { createLibrary } = require("./core");

function register({ ipcMain, dialog, app, getWin }) {
  let lib = null;
  const send = ev => { try { const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send("sl-event", ev); } catch { } };
  const getLib = () => lib || (lib = createLibrary({ dir: path.join(app.getPath("userData"), "sample-library"), emit: send }));
  ipcMain.handle("sl", async (e, name, args) => {
    const win = getWin();
    if (!win || e.senderFrame !== win.webContents.mainFrame) return { ok: false, err: "Odrzucono" };
    if (!Array.isArray(args)) return { ok: false, err: "Niepoprawne argumenty" };
    try {
      const L = getLib();
      if (name === "pickFolder") {
        const r = await dialog.showOpenDialog(win, { title: "Foldery z samplami", properties: ["openDirectory", "multiSelections"] });
        if (r.canceled || !r.filePaths || !r.filePaths.length) return { ok: true, value: null };
        return { ok: true, value: await L.addFolders(r.filePaths.slice(0, 50)) };
      }
      return { ok: true, value: await L.call(name, args) };
    } catch (err) { return { ok: false, err: String(err && err.message || err) }; }
  });
  app.on("before-quit", () => { try { if (lib) lib.flush(); } catch { } });
}
module.exports = { register };
