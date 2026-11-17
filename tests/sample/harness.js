// Wspólne narzędzia testów Sample Library. Układ jak tests/ve/harness.js, ale bez mediów wideo i bez mostu do ffmpeg.
// Dwa tryby: "electron" (Windows u użytkownika: prawdziwy program, czysty profil) i "chromium" (środowisko Claude: hub w przeglądarce).
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
let PW; try { PW = require("playwright"); } catch { PW = require("playwright-core"); }
const { chromium } = PW;
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const MODE = process.env.JTEST_MODE || (process.platform === "win32" ? "electron" : "chromium");
const BASE = process.env.JTEST_DIR || path.join(os.tmpdir(), "jaybs-tests");
const OUT = path.join(BASE, "out");
fs.mkdirSync(OUT, { recursive: true });

function findElectron() {
  if (process.env.JELECTRON) return process.env.JELECTRON;
  try { const p = require(path.join(ROOT, "node_modules", "electron")); if (typeof p === "string" && fs.existsSync(p)) return p; } catch { }
  return "";
}
const ELECTRON = findElectron(), EXE = process.env.JEXE || "";
// przeglądarka w środowisku Claude: zmienna JCHROME albo Chrome z systemu (gdy Playwright nie ma własnej)
function findChrome() {
  if (process.env.JCHROME) return process.env.JCHROME;
  for (const p of ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"]) if (fs.existsSync(p)) return p;
  return undefined;
}
const zbieraj = (page, errors) => {
  page.on("pageerror", e => errors.push("PAGEERR " + e.message + " @ " + String(e.stack || "").split("\n").slice(1, 4).map(x => x.trim().replace(/^.*\/(modules|shared|hub)\//, "$1/")).join(" < ")));
  page.on("console", m => { if (m.type() === "error") errors.push("CONSOLE " + m.text().slice(0, 200)); });
};

/* ---------- prawdziwy program (Electron): czysty profil, okna systemowe podmienione ---------- */
async function launchApp(o = {}) {
  const { _electron } = PW;
  const temp = !o.profile, userData = o.profile || fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-el-"));
  const app = await _electron.launch({ executablePath: EXE || ELECTRON, args: EXE ? ["--no-sandbox", "--user-data-dir=" + userData] : ["--no-sandbox", "--user-data-dir=" + userData, ROOT], env: { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8", ELECTRON_DISABLE_SECURITY_WARNINGS: "1", ELECTRON_ENABLE_LOGGING: "0" }, timeout: 60000 });
  const errors = [], main = [];
  app.process().stderr.on("data", d => { for (const t of String(d).split(/\r?\n/)) if (/Error|Uncaught/.test(t) && !/^\[\d+:\d+\/\d+\.\d+:(ERROR|WARNING|INFO)/.test(t) && !/dbus|Fontconfig|libva|ALSA|pulse/i.test(t)) { const m = t.trim().slice(0, 300); main.push(m); errors.push("MAIN " + m); } });
  await app.evaluate(({ dialog, session }, out) => {
    const base = p => String(p || "plik").split(/[\\/]/).pop(), join = (d, f) => d.replace(/[\\/]+$/, "") + "/" + f;
    globalThis.__dlg = [];
    dialog.showSaveDialog = async (w, o) => { o = (o && typeof o === "object") ? o : (w || {}); const p = join(out, base(o.defaultPath)); globalThis.__dlg.push(["save", p]); return { canceled: false, filePath: p }; };
    dialog.showOpenDialog = async (w, o) => { o = (o && typeof o === "object" && o.properties) ? o : (w || {}); const dir = (o.properties || []).includes("openDirectory"); globalThis.__dlg.push(["open", dir ? out : ""]); if (dir && globalThis.__pickDirs === null) return { canceled: true, filePaths: [] }; return dir ? { canceled: false, filePaths: globalThis.__pickDirs || [out] } : { canceled: true, filePaths: [] }; };
    session.defaultSession.on("will-download", (e, item) => { const p = join(out, item.getFilename()); globalThis.__dlg.push(["download", p]); item.setSavePath(p); });
  }, OUT);
  const page = await app.firstWindow();
  await page.setViewportSize({ width: o.w || 1400, height: o.h || 860 }).catch(() => { });
  zbieraj(page, errors);
  await page.waitForLoadState("domcontentloaded");
  if (o.lang) await page.evaluate(l => JI18N.hub(l), o.lang);
  return { app, page, errors, main, userData, close: async () => { try { await app.close(); } catch { } if (temp) try { fs.rmSync(userData, { recursive: true, force: true }); } catch { } } };
}
/* ---------- hub w przeglądarce (środowisko Claude) ---------- */
// most do silnika biblioteki (sample/core.js) w Node - jak window.jaybs.sl w programie; folder danych: o.slDir (zostaje między uruchomieniami)
async function launchChromium(o = {}) {
  const { createLibrary } = require(path.join(ROOT, "sample", "core.js"));
  const slDir = o.slDir || fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-sl-"));
  let page = null; const bridge = { pick: undefined };
  const lib = createLibrary({ dir: slDir, emit: ev => { if (page) page.evaluate(ev => window.__slev && window.__slev(ev), ev).catch(() => { }); } });
  const browser = await chromium.launch({ executablePath: findChrome(), args: ["--autoplay-policy=no-user-gesture-required", "--allow-file-access-from-files"], env: { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8" } });
  const ctx = await browser.newContext({ viewport: { width: o.w || 1400, height: o.h || 860 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  await ctx.addInitScript(`try{if(!localStorage.getItem("jaybs_ws_lang"))localStorage.setItem("jaybs_ws_lang",${JSON.stringify(o.lang || "en")})}catch{}`);
  await ctx.exposeFunction("__sl", async (name, args) => {
    try {
      if (name === "pickFolder") { const d = bridge.pick; if (!d) return { ok: true, value: null }; return { ok: true, value: await lib.addFolders(d) }; }
      if (name === "drag" || name === "reveal") { const p = await lib.paths(name === "drag" ? args[0] : [args[0]]); if (!p.length) return { ok: false, err: "missing" }; (bridge[name + "s"] = bridge[name + "s"] || []).push(p); if (name === "drag" && page) page.evaluate(n => window.__slev && window.__slev({ type: "drag-end", n }), p.length).catch(() => { }); return { ok: true, value: name === "drag" ? p.length : true }; }   // w programie: startDrag / showItemInFolder
      if (name === "read") { const b = await lib.read(args[0]); return { ok: true, value: { __b64: b.toString("base64") } }; }   // jak Uint8Array w programie
      return { ok: true, value: await lib.call(name, args) };
    } catch (e) { return { ok: false, err: String(e && e.message || e) }; }
  });
  await ctx.addInitScript(`if(window===window.top){window.__jp={};window.jaybs={sl:async(n,a)=>{const r=await window.__sl(n,a);if(r&&r.ok&&r.value&&typeof r.value.__b64==="string"){const s=atob(r.value.__b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);r.value=u}return r},onSl:cb=>{window.__slev=cb},pathsFor:f=>[...f].map(x=>window.__jp[x.name]||""),onFullscreen(){}}}`);
  page = await ctx.newPage(); const errors = [];
  zbieraj(page, errors);
  await page.goto("file://" + ROOT + "/hub/index.html");
  return { app: null, page, errors, main: [], lib, bridge, slDir, close: async () => { await lib.idle().catch(() => { }); await Promise.resolve(lib.flush()).catch(() => { }); await browser.close(); if (!o.slDir) try { fs.rmSync(slDir, { recursive: true, force: true }); } catch { } } };
}
async function waitFrame(page, mod) {
  const re = new RegExp("modules/" + mod + "/index\\.html");
  for (let i = 0; i < 150; i++) { const f = page.frames().find(x => re.test(x.url())); if (f) return f; await page.waitForTimeout(100); }
  throw new Error("brak ramki modułu " + mod);
}
// cały program z otwartym modułem Sample Library: { page (hub), sl (ramka modułu), errors, close }
async function launch(o = {}) {
  const a = MODE === "electron" ? await launchApp({ lang: o.lang || "en", w: o.w, h: o.h, profile: o.profile }) : await launchChromium(o);
  if (a.app) await a.app.evaluate(() => { globalThis.__pickDirs = null; });   // domyślnie okno wyboru folderów = „Anuluj”
  await a.page.waitForFunction(() => typeof show === "function" && window.JTHEMES, null, { timeout: 30000 });
  if (o.hubOnly) return { ...a, sl: null };
  await a.page.evaluate(() => show("sample"));
  const sl = await waitFrame(a.page, "sample");
  await sl.waitForFunction(() => window.SL && SL.diag && document.getElementById("status").textContent, null, { timeout: 30000 });
  await a.page.waitForTimeout(200);
  return { ...a, sl };
}
function checker(name) {
  let pass = 0, fail = 0; const fails = [];
  const ok = (cond, msg, extra) => { if (cond) pass++; else { fail++; fails.push(msg); console.log("  ✗ " + msg, extra !== undefined ? JSON.stringify(extra) : ""); } };
  const done = errors => {
    if (errors && errors.length) { fail++; console.log("  ✗ błędy konsoli:", errors.slice(0, 5)); }
    console.log(`${name}: ${pass} OK, ${fail} BŁĄD`); process.exitCode = fail ? 1 : 0; return { pass, fail, fails };
  };
  return { ok, done };
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name) });
// okno wyboru folderów: następne „Dodaj folder…” zwróci te foldery (null = użytkownik anulował)
async function pick(s, dirs) {
  if (s.app) await s.app.evaluate((_, d) => { globalThis.__pickDirs = d; }, dirs);
  else s.bridge.pick = dirs;
}
// upuszczenie folderów na moduł (tylko Chromium: w Electronie ścieżkę daje system, a test nie umie upuścić prawdziwego folderu)
async function dropFolders(s, dirs) {
  await s.page.evaluate(m => Object.assign(window.__jp, m), Object.fromEntries(dirs.map(d => [path.basename(d), d])));
  await s.sl.evaluate(names => {
    const dt = new DataTransfer(); for (const n of names) dt.items.add(new File([], n));
    const w = document.getElementById("work"), r = w.getBoundingClientRect(), o = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 50, clientY: r.top + 50 };
    w.dispatchEvent(new DragEvent("dragenter", o)); w.dispatchEvent(new DragEvent("dragover", o));
    window.__dropOverlay = document.getElementById("drop").classList.contains("on");
    w.dispatchEvent(new DragEvent("drop", o));
  }, dirs.map(d => path.basename(d)));
}
// przeciąganie do innych programów i „Pokaż w folderze”: w programie podmieniamy startDrag i showItemInFolder (zapis zamiast prawdziwego okna)
async function hookOut(s) {
  if (!s.app) { s.bridge.drags = []; s.bridge.reveals = []; return true; }
  return s.app.evaluate(({ webContents, shell }) => {
    globalThis.__drags = []; globalThis.__reveals = [];
    for (const wc of webContents.getAllWebContents()) wc.startDrag = o => globalThis.__drags.push({ files: o.files || [o.file], empty: o.icon.isEmpty(), size: o.icon.getSize() });
    try { shell.showItemInFolder = p => globalThis.__reveals.push(p); } catch { }
    return shell.showItemInFolder.toString().includes("__reveals");
  });
}
const drags = s => s.app ? s.app.evaluate(() => globalThis.__drags) : Promise.resolve(s.bridge.drags.map(f => ({ files: f, empty: false, size: { width: 32, height: 32 } })));
const reveals = s => s.app ? s.app.evaluate(() => globalThis.__reveals) : Promise.resolve(s.bridge.reveals.map(x => x[0]));
// czekanie, aż silnik skończy przeglądać foldery i lista w module się odświeży
async function idle(s, ms = 120000) {
  await s.sl.waitForFunction(() => SL.scanState && SL.scanState().folder == null && !document.getElementById("bStop").offsetParent, null, { timeout: ms, polling: 100 });
  await s.page.waitForTimeout(400);
  await s.sl.waitForFunction(() => SL.scanState().folder == null, null, { timeout: ms, polling: 100 });
}
// małe pliki „audio” (nagłówek WAV + cisza) - lista i silnik nie czytają zawartości w tym etapie
function wav(p, ms = 50) {
  const n = Math.round(44.1 * ms) * 2, b = Buffer.alloc(44 + n);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n, 40);
  fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b);
}
module.exports = { MODE, ROOT, OUT, ELECTRON, launch, launchApp, waitFrame, checker, shot, pick, dropFolders, idle, wav, hookOut, drags, reveals };
