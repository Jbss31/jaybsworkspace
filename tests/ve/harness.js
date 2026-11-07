// Harness testowy (uruchamianie: tests/ve/run.sh; wymaga Node, Playwright z Chromium i ffmpeg w PATH).
// Harness testowy Jaybs Workspace (Video Editor) - Playwright + Chromium + prawdziwy ffmpeg.
// Hub ładowany z pliku, window.jaybs podmienione na most do converter/video.js i media.js (Node).
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const { chromium } = require("playwright");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const FF = process.env.FFMPEG || "ffmpeg";
const BASE = process.env.JTEST_DIR || path.join(os.tmpdir(), "jaybs-tests");
const OUT = path.join(BASE, "out"), MEDIA = path.join(BASE, "media");
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(MEDIA, { recursive: true });
// media testowe generowane przez ffmpeg (tylko gdy ich brak)
function genMedia() {
  const run = a => cp.execFileSync(FF, ["-loglevel", "error", "-y", ...a]);
  const f = n => path.join(MEDIA, n);
  if (!fs.existsSync(f("beat.wav"))) run(["-f", "lavfi", "-i", "sine=f=110:d=8,volume=0.6", "-f", "lavfi", "-i", "aevalsrc='0.8*sin(2*PI*60*t)*exp(-12*mod(t\\,0.5))':d=8", "-filter_complex", "amix=inputs=2", "-ar", "44100", f("beat.wav")]);
  if (!fs.existsSync(f("clip.webm"))) run(["-f", "lavfi", "-i", "testsrc2=s=320x180:r=30:d=4", "-c:v", "libvpx-vp9", "-b:v", "300k", f("clip.webm")]);
  if (!fs.existsSync(f("pic.png"))) run(["-f", "lavfi", "-i", "testsrc=s=200x200:d=1", "-frames:v", "1", f("pic.png")]);
  // klipy wideo z dźwiękiem (do testów przejść Visualizer+): k1-k3 po 6 s, mid = 40 s 1280x720 o dużym bitrate (ok. 20 MB)
  for (const i of [1, 2, 3]) if (!fs.existsSync(f("k" + i + ".webm"))) run(["-f", "lavfi", "-i", "testsrc2=s=640x360:r=30:d=6", "-f", "lavfi", "-i", "sine=f=" + 200 * i + ":d=6,volume=0.5", "-f", "lavfi", "-i", "aevalsrc='0.7*sin(2*PI*55*t)*exp(-10*mod(t\\,0.5))':d=6", "-filter_complex", "[1][2]amix=inputs=2[a]", "-map", "0:v", "-map", "[a]", "-c:v", "libvpx-vp9", "-b:v", "400k", "-deadline", "realtime", "-c:a", "libopus", "-shortest", f("k" + i + ".webm")]);
  if (!fs.existsSync(f("mid.webm"))) run(["-f", "lavfi", "-i", "testsrc2=s=1280x720:r=30:d=40", "-f", "lavfi", "-i", "sine=f=330:d=40,volume=0.5", "-f", "lavfi", "-i", "aevalsrc='0.7*sin(2*PI*55*t)*exp(-10*mod(t\\,0.5))':d=40", "-filter_complex", "[1][2]amix=inputs=2[a]", "-map", "0:v", "-map", "[a]", "-c:v", "libvpx", "-deadline", "realtime", "-cpu-used", "8", "-b:v", "4M", "-c:a", "libopus", "-shortest", f("mid.webm")]);
}
genMedia();

let vexp = null, vmed = null;
function backend() {
  if (vexp) return;
  const ff = FF;
  vmed = require(path.join(ROOT, "converter/media")).createMedia({ ffmpegPath: ff });
  vexp = require(path.join(ROOT, "converter/video")).createVideoExporter({ ffmpegPath: ff, isMedia: vmed.isRegistered });
}
const encOut = v => Buffer.isBuffer(v) ? { __b64: v.toString("base64") } : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encOut(x)])) : v;
const dec = a => Array.isArray(a) ? a.map(dec) : a && a.__b64 !== undefined ? Buffer.from(a.__b64, "base64") : a;
async function vid(name, args) {
  backend(); args = dec(args);
  try {
    switch (name) {
      case "caps": return { ok: true, value: await vexp.capabilities() };
      case "pickSave": return { ok: true, value: path.join(OUT, String(args[0] || "out.mp4").replace(/[\\/]/g, "_")) };
      case "begin": return { ok: true, value: await vexp.begin(args[0]) };
      case "start": return { ok: true, value: await vexp.start(args[0]) };
      case "frame": return { ok: true, value: await vexp.frame(args[0], new Uint8Array(args[1]).buffer) };
      case "finish": return { ok: true, value: await vexp.finish(args[0]) };
      case "cancel": return { ok: true, value: await vexp.cancel(args[0]) };
      case "audio": return { ok: true, value: await vexp.audio(args[0], args[1]) };
      case "reveal": return { ok: true, value: false };
      // tryb „sciezki” (launch({sciezki:true})): jak w programie - pliki ze ścieżką, ffmpeg w procesie Node (converter/media.js)
      case "register": return { ok: true, value: vmed.register(args[0]) };
      case "probe": return { ok: true, value: await vmed.probe(String(args[0])) };
      case "peaks": return { ok: true, value: encOut(await vmed.peaks(String(args[0]))) };
      case "compatStart": return { ok: true, value: await vmed.compatStart(String(args[0])) };
      case "compatStatus": return { ok: true, value: vmed.compatStatus(args[0]) };
      case "compatRead": return { ok: true, value: encOut(vmed.compatRead(args[0], args[1], args[2])) };
      case "compatFree": return { ok: true, value: vmed.compatFree(args[0]) };
      case "frStart": return { ok: true, value: vmed.frStart(String(args[0]), args[1] || {}) };
      case "frRead": return { ok: true, value: encOut(await vmed.frRead(args[0], args[1])) };
      case "frStop": return { ok: true, value: vmed.frStop(args[0]) };
      default: return { ok: false, err: "harness: nieobsługiwane " + name };
    }
  } catch (e) { return { ok: false, err: String(e && e.message || e) }; }
}
const INIT = `(()=>{const enc=a=>{if(a instanceof ArrayBuffer||ArrayBuffer.isView(a)){const u=a instanceof ArrayBuffer?new Uint8Array(a):new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return{__b64:btoa(s)}}return Array.isArray(a)?a.map(enc):a};
 const dec=v=>{if(v&&typeof v==="object"){if(typeof v.__b64==="string"){const s=atob(v.__b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}if(!Array.isArray(v))for(const k in v)v[k]=dec(v[k])}return v};
 if(window===window.top)window.jaybs={vid:async(n,a)=>dec(await window.__vid(n,enc(a))),conv:async()=>({ok:false,err:"harness"}),host:async()=>({ok:false,err:"harness"}),pathsFor:f=>[...f].map(x=>window.__jpOn&&window.__jp&&window.__jp[x.name]||""),onConv(){},onFullscreen(){}};})();`;

async function launch(o = {}) {
  // o.profile: folder profilu przeglądarki (localStorage przetrwa "ponowne uruchomienie programu"; sessionStorage nie)
  const lo = { args: ["--autoplay-policy=no-user-gesture-required"] }, co = { viewport: { width: o.w || 1500, height: o.h || 900 }, acceptDownloads: true };
  const ctx = o.profile ? await chromium.launchPersistentContext(o.profile, { ...lo, ...co }) : await (await chromium.launch(lo)).newContext(co);
  const browser = o.profile ? ctx : ctx.browser();
  const errors = [];
  await ctx.exposeFunction("__vid", vid);
  await ctx.addInitScript(INIT);
  if (o.sciezki) await ctx.addInitScript(`window.__jpOn=true;window.__jp={};`);
  await ctx.addInitScript(`try{localStorage.setItem("jaybs_ws_lang",${JSON.stringify(o.lang || "pl")})}catch{}`);
  const page = o.profile && ctx.pages().length ? ctx.pages()[0] : await ctx.newPage();
  page.on("pageerror", e => errors.push("PAGEERR " + e.message + " @ " + String(e.stack || "").split("\n").slice(1, 4).map(x => x.trim().replace(/^.*\/(modules|shared|hub)\//, "$1/")).join(" < ")));
  page.on("console", m => { if (m.type() === "error") errors.push("CONSOLE " + m.text().slice(0, 200)); });
  await page.goto("file://" + ROOT + "/hub/index.html");
  await page.waitForTimeout(500);
  // otwórz moduł Video Editor przez hub
  await page.evaluate(() => show("videoeditor"));
  const fr = await waitFrame(page, "videoeditor");
  await fr.waitForFunction(() => window.VE && document.querySelector(".ovl"), null, { timeout: 15000 });
  await page.waitForTimeout(300);
  await fr.locator(".ovl").first().press("Enter").catch(() => {});
  await fr.waitForFunction(() => !document.querySelector(".ovl"), null, { timeout: 5000 }).catch(() => {});
  const ve = fr;
  return { browser, ctx, page, ve, errors, close: () => browser.close() };
}
async function waitFrame(page, name) {
  for (let i = 0; i < 100; i++) {
    const f = page.frames().find(x => /modules\/videoeditor\/index\.html/.test(x.url()));
    if (f) return f;
    await page.waitForTimeout(100);
  }
  throw new Error("brak ramki " + name);
}
// Playwright nie przekazuje plików, których ścieżka ma znaki spoza ASCII (np. cudzysłowy „ ” w nazwach bitów) - takie pliki idą jako dane z tą samą nazwą
const MIME = { mp3: "audio/mpeg", wav: "audio/wav", flac: "audio/flac", m4a: "audio/mp4", ogg: "audio/ogg", opus: "audio/ogg", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
// (Playwright nie pozwala mieszać ścieżek i danych w jednym wywołaniu - wtedy wszystkie jako dane)
function plikiDoPola(names) {
  const ps = names.map(n => path.isAbsolute(n) ? n : path.join(MEDIA, n));
  if (ps.every(p => /^[\x20-\x7e]*$/.test(p))) return ps;
  return ps.map(p => ({ name: path.basename(p), mimeType: MIME[path.extname(p).slice(1).toLowerCase()] || "application/octet-stream", buffer: fs.readFileSync(p) }));
}
// import plików przez prawdziwe pole <input type=file>
async function importMedia(ve, names) {
  // nazwa = media sztuczne, pełna ścieżka = plik użytkownika; dane (plikiDoPola) w porcjach < 45 MB (limit Playwrighta 50 MB)
  const fl = plikiDoPola(names);
  // tryb ścieżek: program dostaje prawdziwe ścieżki plików (jak webUtils.getPathForFile w programie)
  try { await ve.page().evaluate(m => { if (window.__jpOn) Object.assign(window.__jp, m); }, Object.fromEntries(names.map(n => { const p = path.isAbsolute(n) ? n : path.join(MEDIA, n); return [path.basename(p), p]; }))); } catch { }
  if (typeof fl[0] === "string") await ve.setInputFiles("#fin", fl);
  else { let part = [], sz = 0; for (const f of fl) { if (part.length && sz + f.buffer.length > 45e6) { await ve.setInputFiles("#fin", part); part = []; sz = 0; } part.push(f); sz += f.buffer.length; } if (part.length) await ve.setInputFiles("#fin", part); }
  await ve.waitForFunction(n => { const a = [...VE.assets.values()]; return a.length >= n && a.every(x => x.state === "ready" || x.state === "err"); }, names.length, { timeout: +process.env.JIMPORT_MS || 180000 }); // długie bity: analiza tempa trwa
  return ve.evaluate(() => [...VE.assets.values()].map(a => ({ id: a.id, name: a.name, state: a.state, msg: a.msg, kind: a.kind })));
}
// pozycja elementu ramki w układzie strony (do prawdziwej myszy)
async function box(ve, sel) {
  const el = await ve.$(sel); if (!el) throw new Error("brak " + sel);
  return el.boundingBox();
}
// prosty licznik kontroli
function checker(name) {
  let pass = 0, fail = 0; const fails = [];
  const ok = (cond, msg, extra) => { if (cond) pass++; else { fail++; fails.push(msg + (extra !== undefined ? " -> " + JSON.stringify(extra) : "")); console.log("  ✗ " + msg, extra !== undefined ? JSON.stringify(extra) : ""); } };
  const done = (errors) => {
    if (errors && errors.length) { fail++; fails.push("błędy konsoli: " + errors.slice(0, 5).join(" | ")); console.log("  ✗ błędy konsoli:", errors.slice(0, 5)); }
    console.log(`${name}: ${pass} OK, ${fail} BŁĄD`); process.exitCode = fail ? 1 : 0; return { pass, fail, fails };
  };
  return { ok, done };
}
module.exports = { plikiDoPola, launch, importMedia, box, checker, ROOT, OUT, MEDIA, FF };
