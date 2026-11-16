// Harness testowy (uruchamianie: tests/ve/run.sh; wymaga Node, Playwright z Chromium i ffmpeg w PATH).
// Harness testowy Jaybs Workspace (Video Editor) - Playwright + Chromium + prawdziwy ffmpeg.
// Hub ładowany z pliku, window.jaybs podmienione na most do converter/video.js i media.js (Node).
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
// Playwright: pełny pakiet (środowisko Claude, z Chromium) albo playwright-core (komputer użytkownika, `npm run test:ve`, tylko Electron)
let PW; try { PW = require("playwright"); } catch { PW = require("playwright-core"); }
const { chromium } = PW;
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
// tryb: "electron" = prawdziwy program (domyślnie na Windows), "chromium" = hub w przeglądarce z mostem do Node (domyślnie w środowisku Claude)
const MODE = process.env.JTEST_MODE || (process.platform === "win32" ? "electron" : "chromium");
// ffmpeg: zmienna FFMPEG, na Windows ffmpeg-static z programu, inaczej ffmpeg z systemu
function findFF() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  if (process.platform === "win32") { try { const p = require(path.join(ROOT, "node_modules", "ffmpeg-static")); if (p && fs.existsSync(p)) return p; } catch { } }
  return "ffmpeg";
}
const FF = findFF();
// ffprobe: z systemu, jeśli jest; inaczej (Windows: ffmpeg-static nie ma ffprobe) - te same dane odczytane z samego ffmpeg
let hasFfprobe = null;
function ffprobe(args) {
  if (hasFfprobe === null) { try { cp.execFileSync(process.env.FFPROBE || "ffprobe", ["-version"], { stdio: "ignore" }); hasFfprobe = true; } catch { hasFfprobe = false; } }
  if (hasFfprobe) return cp.execFileSync(process.env.FFPROBE || "ffprobe", args, { maxBuffer: 1 << 26 });
  const file = args[args.length - 1], count = args.includes("-count_frames"), si = args.indexOf("-select_streams"), onlyV = si >= 0 && /^v/.test(args[si + 1]);
  const r = cp.spawnSync(FF, ["-hide_banner", "-nostdin", "-i", file, ...(count ? ["-map", "0:v:0?", "-f", "null", "-"] : [])], { encoding: "utf8", maxBuffer: 1 << 26 });
  const all = String(r.stderr || ""), cut = all.search(/Stream mapping:|Output #0/), err = cut > 0 ? all.slice(0, cut) : all, streams = [];
  for (const m of err.matchAll(/Stream #\d+:\d+[^:]*: (Video|Audio): ([a-z0-9_]+)[^\n]*/g)) {
    const line = m[0], st = { codec_type: m[1].toLowerCase(), codec_name: m[2] };
    if (st.codec_type === "video") {
      const wh = /, (\d{2,5})x(\d{2,5})/.exec(line); if (wh) { st.width = +wh[1]; st.height = +wh[2]; }
      const fr = /([\d.]+)k? tbr/.exec(line) || /([\d.]+) fps/.exec(line); if (fr) { const f = +fr[1]; st.r_frame_rate = Number.isInteger(f) ? f + "/1" : Math.round(f * 1001) + "/1001"; }
      // znaczniki kolorów: „yuv420p(tv, bt709)” albo „yuv420p(tv, smpte170m/bt709/iec61966-2-1, progressive)” (macierz/kolory podstawowe/przejście)
      const cm = /\((tv|pc)(?:, ([a-z0-9-]+)(?:\/([a-z0-9-]+)\/([a-z0-9-]+))?)?/.exec(line);
      if (cm) { st.color_range = cm[1]; if (cm[2] && !/^(progressive|top|bottom)/.test(cm[2])) { st.color_space = cm[2]; st.color_primaries = cm[3] || cm[2]; st.color_transfer = cm[4] || cm[2]; } }
    }
    streams.push(st);
  }
  if (count) { const fm = [...all.matchAll(/frame=\s*(\d+)/g)].pop(); const v = streams.find(x => x.codec_type === "video"); if (v && fm) v.nb_read_frames = fm[1]; }
  const dm = /Duration: (\d+):(\d+):([\d.]+)/.exec(err);
  const out = { streams: onlyV ? streams.filter(x => x.codec_type === "video").slice(0, 1) : streams };
  if (dm) out.format = { duration: String(+dm[1] * 3600 + +dm[2] * 60 + +dm[3]) };
  return Buffer.from(JSON.stringify(out));
}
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
      case "pickDir": return { ok: true, value: OUT }; // eksport seryjny: folder wyników testów
      case "saveSide": { // jak w main.js: tylko w folderze wyników, .jpg / .png / .txt, bez nadpisywania
        const p = String(args[0] || ""), ext = path.extname(p); if (path.dirname(path.resolve(p)) !== path.resolve(OUT) || !/^\.(jpg|png|txt)$/i.test(ext)) return { ok: false, err: "harness: saveSide poza folderem wyników" };
        let q = p, n = 2; while (fs.existsSync(q)) q = p.slice(0, p.length - ext.length) + ` (${n++})` + ext;
        fs.writeFileSync(q, typeof args[1] === "string" ? Buffer.from(args[1], "utf8") : Buffer.from(args[1])); return { ok: true, value: q };
      }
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
  if (MODE === "electron") return launchElectronVE(o);
  // o.profile: folder profilu przeglądarki (localStorage przetrwa "ponowne uruchomienie programu"; sessionStorage nie)
  // UTF-8: bez tego Chromium (Linux, środowisko Claude) gubi pliki z nazwami spoza ASCII (np. „@jaybs 140 Cmin - “Tytuł”.wav”) przy wyborze plików
  const lo = { args: ["--autoplay-policy=no-user-gesture-required"], env: { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8" } }, co = { viewport: { width: o.w || 1500, height: o.h || 900 }, acceptDownloads: true };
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
/* ---------- prawdziwy program (Electron) ---------- */
// plik Electrona: zmienna JELECTRON, Electron z node_modules programu (Windows: npm install), albo kopia w środowisku Claude
function findElectron() {
  if (process.env.JELECTRON) return process.env.JELECTRON;
  try { const p = require(path.join(ROOT, "node_modules", "electron")); if (typeof p === "string" && fs.existsSync(p)) return p; } catch { }
  return "/home/claude/el/node_modules/electron/dist/electron";
}
const ELECTRON = findElectron();
// zbudowany program (.exe z „npm run test:ve -- exe”): zmienna JEXE = ścieżka do pliku programu; wtedy bez folderu projektu w argumentach
const EXE = process.env.JEXE || "";
// o.lang, o.profile (folder danych programu - zostaje), o.w/o.h; osobny, czysty profil = testy nie zmieniają ustawień użytkownika
async function launchApp(o = {}) {
  const { _electron } = PW;
  const temp = !o.profile, userData = o.profile || fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-el-"));
  const app = await _electron.launch({ executablePath: EXE || ELECTRON, args: EXE ? ["--no-sandbox", "--user-data-dir=" + userData] : ["--no-sandbox", "--user-data-dir=" + userData, ROOT], env: { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8", ELECTRON_DISABLE_SECURITY_WARNINGS: "1", ELECTRON_ENABLE_LOGGING: "0" } /* UTF-8: inaczej nazwy z polskimi literami przy pobieraniu zamieniają się w „download” (tylko Linux) */, timeout: 60000 });
  const errors = [], main = [];
  // błędy procesu głównego (JS); wewnętrzne komunikaty Chromium „[pid:…:ERROR:plik.cc]” (GPU, dbus, dekoder) pomijane
  app.process().stderr.on("data", d => { for (const t of String(d).split(/\r?\n/)) if (/Error|Uncaught/.test(t) && !/^\[\d+:\d+\/\d+\.\d+:(ERROR|WARNING|INFO)/.test(t) && !/dbus|Fontconfig|libva|ALSA|pulse/i.test(t)) { const m = t.trim().slice(0, 300); main.push(m); if (o.mainErrors) errors.push("MAIN " + m); } });
  // okna zapisu / otwarcia / pobierania podmienione: zapis do katalogu wyników testów (bez okien systemowych)
  await app.evaluate(({ dialog, session }, out) => {
    const base = p => String(p || "plik").split(/[\\/]/).pop(), join = (d, f) => d.replace(/[\\/]+$/, "") + "/" + f; // (bez require w tym kontekście)
    globalThis.__dlg = [];
    dialog.showSaveDialog = async (w, o) => { o = (o && typeof o === "object") ? o : (w || {}); const p = join(out, base(o.defaultPath)); globalThis.__dlg.push(["save", p]); return { canceled: false, filePath: p }; };
    dialog.showOpenDialog = async (w, o) => { o = (o && typeof o === "object" && o.properties) ? o : (w || {}); const dir = (o.properties || []).includes("openDirectory"); globalThis.__dlg.push(["open", dir ? out : ""]); return dir ? { canceled: false, filePaths: [out] } : { canceled: true, filePaths: [] }; }; // folder (eksport seryjny) = katalog wyników
    session.defaultSession.on("will-download", (e, item) => { const p = join(out, item.getFilename()); globalThis.__dlg.push(["download", p]); item.setSavePath(p); });
  }, OUT);
  const page = await app.firstWindow();
  await page.setViewportSize({ width: o.w || 1500, height: o.h || 900 }).catch(() => { });
  page.on("pageerror", e => errors.push("PAGEERR " + e.message + " @ " + String(e.stack || "").split("\n").slice(1, 4).map(x => x.trim().replace(/^.*\/(modules|shared|hub)\//, "$1/")).join(" < ")));
  page.on("console", m => { if (m.type() === "error") errors.push("CONSOLE " + m.text().slice(0, 200)); });
  await page.waitForLoadState("domcontentloaded");
  if (o.lang) await page.evaluate(l => JI18N.hub(l), o.lang);
  return { app, page, errors, main, userData, close: async () => { try { await app.close(); } catch { } if (temp) try { fs.rmSync(userData, { recursive: true, force: true }); } catch { } } };
}
// to samo API co launch() w Chromium: { page, ve, errors, close } + app (proces główny)
async function launchElectronVE(o = {}) {
  const a = await launchApp({ lang: o.lang || "pl", profile: o.profile, w: o.w, h: o.h, mainErrors: true });
  const page = a.page;
  await page.waitForTimeout(500);
  await page.evaluate(() => show("videoeditor"));
  const fr = await waitFrame(page, "videoeditor");
  await fr.waitForFunction(() => window.VE && document.querySelector(".ovl"), null, { timeout: 30000 }).catch(() => { });
  await page.waitForTimeout(300);
  await fr.locator(".ovl").first().press("Enter").catch(() => { });
  await fr.waitForFunction(() => !document.querySelector(".ovl"), null, { timeout: 5000 }).catch(() => { });
  return { browser: null, ctx: null, app: a.app, page, ve: fr, errors: a.errors, main: a.main, close: a.close };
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
module.exports = { MODE, ELECTRON, launchApp, ffprobe, plikiDoPola, launch, importMedia, box, checker, ROOT, OUT, MEDIA, FF };
