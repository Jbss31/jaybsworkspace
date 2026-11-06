// Narzędzia wspólne testów Video Editora (system samodzielnego testowania, 2026-11-06):
// pliki użytkownika (tests/dane-lokalne), losowanie z seedem, raporty, porównanie zrzutów ze wzorcami,
// tempo silnikiem Beat Renamera (bez zmiany jego pliku), prawdziwa aplikacja przez Playwright _electron, pomiar płynności.
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const H = require("./harness");
const ROOT = H.ROOT;
const LOCAL = process.env.JDATA || path.join(ROOT, "tests", "dane-lokalne");
const WZORCE = path.join(LOCAL, "wzorce"), RAPORTY = path.join(LOCAL, "raporty");

/* ---------- pliki użytkownika ---------- */
const EXT = {
  video: /\.(mp4|m4v|mov|mkv|webm|avi)$/i, audio: /\.(wav|mp3|flac|aiff?|m4a|aac|ogg|opus)$/i,
  image: /\.(png|jpe?g|gif|webp|bmp)$/i, svg: /\.svgz?$/i
};
function walk(d, out = []) {
  let list = []; try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { return out; }
  for (const e of list) {
    const p = path.join(d, e.name);
    if (e.isDirectory() || (e.isSymbolicLink() && fs.statSync(p).isDirectory())) { if (!/^(wzorce|raporty)$/i.test(e.name)) walk(p, out); }
    else if (!/^readme\.txt$/i.test(e.name) && !/^(CO_TU_WRZUCIC|PRZEKAZANIE).*\.txt$/i.test(e.name)) out.push(p);
  }
  return out;
}
// tempo z nazwy bitu: „@jaybs 120 Bmin - …”, „trap_145bpm.wav”, „… 140 BPM …”
function bpmFromName(n) {
  const b = path.basename(n);
  let m = /(\d{2,3}(?:[.,]\d+)?)\s*bpm/i.exec(b); if (m) return +m[1].replace(",", ".");
  m = /@\S+\s+(\d{2,3})\b/.exec(b); if (m) return +m[1];
  m = /(?:^|[\s_-])(\d{2,3})(?=[\s_-]+[A-G][#b]?(?:min|maj|m)?\b)/i.exec(b); if (m) return +m[1];
  return null;
}
let lokalneMemo = null;
function lokalne() {
  if (lokalneMemo) return lokalneMemo;
  const all = walk(LOCAL), o = { root: LOCAL, video: [], audio: [], beaty: [], image: [], svg: [], inne: [] };
  for (const f of all) {
    const rel = path.relative(LOCAL, f).replace(/\\/g, "/");
    if (/^audio\/jaybs-beaty\//i.test(rel) && EXT.audio.test(f)) o.beaty.push({ path: f, bpm: bpmFromName(f) });
    else if (EXT.video.test(f)) o.video.push(f);
    else if (EXT.audio.test(f)) o.audio.push(f);
    else if (EXT.svg.test(f)) o.svg.push(f);
    else if (EXT.image.test(f)) o.image.push(f);
    else o.inne.push(f);
  }
  for (const k of ["video", "audio", "image", "svg"]) o[k].sort();
  o.beaty.sort((a, b) => a.path < b.path ? -1 : 1);
  return (lokalneMemo = o);
}
// opis wideo (ffprobe) - pamiętany
const probeMemo = new Map();
function probe(f) {
  if (probeMemo.has(f)) return probeMemo.get(f);
  let o = { ok: false };
  try {
    const j = JSON.parse(cp.execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate:format=duration", "-of", "json", f]).toString());
    const v = (j.streams || []).find(s => s.codec_type === "video"), a = (j.streams || []).find(s => s.codec_type === "audio");
    o = { ok: true, dur: +(j.format || {}).duration || 0, w: v ? v.width : 0, h: v ? v.height : 0, hasA: !!a, hasV: !!v };
  } catch { }
  probeMemo.set(f, o); return o;
}
// wybór plików do scenariusza; brak kategorii = media sztuczne + komunikat
function wybierz(kind, n, opt = {}) {
  const L = lokalne(); let list = (L[kind] || []).map(x => x.path || x); // bity: {path, bpm}
  if (kind === "video" && opt.maxMB) list = list.filter(f => fs.statSync(f).size <= opt.maxMB * 1048576);
  if (kind === "video" && opt.maxDur) list = list.filter(f => probe(f).dur <= opt.maxDur);
  if (kind === "video" && opt.minDur) list = list.filter(f => probe(f).dur >= opt.minDur);
  if (kind === "video" && opt.withAudio) list = list.filter(f => probe(f).hasA);
  if (list.length) return { files: (opt.rng ? opt.rng.shuffle(list) : list).slice(0, n), local: true };
  const fb = { video: ["k1.webm", "k2.webm", "k3.webm", "clip.webm"], audio: ["beat.wav"], beaty: ["beat.wav"], image: ["pic.png"] }[kind] || [];
  const msg = { video: "video\\ (klipy MP4/MOV/WEBM)", audio: "audio\\ (sample)", beaty: "audio\\jaybs-beaty\\ (bity z tempem w nazwie)", image: "obrazy\\png|jpeg|gif|webp\\" }[kind];
  console.log(`  ℹ brak plików w tests\\dane-lokalne\\${msg} - używam mediów sztucznych (wrzuć pliki, żeby testować na prawdziwych)`);
  return { files: fb.slice(0, n).map(x => path.join(H.MEDIA, x)), local: false };
}

/* ---------- losowanie z seedem (ten sam seed = ten sam projekt) ---------- */
function rng(seed) {
  let s = (seed >>> 0) || 1;
  const next = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const r = {
    next, seed,
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    real: (a, b) => a + next() * (b - a),
    pick: a => a[Math.floor(next() * a.length)],
    chance: p => next() < p,
    shuffle: a => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }
  };
  return r;
}

/* ---------- raporty ---------- */
const stamp = () => { const d = new Date(), z = n => String(n).padStart(2, "0"); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`; };
function raportDir(name) { const d = path.join(RAPORTY, stamp() + "-" + name); fs.mkdirSync(d, { recursive: true }); return d; }
function zapisz(p, data) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, typeof data === "string" ? data : JSON.stringify(data, null, 1)); return p; }

/* ---------- zrzuty: porównanie ze wzorcami (sharp: zmniejszenie + średnia różnica jasności) ---------- */
let sharp = null; try { sharp = require("sharp"); } catch { }
async function sygnatura(file) {
  const { data } = await sharp(file).resize(160, 90, { fit: "fill" }).greyscale().raw().toBuffer({ resolveWithObject: true });
  return data;
}
// porównuje zrzut z wzorcem; brak wzorca -> zapisuje nowy (pierwszy przebieg). Zwraca {nowy, diff (0-255), ok}
async function wzorzec(file, name, prog = 12) {
  if (!sharp) return { ok: true, pominięto: "brak sharp" };
  const w = path.join(WZORCE, name + ".png");
  if (!fs.existsSync(w) || process.env.NOWE_WZORCE === "1") { fs.mkdirSync(WZORCE, { recursive: true }); fs.copyFileSync(file, w); return { ok: true, nowy: true, diff: 0 }; }
  const [a, b] = await Promise.all([sygnatura(file), sygnatura(w)]);
  let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  const diff = +(s / a.length).toFixed(2);
  return { ok: diff <= prog, nowy: false, diff, wzorzec: w };
}
// arkusz zrzutów (do przejrzenia przez Claude): siatka miniatur z podpisami
async function arkusz(files, out, cols = 6, w = 400) {
  if (!sharp || !files.length) return null;
  const h = Math.round(w * 9 / 16), lab = 18, rows = Math.ceil(files.length / cols);
  const comps = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i], x = (i % cols) * w, y = Math.floor(i / cols) * (h + lab);
    comps.push({ input: await sharp(f.file || f).resize(w, h, { fit: "contain", background: "#000" }).png().toBuffer(), left: x, top: y + lab });
    const t = String(f.label || path.basename(f.file || f)).replace(/[<&>]/g, "").slice(0, 60);
    comps.push({ input: Buffer.from(`<svg width="${w}" height="${lab}"><rect width="100%" height="100%" fill="#222"/><text x="4" y="13" font-family="monospace" font-size="12" fill="#fff">${t}</text></svg>`), left: x, top: y });
  }
  await sharp({ create: { width: cols * w, height: rows * (h + lab), channels: 3, background: "#111" } }).composite(comps).png().toFile(out);
  return out;
}

/* ---------- tempo: silnik Beat Renamera (funkcje wycięte z modules/renamer/index.html, plik bez zmian) ---------- */
let renamerBpm = null;
function renamerEngine() {
  if (renamerBpm) return renamerBpm;
  const src = fs.readFileSync(path.join(ROOT, "modules/renamer/index.html"), "utf8");
  const grab = name => {
    const i = src.search(new RegExp("(async\\s+)?function\\s+" + name + "\\s*\\(")); if (i < 0) throw new Error("Beat Renamer: brak funkcji " + name);
    let p = src.indexOf("(", i), q = 0; for (; p < src.length; p++) { if (src[p] === "(") q++; else if (src[p] === ")") { q--; if (!q) break; } } // koniec listy parametrów (np. opt={})
    let j = src.indexOf("{", p), d = 0, k = j;
    for (; k < src.length; k++) { const ch = src[k]; if (ch === "{") d++; else if (ch === "}") { d--; if (!d) break; } }
    return src.slice(i, k + 1);
  };
  const fftCache = /const\s+fftCache\s*=\s*\{\s*\}\s*;/.test(src) ? "const fftCache={};" : "";
  const code = `"use strict";const tick=()=>Promise.resolve();${fftCache}${["getFFT", "normEnv", "dftMag", "foldBpm", "analyzeBPM"].map(grab).join("\n")};return{analyzeBPM,foldBpm};`;
  renamerBpm = new Function(code)();
  return renamerBpm;
}
// jak w Beat Renamerze: 22050 Hz mono, środkowe 120 s, tempo złożone do zakresu Auto (78-156)
async function bpmRenamer(file, lo = 78) {
  const raw = cp.execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", "22050", "-f", "f32le", "-"], { maxBuffer: 1 << 30 });
  let x = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  const take = Math.min(x.length, 120 * 22050), st = Math.max(0, Math.floor((x.length - take) / 2));
  x = x.slice(st, st + take);
  const E = renamerEngine(), b = await E.analyzeBPM(x, 22050);
  return Math.round(E.foldBpm(b, lo) * 10) / 10;
}
// zgodne: to samo tempo albo pół / podwójne (oktawa); 3:2 (np. 65 zamiast 97) to błąd - siatka beatów się rozjeżdża
const zgodneTempo = (a, b, tol = 2) => { if (!a || !b) return false; for (const k of [1, 2, .5]) if (Math.abs(a * k - b) <= tol * Math.max(1, k)) return true; return false; };

/* ---------- prawdziwa aplikacja (Electron 33 w środowisku Claude) ---------- */
const ELECTRON = process.env.JELECTRON || "/home/claude/el/node_modules/electron/dist/electron";
const maElectron = () => fs.existsSync(ELECTRON);
async function launchApp(o = {}) {
  const { _electron } = require("playwright");
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-el-"));
  const app = await _electron.launch({ executablePath: ELECTRON, args: ["--no-sandbox", "--user-data-dir=" + userData, ROOT], env: { ...process.env, LANG: "C.UTF-8", LC_ALL: "C.UTF-8", ELECTRON_DISABLE_SECURITY_WARNINGS: "1", ELECTRON_ENABLE_LOGGING: "0" } /* UTF-8: inaczej nazwy z polskimi literami przy pobieraniu zamieniają się w „download” (tylko Linux) */, timeout: 60000 });
  const errors = [], main = [];
  // błędy procesu głównego (JS); wewnętrzne komunikaty Chromium „[pid:…:ERROR:plik.cc]” (GPU, dbus, dekoder) pomijane
  app.process().stderr.on("data", d => { for (const t of String(d).split(/\r?\n/)) if (/Error|Uncaught/.test(t) && !/^\[\d+:\d+\/\d+\.\d+:(ERROR|WARNING|INFO)/.test(t) && !/dbus|Fontconfig|libva|ALSA|pulse/i.test(t)) main.push(t.trim().slice(0, 300)); });
  // okna zapisu / otwarcia / pobierania podmienione: zapis do katalogu wyników testów (bez okien systemowych)
  await app.evaluate(({ dialog, session }, out) => {
    const base = p => String(p || "plik").split(/[\\/]/).pop(), join = (d, f) => d.replace(/[\\/]+$/, "") + "/" + f; // (bez require w tym kontekście)
    globalThis.__dlg = [];
    dialog.showSaveDialog = async (w, o) => { o = (o && typeof o === "object") ? o : (w || {}); const p = join(out, base(o.defaultPath)); globalThis.__dlg.push(["save", p]); return { canceled: false, filePath: p }; };
    dialog.showOpenDialog = async () => { globalThis.__dlg.push(["open"]); return { canceled: true, filePaths: [] }; };
    session.defaultSession.on("will-download", (e, item) => { const p = join(out, item.getFilename()); globalThis.__dlg.push(["download", p]); item.setSavePath(p); });
  }, H.OUT);
  const page = await app.firstWindow();
  await page.setViewportSize({ width: o.w || 1500, height: o.h || 900 }).catch(() => { });
  page.on("pageerror", e => errors.push("PAGEERR " + e.message + " @ " + String(e.stack || "").split("\n").slice(1, 4).map(x => x.trim().replace(/^.*\/(modules|shared|hub)\//, "$1/")).join(" < ")));
  page.on("console", m => { if (m.type() === "error") errors.push("CONSOLE " + m.text().slice(0, 200)); });
  await page.waitForLoadState("domcontentloaded");
  if (o.lang) await page.evaluate(l => JI18N.hub(l), o.lang);
  return { app, page, errors, main, userData, close: async () => { try { await app.close(); } catch { } try { fs.rmSync(userData, { recursive: true, force: true }); } catch { } } };
}
async function veFrame(page) {
  for (let i = 0; i < 150; i++) { const f = page.frames().find(x => /modules\/videoeditor\/index\.html/.test(x.url())); if (f) return f; await page.waitForTimeout(100); }
  throw new Error("brak ramki Video Editora");
}

/* ---------- płynność: odtwarzanie z pomiarem (dane z trybu diagnostycznego, VE.diag) ---------- */
async function graj(ve, from, dur) {
  return ve.evaluate(async ([from, dur]) => {
    VE.seek(from); await new Promise(r => setTimeout(r, 900)); VE.diag.reset();
    const samples = []; VE.play(1); const t0 = performance.now();
    while (performance.now() - t0 < dur * 1000) {
      await new Promise(r => setTimeout(r, 200));
      const d = VE.diag.data(1000);
      samples.push({ tm: d.tm, fps: d.frames.fps, eng: d.engines.filter(e => e.inTime && !e.covered).map(e => ({ c: e.clip, lag: e.lag, st: e.state })) });
    }
    VE.pause();
    const d = VE.diag.data(dur * 1000 + 500);
    return { tm: VE.tm, frames: d.frames, engines: d.engines, layers: d.layers, events: VE.diag.events(), samples, memory: d.memory };
  }, [from, dur]);
}
// ocena płynności (progi luźne: środowisko testowe ma 2 rdzenie i brak GPU)
function ocenPlynnosc(m, o = {}) {
  const f = m.frames, lagi = [];
  for (const s of m.samples.slice(Math.ceil((o.skip || 1.5) / .2))) for (const e of s.eng) if (e.lag != null) lagi.push(e.lag);
  const maxLag = lagi.length ? Math.max(...lagi) : null;
  const restarts = m.engines.reduce((a, e) => a + e.restarts, 0), errs = m.engines.reduce((a, e) => a + e.errs, 0);
  return { fpsAvg: f.avgDt ? +(1000 / f.avgDt).toFixed(1) : 0, p95: f.p95Dt, maxDt: f.maxDt, long: f.long, maxLag, restarts, errs };
}

/* ---------- eksport przez prawdziwe okno eksportu (MP4 / GIF), zakres od I do O ---------- */
async function eksport(ve, o) {
  const fmt = o.fmt || "mp4", ext = "." + fmt;
  for (const f of fs.readdirSync(H.OUT)) if (f.endsWith(ext) || f.endsWith(".part")) fs.unlinkSync(path.join(H.OUT, f));
  await ve.evaluate(([a, b]) => { VE.proj.ioIn = a; VE.proj.ioOut = b; VE.redraw(); }, [o.t0, o.t1]);
  await ve.click("#bexp"); await ve.waitForSelector("#xfm");
  await ve.selectOption("#xfm", fmt); await ve.selectOption(".ovl .mbox select >> nth=1", "io");
  if (fmt === "mp4") await ve.selectOption(".ovl .mbox select >> nth=2", o.res || "480");
  else { await ve.selectOption("#xgw", o.gw || "320"); if (o.gf) await ve.selectOption("#xgf", String(o.gf)); }
  const t0 = Date.now();
  await ve.locator(".ovl .mbox button", { hasText: /Eksportuj|Export/ }).click();
  await ve.waitForFunction(() => !VE.exporting && /zakończony|Gotowe|Błąd|nie powiódł|finished|Done|Error|failed/i.test((document.querySelector(".ovl .mbox") || {}).textContent || ""), null, { timeout: o.timeout || 600000, polling: 250 }).catch(() => { });
  const msg = await ve.evaluate(() => (document.querySelector(".ovl .mbox") || {}).textContent || "");
  const files = fs.readdirSync(H.OUT).filter(f => f.endsWith(ext)).map(f => path.join(H.OUT, f));
  await ve.locator(".ovl .mbox button", { hasText: /Zamknij|Close/ }).click().catch(() => { });
  return { ok: /zakończony|finished/i.test(msg) && files.length === 1, msg: msg.replace(/\s+/g, " ").slice(0, 200), file: files[0] || null, sek: +((Date.now() - t0) / 1000).toFixed(1) };
}
// opis pliku wynikowego + klatki bez zmian (zamrożenia) w szarości 64x36
function analizaPliku(file) {
  const j = JSON.parse(cp.execFileSync("ffprobe", ["-v", "error", "-count_frames", "-show_entries", "stream=codec_type,codec_name,width,height,nb_read_frames,r_frame_rate:format=duration", "-of", "json", file]).toString());
  const v = j.streams.find(s => s.codec_type === "video") || {}, a = j.streams.find(s => s.codec_type === "audio");
  const raw = cp.execFileSync("ffmpeg", ["-v", "error", "-i", file, "-vf", "scale=64:36,format=gray", "-f", "rawvideo", "-"], { maxBuffer: 1 << 28 });
  const fsz = 64 * 36, n = Math.floor(raw.length / fsz), d = [];
  for (let i = 1; i < n; i++) { let x = 0; for (let k = 0; k < fsz; k++) x += Math.abs(raw[i * fsz + k] - raw[(i - 1) * fsz + k]); d.push(x / fsz); }
  let maxRun = 0, run = 0; for (const x of d) { if (x < .05) { run++; maxRun = Math.max(maxRun, run); } else run = 0; }
  const mean = []; for (let i = 0; i < n; i++) { let x = 0; for (let k = 0; k < fsz; k++) x += raw[i * fsz + k]; mean.push(x / fsz); }
  return { codec: v.codec_name, w: v.width, h: v.height, frames: +v.nb_read_frames || n, fps: v.r_frame_rate, dur: +(j.format || {}).duration || 0, audio: a ? a.codec_name : null, diffs: d, frozenRun: maxRun, czarne: mean.filter(x => x < 2).length };
}
// klatka pliku (PNG) do porównań i arkuszy
function klatka(file, n, out) { cp.execFileSync("ffmpeg", ["-v", "error", "-y", "-i", file, "-vf", `select=eq(n\\,${n})`, "-frames:v", "1", out]); return out; }
// zrzut samego podglądu (canvas #pv) do pliku PNG
async function zrzutPodgladu(ve, out) {
  const b64 = await ve.evaluate(() => document.getElementById("pv").toDataURL("image/png").split(",")[1]);
  fs.writeFileSync(out, Buffer.from(b64, "base64")); return out;
}
// czekanie aż podgląd pokaże właściwą klatkę (wideo przewinięte, Visualizer+ policzony)
async function ustaw(ve, t, ms = 8000) {
  await ve.evaluate(t => { VE.pause(); VE.seek(t); }, t);
  await ve.waitForFunction(t => {
    const vids = [...VE.R.pvPool.values()].map(e => e.el); if (vids.some(v => v.seeking || v.readyState < 2)) return false;
    for (const it of VE.R.plan(t)) for (const c of (it.kind === "clip" ? [it.c] : [it.a, it.b])) {
      if (c.k !== "viz2") continue; const s = VE.VZ.sess.get("pv:" + c.id); if (!s || !s.last) return false;
    }
    return true;
  }, t, { timeout: ms, polling: 100 }).catch(() => { });
  await ve.evaluate(() => { VE.rerender(); }); await new Promise(r => setTimeout(r, 250));
}

module.exports = { _eng: () => renamerEngine(), eksport, analizaPliku, klatka, zrzutPodgladu, ustaw, LOCAL, WZORCE, RAPORTY, lokalne, wybierz, probe, bpmFromName, rng, raportDir, zapisz, stamp, wzorzec, arkusz, sygnatura, bpmRenamer, zgodneTempo, maElectron, launchApp, veFrame, graj, ocenPlynnosc, ELECTRON };
