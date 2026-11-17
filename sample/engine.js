// Sample Library - część w procesie głównym Electrona: okno wyboru folderów, przeciąganie plików do innych programów (FL Studio, Eksplorator),
// „Pokaż w folderze”, biblioteka (sample/core.js).
// Kanał IPC "sl" (tylko z głównej ramki huba; moduł rozmawia z hubem przez postMessage "jaybs-sl"), zdarzenia "sl-event".
"use strict";
const path = require("path");
const { nativeImage, shell } = require("electron");
const { createLibrary } = require("./core");

// ikona pod kursorem przy przeciąganiu: 32×32, ramka z falą (rysowana w kodzie, BGRA); dla kilku plików - podwójna ramka
function dragIcon(many) {
  const W = 32, b = Buffer.alloc(W * W * 4);
  const px = (x, y, r, g, bl, a = 255) => { if (x < 0 || y < 0 || x >= W || y >= W) return; const i = (y * W + x) * 4; b[i] = bl; b[i + 1] = g; b[i + 2] = r; b[i + 3] = a; };
  const box = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const edge = x === x0 || x === x1 || y === y0 || y === y1; px(x, y, edge ? 255 : 20, edge ? 157 : 22, edge ? 46 : 28, edge ? 255 : 235); } };
  if (many) box(6, 0, 31, 25);
  box(0, 6, 25, 31);
  const h = [3, 6, 10, 7, 4, 9, 5, 3, 6, 8, 4, 2];
  for (let k = 0; k < h.length; k++) for (let y = 18 - h[k]; y <= 18 + h[k]; y++) px(3 + k * 2, Math.min(29, Math.max(8, y)), 157, 255, 94);
  return nativeImage.createFromBitmap(b, { width: W, height: W });
}

function register({ ipcMain, dialog, app, getWin }) {
  let lib = null, icons = null;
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
      if (name === "drag") {
        // przeciąganie do innych programów: tylko pliki z biblioteki, które istnieją; system kopiuje plik (oryginał zostaje)
        const files = await L.paths(args[0]);
        if (!files.length) return { ok: false, err: "missing" };
        if (!icons) icons = { one: dragIcon(false), many: dragIcon(true) };
        e.sender.startDrag({ file: files[0], files, icon: files.length > 1 ? icons.many : icons.one });
        send({ type: "drag-end", n: files.length });   // Windows / macOS: startDrag wraca po upuszczeniu
        return { ok: true, value: files.length };
      }
      if (name === "reveal") {
        const p = (await L.paths([args[0]]))[0];
        if (!p) return { ok: false, err: "missing" };
        shell.showItemInFolder(p);
        return { ok: true, value: true };
      }
      return { ok: true, value: await L.call(name, args) };
    } catch (err) { return { ok: false, err: String(err && err.message || err) }; }
  });
  // zamykanie programu: najpierw dokończ zapis biblioteki (wyniki analizy zapisywane są z opóźnieniem 2 s)
  let quitting = false;
  app.on("before-quit", e => {
    if (quitting || !lib || !lib.dirty()) return;
    e.preventDefault(); quitting = true;
    Promise.resolve(lib.flush()).catch(() => { }).finally(() => app.quit());
  });
}
module.exports = { register, dragIcon };
