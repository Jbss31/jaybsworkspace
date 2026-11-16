"use strict";
const { contextBridge, ipcRenderer, webUtils } = require("electron");
contextBridge.exposeInMainWorld("jaybs", {
  host: (name, args) => ipcRenderer.invoke("host", String(name), Array.isArray(args) ? args : []),
  conv: (name, args) => ipcRenderer.invoke("conv", String(name), Array.isArray(args) ? args : []),
  vid: (name, args) => ipcRenderer.invoke("vid", String(name), Array.isArray(args) ? args : []),
  midi: (name, args) => ipcRenderer.invoke("midi", String(name), Array.isArray(args) ? args : []),
  img: (name, args) => ipcRenderer.invoke("img", String(name), Array.isArray(args) ? args : []),
  onImg: cb => ipcRenderer.on("img-event", (_e, d) => cb(d)),
  sl: (name, args) => ipcRenderer.invoke("sl", String(name), Array.isArray(args) ? args : []),
  onSl: cb => ipcRenderer.on("sl-event", (_e, d) => cb(d)),
  pathsFor: files => [...(files || [])].map(f => { try { return webUtils.getPathForFile(f) || ""; } catch { return ""; } }),
  onConv: cb => ipcRenderer.on("conv-event", (_e, d) => cb(d)),
  onFullscreen: cb => ipcRenderer.on("fs", (_e, on) => cb(!!on))
});
