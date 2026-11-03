"use strict";
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("jaybs", {
  host: (name, args) => ipcRenderer.invoke("host", String(name), Array.isArray(args) ? args : []),
  onFullscreen: cb => ipcRenderer.on("fs", (_e, on) => cb(!!on))
});
