// Silnik konwertera audio oparty o ffmpeg. Czysty Node (bez Electrona), dzieki temu mozna go testowac osobno.
// Wszystkie argumenty ffmpeg sa budowane z zwalidowanych, wyliczeniowych opcji (nigdy z surowego tekstu od UI)
// i uruchamiane przez spawn bez powloki, wiec nie ma wstrzykiwania polecen.
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const FORMATS = {
  wav:  { ext: "wav",  muxer: "wav",   lossless: true,  label: "WAV" },
  aiff: { ext: "aiff", muxer: "aiff",  lossless: true,  label: "AIFF" },
  flac: { ext: "flac", muxer: "flac",  lossless: true,  label: "FLAC" },
  alac: { ext: "m4a",  muxer: "ipod",  lossless: true,  label: "ALAC (M4A)" },
  mp3:  { ext: "mp3",  muxer: "mp3",   lossless: false, label: "MP3" },
  aac:  { ext: "m4a",  muxer: "ipod",  lossless: false, label: "AAC (M4A)" },
  ogg:  { ext: "ogg",  muxer: "ogg",   lossless: false, label: "OGG Vorbis" },
  opus: { ext: "opus", muxer: "opus",  lossless: false, label: "Opus" }
};
const QUALITY = {
  wav: [], aiff: [],
  flac: ["c8", "c12", "c5", "c0"],
  alac: [],
  mp3: ["cbr320", "v0", "cbr256", "cbr192", "v2", "cbr128"],
  aac: ["b320", "b256", "b192", "b128"],
  ogg: ["q10", "q8", "q6", "q4"],
  opus: ["b256", "b192", "b128", "b96", "b64"]
};
const RATES = [22050, 32000, 44100, 48000, 88200, 96000, 176400, 192000];
const MP3_RATES = [48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000];
const DITHER = { none: null, tpdf: "triangular", tpdf_hp: "triangular_hp", shibata: "shibata" };
const AUDIO_EXT = /\.(wav|wave|mp3|flac|m4a|mp4|aac|ogg|oga|opus|aif|aiff|aifc|wma|ape|wv|caf|w64|webm|mka|mpc)$/i;

const LOSSLESS_CODEC = /^(pcm_|flac$|alac$|wavpack$|ape$|tta$|tak$|truehd$|mlp$|dsd_|wmalossless$)/;

function chCount(s) {
  s = String(s || "").trim();
  let m;
  if (s === "mono") return 1;
  if (s === "stereo") return 2;
  if (s === "quad") return 4;
  if ((m = s.match(/^(\d+) channels/))) return +m[1];
  if ((m = s.match(/^(\d+)\.(\d+)/))) return +m[1] + +m[2];
  return 2;
}
function parseTags(txt) {
  const tags = {};
  for (const line of String(txt).split(/\r?\n/)) {
    if (!line || line[0] === ";") continue;
    const i = line.search(/(?<!\\)=/);
    if (i < 1) continue;
    const k = line.slice(0, i).toLowerCase(), v = line.slice(i + 1).replace(/\\(.)/g, "$1");
    if (k === "encoder") continue;
    tags[k] = v;
  }
  return tags;
}
function parseInfo(stderr, globalTxt, streamTxt) {
  const info = { ok: false };
  let m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  info.duration = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0;
  const line = (stderr.match(/Stream #0:\d+[^\n]*: Audio: [^\n]*/) || [])[0];
  if (!line) return info;
  info.codec = (line.match(/Audio: ([a-z0-9_]+)/i) || [])[1] || "?";
  info.sampleRate = +((line.match(/(\d+) Hz/) || [])[1] || 0);
  info.channels = chCount((line.match(/Hz, ([^,]+),/) || [])[1]);
  info.sampleFmt = (line.match(/Hz, [^,]+, ([a-z0-9]+)/i) || [])[1] || "";
  const bits = (line.match(/\((\d+) bit\)/) || [])[1];
  info.kbps = +((line.match(/(\d+) kb\/s/) || [])[1] || 0);
  info.lossless = LOSSLESS_CODEC.test(info.codec);
  let depth = null;
  if (info.lossless) {
    if (/^pcm_u8/.test(info.codec)) depth = 8;
    else if (/^pcm_s16|^pcm_s8/.test(info.codec)) depth = /s8/.test(info.codec) ? 8 : 16;
    else if (/^pcm_s24/.test(info.codec)) depth = 24;
    else if (/^pcm_s32/.test(info.codec)) depth = 32;
    else if (/^pcm_f32/.test(info.codec)) depth = "32f";
    else if (/^pcm_f64/.test(info.codec)) depth = "64f";
    else if (bits) depth = +bits;
    else if (/^s16/.test(info.sampleFmt)) depth = 16;
    else if (/^s32/.test(info.sampleFmt)) depth = 24;
    else if (/^fltp?$|^dblp?$/.test(info.sampleFmt)) depth = "32f";
    else depth = 24;
  }
  info.depth = depth;
  info.hasCover = /Stream #0:\d+[^\n]*: Video:[^\n]*\(attached pic\)/.test(stderr);
  info.hasVideo = /Stream #0:\d+[^\n]*: Video:/.test(stderr) && !info.hasCover;
  const gt = parseTags(globalTxt || ""), st = parseTags(streamTxt || "");
  info.tags = Object.assign({}, st, gt);
  info.tagsInStream = Object.keys(gt).length === 0 && Object.keys(st).length > 0;
  info.ok = info.sampleRate > 0;
  return info;
}

function run(bin, args, { onStdout, onStderr, timeoutMs, track } = {}) {
  return new Promise(resolve => {
    let out = "", err = "", done = false, child;
    try { child = spawn(bin, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); }
    catch (e) { return resolve({ code: -1, out, err: String(e.message || e), spawnError: true }); }
    if (track) track(child);
    let timer = null;
    const fin = r => { if (done) return; done = true; if (timer) clearTimeout(timer); resolve(r); };
    child.stdout.on("data", d => { const s = d.toString("utf8"); if (onStdout) onStdout(s); else out += s; if (out.length > 4e6) out = out.slice(-2e6); });
    child.stderr.on("data", d => { const s = d.toString("utf8"); err += s; if (err.length > 4e6) err = err.slice(-2e6); if (onStderr) onStderr(s); });
    child.on("error", e => fin({ code: -1, out, err: err || String(e.message || e), spawnError: true }));
    child.on("close", (code, sig) => fin({ code, sig, out, err }));
    if (timeoutMs) timer = setTimeout(() => { try { child.kill("SIGKILL"); } catch {} }, timeoutMs);
  });
}

const clean = (s, n = 500) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, n);
const isNum = v => typeof v === "number" && isFinite(v);
function nearestMp3Rate(r) {
  if (MP3_RATES.includes(r)) return r;
  if (r > 48000) return r % 44100 === 0 ? 44100 : 48000;
  return MP3_RATES.find(x => x <= r) || 8000;
}

// nowa okładka: plik JPG/PNG, istnieje, do 20 MB (inaczej pomijana)
function coverFileOf(j) {
  const p = j && typeof j.coverFile === "string" ? j.coverFile : "";
  if (!p || !/\.(jpe?g|png)$/i.test(p)) return null;
  try { const st = fs.statSync(p); return st.isFile() && st.size > 0 && st.size <= 20 * 1048576 ? p : null; } catch { return null; }
}

function createEngine({ ffmpegPath }) {
  let caps = null;
  const running = new Map(); // id -> { child, cancelled }

  async function capabilities(force) {
    if (caps && !force) return caps;
    const c = { ok: false, ffmpegPath, version: "", formats: {}, soxr: false, errors: {} };
    const v = await run(ffmpegPath, ["-hide_banner", "-version"], { timeoutMs: 15000 });
    if (v.spawnError || v.code !== 0) { c.error = "Nie udało się uruchomić ffmpeg: " + clean(v.err, 200); caps = c; return c; }
    c.version = (v.out.match(/ffmpeg version (\S+)/) || [])[1] || "?";
    const gpl = /--enable-gpl/.test((await run(ffmpegPath, ["-hide_banner", "-buildconf"], { timeoutMs: 15000 })).err + "");
    c.gpl = gpl;
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jw-cap-"));
    const src = ["-f", "lavfi", "-i", "sine=frequency=440:duration=0.4:sample_rate=48000", "-ac", "2"];
    // sprawdzenie, czy soxr dziala
    const sx = await run(ffmpegPath, ["-hide_banner", "-nostdin", ...src, "-af", "aresample=osr=44100:resampler=soxr:precision=28", "-f", "null", "-"], { timeoutMs: 20000 });
    c.soxr = sx.code === 0;
    for (const fmt of Object.keys(FORMATS)) {
      const q = QUALITY[fmt][0] || null;
      const plan = { format: fmt, quality: q, outBits: 16, outFmt: fmt === "wav" || fmt === "aiff" || fmt === "flac" || fmt === "alac" ? "s16" : null, rate: 48000, channels: 2 };
      const f = path.join(tmp, "t." + FORMATS[fmt].ext);
      const r = await run(ffmpegPath, ["-hide_banner", "-nostdin", "-y", ...src, ...codecArgs(plan), "-f", FORMATS[fmt].muxer, f], { timeoutMs: 30000 });
      let ok = r.code === 0 && fs.existsSync(f) && fs.statSync(f).size > 100;
      c.formats[fmt] = ok;
      if (!ok) c.errors[fmt] = clean(r.err.split("\n").filter(Boolean).slice(-2).join(" "), 200);
    }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {}
    c.ok = Object.values(c.formats).some(Boolean);
    caps = c; return c;
  }

  async function probe(file) {
    if (typeof file !== "string" || !path.isAbsolute(file)) return { ok: false, error: "Niepoprawna ścieżka." };
    let st; try { st = fs.statSync(file); } catch { return { ok: false, error: "Nie znaleziono pliku." }; }
    if (!st.isFile()) return { ok: false, error: "To nie jest plik." };
    // tagi bywaja globalne (MP3, FLAC, M4A) albo w metadanych strumienia (OGG, Opus): czytamy oba zrodla
    const [r, r2] = await Promise.all([
      run(ffmpegPath, ["-hide_banner", "-nostdin", "-i", file, "-map_metadata", "0", "-f", "ffmetadata", "-"], { timeoutMs: 60000 }),
      run(ffmpegPath, ["-hide_banner", "-nostdin", "-i", file, "-map_metadata", "0:s:a:0", "-f", "ffmetadata", "-"], { timeoutMs: 60000 })
    ]);
    const info = parseInfo(r.err, r.out, r2.out);
    if (info.kbps > 100000) info.kbps = 0;
    if (!info.ok) return { ok: false, error: "Brak ścieżki audio lub nieobsługiwany plik." };
    info.size = st.size; info.name = path.basename(file);
    return info;
  }

  // Plan konwersji: efektywne ustawienia + ostrzezenia (bez uruchamiania ffmpeg).
  function makePlan(job, info, c) {
    const notes = [], warnings = [];
    const format = FORMATS[job.format] ? job.format : "flac";
    const F = FORMATS[format];
    const qs = QUALITY[format];
    let quality = qs.length ? (qs.includes(job.quality) ? job.quality : qs[0]) : null;
    const srcRate = info.sampleRate;
    const srcCh = info.channels || 2;
    // kanaly
    let channels = job.channels === "mono" ? 1 : job.channels === "stereo" ? 2 : srcCh;
    if (format === "mp3" && channels > 2) { channels = 2; notes.push("MP3 obsługuje maks. 2 kanały, zmiksowano do stereo."); }
    if (format === "opus" && channels > 8) channels = 8;
    const chChange = channels !== srcCh;
    if (chChange && srcCh === 2 && channels === 1) notes.push("Stereo zmiksowane do mono.");
    // probkowanie
    let rate = job.rate === "keep" || !isNum(job.rate) ? srcRate : job.rate;
    if (isNum(job.rate) && !RATES.includes(job.rate)) rate = srcRate;
    const want = rate;
    if (format === "mp3") rate = nearestMp3Rate(rate);
    else if (format === "aac" && rate > 96000) rate = rate % 44100 === 0 ? 44100 : 48000;
    else if (format === "opus") rate = 48000;
    else if (format === "ogg" && rate > 192000) rate = 192000;
    if (rate !== want) notes.push(`Format ${F.label} nie obsługuje ${want} Hz, użyto ${rate} Hz.`);
    else if (rate !== srcRate && format === "opus") notes.push("Opus pracuje zawsze w 48 kHz.");
    const rateChange = rate !== srcRate;
    // glebia (formaty bezstratne)
    let outBits = null, outFmt = null, srcDepth = info.depth;
    if (["wav", "aiff", "flac", "alac"].includes(format)) {
      let b = job.bits;
      if (b === "keep" || !["16", "24", "32f"].includes(String(b))) {
        if (srcDepth === null || srcDepth === undefined) b = 24;                 // zrodlo stratne
        else if (srcDepth === 8 || srcDepth === 16) b = 16;
        else if (srcDepth === 24) b = 24;
        else if (srcDepth === 32) b = format === "wav" || format === "aiff" ? 32 : 24;
        else b = format === "wav" ? "32f" : 24;                                 // zrodlo float
      } else b = String(b) === "32f" ? "32f" : +b;
      if (b === "32f" && format !== "wav") { b = format === "aiff" ? 32 : 24; notes.push(`${F.label} nie obsługuje 32-bit float, użyto ${b}-bit.`); }
      if (b === 32 && (format === "flac" || format === "alac")) b = 24;
      outBits = b;
      outFmt = b === 16 ? "s16" : b === "32f" ? "flt" : "s32";
      if (b !== 16 && b !== 24 && b !== 32 && b !== "32f") outBits = 24;
      if (format === "alac") outFmt = b === 16 ? "s16p" : "s32p";
    }
    // normalizacja
    const norm = job.norm && isNum(job.norm.target) && job.norm.target <= 0 && job.norm.target >= -40 ? { target: job.norm.target, clampTP: job.norm.clampTP !== false, tpLimit: isNum(job.norm.tpLimit) ? job.norm.tpLimit : -1 } : null;
    // dither (tylko przy zejsciu do liczb calkowitych)
    const intOut = outFmt === "s16" || outFmt === "s32" || outFmt === "s16p" || outFmt === "s32p";
    const processing = rateChange || chChange || !!norm;
    let dither = "none";
    if (intOut) {
      const auto = job.dither === "auto" || !(job.dither in DITHER);
      if (auto) dither = outBits === 16 && (!(srcDepth === 16 || srcDepth === 8) || processing) ? "tpdf_hp" : "none";
      else dither = job.dither;
    }
    const lossless = !!(F.lossless && info.lossless && !processing && dither === "none" &&
      ((outBits === "32f" && srcDepth === "32f") || (typeof outBits === "number" && typeof srcDepth === "number" && outBits >= srcDepth)));
    if (F.lossless && !info.lossless) notes.push("Źródło jest stratne: konwersja do formatu bezstratnego nie przywróci utraconej jakości.");
    if (!F.lossless && !info.lossless) warnings.push("Konwersja stratne → stratne obniża jakość. Jeśli masz oryginał, użyj go jako źródła.");
    // okladka i tagi
    const coverOk = ["mp3", "flac", "aac", "alac"].includes(format);
    // okładka: "new" - nowa z pliku obrazu (wysłana z Image Convertera), "src" - z pliku źródłowego, false - bez
    const cover = job.coverFile && coverOk ? "new" : !!job.keepCover && info.hasCover && coverOk ? "src" : false;
    if ((job.keepCover && info.hasCover || job.coverFile) && !coverOk) notes.push(`${F.label} nie przechowuje okładki, pominięto.`);
    else if (cover === "new") notes.push("Nowa okładka: " + path.basename(job.coverFile) + (info.hasCover ? " (zastępuje okładkę ze źródła)." : "."));
    return { format, ext: F.ext, muxer: F.muxer, quality, rate, rateChange, channels, chChange, outBits, outFmt, dither, resampler: c && c.soxr ? "soxr" : "swr", lossless, intOut, norm, cover, keepTags: job.keepTags !== false, srcDepth, notes, warnings, };
  }

  function filterChain(plan, gainDb) {
    const parts = [];
    if (plan.chChange) parts.push("aformat=channel_layouts=" + (plan.channels === 1 ? "mono" : "stereo"));
    if (gainDb && Math.abs(gainDb) > 1e-6) parts.push(`volume=${gainDb.toFixed(4)}dB`);
    const dith = plan.intOut && DITHER[plan.dither];
    if (plan.rateChange || dith) {
      const o = [];
      if (plan.rateChange) {
        o.push("osr=" + plan.rate);
        if (plan.resampler === "soxr") o.push("resampler=soxr", "precision=28");
        else o.push("resampler=swr", "filter_size=64", "phase_shift=14", "linear_interp=0", "cutoff=0.97");
      }
      if (plan.outFmt) o.push("out_sample_fmt=" + plan.outFmt.replace(/p$/, ""));
      if (dith) o.push("dither_method=" + DITHER[plan.dither]);
      parts.push("aresample=" + o.join(":"));
    }
    return parts.join(",");
  }

  function codecArgs(plan) {
    const a = [];
    switch (plan.format) {
      case "wav": a.push("-c:a", plan.outBits === 16 ? "pcm_s16le" : plan.outBits === 24 ? "pcm_s24le" : plan.outBits === 32 ? "pcm_s32le" : "pcm_f32le", "-rf64", "auto"); break;
      case "aiff": a.push("-c:a", plan.outBits === 16 ? "pcm_s16be" : plan.outBits === 24 ? "pcm_s24be" : "pcm_s32be"); break;
      case "flac": a.push("-c:a", "flac", "-compression_level", String(+plan.quality.slice(1))); if (plan.outBits === 16) a.push("-sample_fmt", "s16"); else a.push("-sample_fmt", "s32", "-bits_per_raw_sample", "24"); break;
      case "alac": a.push("-c:a", "alac"); if (plan.outBits === 16) a.push("-sample_fmt", "s16p"); else a.push("-sample_fmt", "s32p", "-bits_per_raw_sample", "24"); break;
      case "mp3": {
        a.push("-c:a", "libmp3lame", "-compression_level", "0");
        if (plan.quality.startsWith("cbr")) a.push("-b:a", plan.quality.slice(3) + "k"); else a.push("-q:a", plan.quality.slice(1));
        a.push("-write_xing", "1"); break;
      }
      case "aac": a.push("-c:a", "aac", "-b:a", plan.quality.slice(1) + "k"); break;
      case "ogg": a.push("-c:a", "libvorbis", "-q:a", plan.quality.slice(1)); break;
      case "opus": a.push("-c:a", "libopus", "-b:a", plan.quality.slice(1) + "k", "-vbr", "on", "-application", "audio", "-compression_level", "10"); break;
    }
    return a;
  }

  function uniqueOut(dir, name, ext, input) {
    const norm = p => process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p);
    let n = 0;
    for (;;) {
      const f = path.join(dir, n ? `${name} (${n}).${ext}` : `${name}.${ext}`);
      if (!fs.existsSync(f) && norm(f) !== norm(input)) return f;
      n++; if (n > 9999) throw new Error("Za dużo plików o tej samej nazwie.");
    }
  }

  async function measure(job, info, plan, id, emit) {
    const args = ["-hide_banner", "-nostdin", "-i", job.input, "-map", "0:a:0", "-progress", "pipe:1", "-nostats"];
    const af = [];
    if (plan.chChange) af.push("aformat=channel_layouts=" + (plan.channels === 1 ? "mono" : "stereo"));
    af.push("ebur128=peak=true");
    args.push("-af", af.join(","), "-f", "null", "-");
    let buf = "";
    const r = await run(ffmpegPath, args, {
      onStdout: s => { buf += s; const m = [...buf.matchAll(/out_time_us=(\d+)/g)].pop(); if (m && info.duration > 0) emit({ id, phase: "measure", pct: Math.min(1, +m[1] / 1e6 / info.duration) }); if (buf.length > 5000) buf = buf.slice(-2000); },
      track: ch => { const s = running.get(id); if (s) s.child = ch; }
    });
    if (running.get(id) && running.get(id).cancelled) return { cancelled: true };
    const t = r.err.slice(r.err.lastIndexOf("Summary:"));
    const I = parseFloat((t.match(/I:\s+(-?[\d.]+) LUFS/) || [])[1]);
    const TP = parseFloat((t.match(/Peak:\s+(-?[\d.]+) dBFS/) || [])[1]);
    if (!isFinite(I)) return { I: -Infinity, TP: isFinite(TP) ? TP : -Infinity };
    return { I, TP: isFinite(TP) ? TP : null };
  }

  async function md5(file, extra) {
    const r = await run(ffmpegPath, ["-hide_banner", "-nostdin", "-i", file, "-map", "0:a:0", ...(extra || []), "-c:a", "pcm_s32le", "-f", "md5", "-"], { timeoutMs: 3600000 });
    const m = (r.out + r.err).match(/MD5=([0-9a-f]{32})/i);
    return m ? m[1] : null;
  }

  async function start(jobIn, emit) {
    emit = emit || (() => {});
    const id = String(jobIn && jobIn.id || "job");
    const state = { child: null, cancelled: false };
    running.set(id, state);
    const tmpFiles = [];
    const cleanup = () => { for (const f of tmpFiles) { try { fs.rmSync(f, { force: true }); } catch {} } running.delete(id); };
    try {
      const c = await capabilities();
      if (!c.ok) throw new Error(c.error || "Silnik ffmpeg jest niedostępny.");
      const job = {
        input: jobIn.input, outDir: jobIn.outDir || null, format: jobIn.format, quality: jobIn.quality, bits: jobIn.bits, rate: jobIn.rate, channels: jobIn.channels,
        dither: jobIn.dither, keepTags: jobIn.keepTags, keepCover: jobIn.keepCover, coverFile: coverFileOf(jobIn), outName: typeof jobIn.outName === "string" ? jobIn.outName.slice(0, 180) : null, norm: jobIn.norm, verify: !!jobIn.verify,
        tags: { title: clean(jobIn.tags && jobIn.tags.title), artist: clean(jobIn.tags && jobIn.tags.artist), album: clean(jobIn.tags && jobIn.tags.album) }
      };
      if (!FORMATS[job.format]) throw new Error("Nieznany format wyjściowy.");
      if (!c.formats[job.format]) throw new Error(`Ten silnik ffmpeg nie obsługuje formatu ${FORMATS[job.format].label}${c.errors[job.format] ? " (" + c.errors[job.format] + ")" : ""}.`);
      const info = await probe(job.input);
      if (!info.ok) throw new Error(info.error);
      const plan = makePlan(job, info, c);
      const warnings = [...plan.warnings], notes = [...plan.notes];
      const outDir = job.outDir ? path.resolve(job.outDir) : path.dirname(job.input);
      let st; try { st = fs.statSync(outDir); } catch { throw new Error("Folder docelowy nie istnieje."); }
      if (!st.isDirectory()) throw new Error("Folder docelowy nie jest folderem.");
      try { fs.accessSync(outDir, fs.constants.W_OK); } catch { throw new Error("Brak uprawnień do zapisu w folderze docelowym."); }

      // normalizacja glosnosci: pomiar + obliczenie wzmocnienia
      let gain = 0, loud = null;
      if (plan.norm) {
        emit({ id, phase: "measure", pct: 0 });
        const m = await measure(job, info, plan, id, emit);
        if (m.cancelled) return { ok: false, cancelled: true };
        loud = m;
        if (!isFinite(m.I)) warnings.push("Nie można znormalizować: plik jest cichy lub zbyt krótki do pomiaru głośności.");
        else {
          gain = plan.norm.target - m.I;
          if (plan.norm.clampTP && gain > 0 && m.TP !== null && m.TP + gain > plan.norm.tpLimit) {
            const lim = Math.max(0, plan.norm.tpLimit - m.TP);
            warnings.push(`Wzmocnienie ograniczone z +${gain.toFixed(1)} dB do +${lim.toFixed(1)} dB, by True Peak nie przekroczył ${plan.norm.tpLimit} dBTP. Cel LUFS nie został osiągnięty, do głośniejszego mastera potrzebny jest limiter.`);
            gain = lim;
          } else if (m.TP !== null && m.TP + gain > 0) warnings.push(`Po normalizacji True Peak wyniesie około ${(m.TP + gain).toFixed(1)} dBTP (możliwe przesterowanie).`);
          notes.push(`Normalizacja: ${m.I.toFixed(1)} LUFS → ${(m.I + gain).toFixed(1)} LUFS (${gain >= 0 ? "+" : ""}${gain.toFixed(2)} dB).`);
        }
      }
      // nazwa: nowa z Beat Renamera (outName) albo nazwa źródła
      const base = (job.outName || path.parse(job.input).name).replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/[. ]+$/, "") || "plik";
      const finalPath = uniqueOut(outDir, base, plan.ext, job.input);
      const tmp = path.join(outDir, `.${base}.jaybs-${id.replace(/[^\w-]/g, "")}.part`);
      tmpFiles.push(tmp);

      const af = filterChain(plan, gain);
      const buildArgs = withCover => {
        const a = ["-hide_banner", "-nostdin", "-y", "-i", job.input];
        if (withCover === "new") a.push("-i", job.coverFile);
        a.push("-map", "0:a:0");
        if (withCover === "src") a.push("-map", "0:v:0", "-c:v", "copy", "-disposition:v:0", "attached_pic");
        else if (withCover === "new") a.push("-map", "1:v:0", "-c:v", "copy", "-disposition:v:0", "attached_pic", "-metadata:s:v", "comment=Cover (front)");
        a.push("-map_metadata", plan.keepTags ? (info.tagsInStream ? "0:s:a:0" : "0") : "-1", "-map_chapters", "-1");
        if (af) a.push("-af", af);
        a.push(...codecArgs(plan));
        if (plan.format === "mp3") a.push("-id3v2_version", "3");
        if (plan.muxer === "ipod") a.push("-movflags", "+faststart");
        for (const k of ["title", "artist", "album"]) if (job.tags[k]) a.push("-metadata", `${k}=${job.tags[k]}`);
        a.push("-progress", "pipe:1", "-nostats", "-f", plan.muxer, tmp);
        return a;
      };
      const exec = async withCover => {
        let buf = "", last = 0;
        return run(ffmpegPath, buildArgs(withCover), {
          onStdout: s => {
            buf += s; const mm = [...buf.matchAll(/out_time_us=(\d+)/g)].pop(); const sp = [...buf.matchAll(/speed=\s*([\d.]+)x/g)].pop();
            if (buf.length > 6000) buf = buf.slice(-3000);
            const now = Date.now();
            if (mm && info.duration > 0 && now - last > 150) { last = now; emit({ id, phase: "convert", pct: Math.min(1, +mm[1] / 1e6 / info.duration), speed: sp ? +sp[1] : null }); }
          },
          track: ch => { state.child = ch; }
        });
      };
      emit({ id, phase: "convert", pct: 0 });
      let res = await exec(plan.cover);
      if (state.cancelled) return { ok: false, cancelled: true };
      if (res.code !== 0 && plan.cover) {
        try { fs.rmSync(tmp, { force: true }); } catch {}
        res = await exec(false);
        if (state.cancelled) return { ok: false, cancelled: true };
        if (res.code === 0) warnings.push(plan.cover === "new" ? "Nie udało się dodać nowej okładki, plik zapisano bez niej." : "Nie udało się przenieść okładki, plik zapisano bez niej.");
      }
      if (res.code !== 0) {
        const tail = res.err.split(/\r?\n/).filter(l => l.trim() && !/^\s*(Stream|Metadata|Duration|Input|Output|frame=|size=)/.test(l)).slice(-3).join(" ");
        throw new Error("Konwersja nie powiodła się: " + clean(tail || "nieznany błąd ffmpeg", 300));
      }
      if (!fs.existsSync(tmp) || fs.statSync(tmp).size < 64) throw new Error("Powstał pusty plik wyjściowy.");

      // kontrola czasu trwania
      const po = await probe(tmp);
      if (!po.ok) throw new Error("Wynikowy plik nie daje się odczytać.");
      const tol = Math.max(0.15, info.duration * 0.005);
      if (info.duration > 0 && Math.abs(po.duration - info.duration) > tol) warnings.push(`Czas trwania różni się od źródła (${info.duration.toFixed(2)} s → ${po.duration.toFixed(2)} s).`);

      // weryfikacja bezstratnosci (suma MD5 zdekodowanego PCM)
      let verified = null;
      if (job.verify && plan.lossless) {
        emit({ id, phase: "verify", pct: 1 });
        const [a, b] = await Promise.all([md5(job.input), md5(tmp)]);
        if (state.cancelled) return { ok: false, cancelled: true };
        verified = !!(a && b && a === b);
        if (!verified) warnings.push("Weryfikacja bezstratności NIE powiodła się: dane audio różnią się od źródła.");
      }
      fs.renameSync(tmp, finalPath);
      tmpFiles.length = 0;
      const outSize = fs.statSync(finalPath).size;
      emit({ id, phase: "done", pct: 1 });
      return { ok: true, out: finalPath, size: outSize, seconds: po.duration, plan: publicPlan(plan), gain, loud, warnings, notes, verified, outInfo: { codec: po.codec, sampleRate: po.sampleRate, channels: po.channels, kbps: po.kbps } };
    } catch (e) {
      if (state.cancelled) return { ok: false, cancelled: true };
      return { ok: false, error: String(e && e.message || e) };
    } finally { cleanup(); }
  }

  function publicPlan(p) {
    return { format: p.format, ext: p.ext, quality: p.quality, rate: p.rate, channels: p.channels, outBits: p.outBits, dither: p.dither, resampler: p.resampler, lossless: p.lossless, cover: p.cover, notes: p.notes, warnings: p.warnings };
  }

  async function plan(jobIn, info) {
    const c = await capabilities();
    const job = { format: jobIn.format, quality: jobIn.quality, bits: jobIn.bits, rate: jobIn.rate, channels: jobIn.channels, dither: jobIn.dither, keepTags: jobIn.keepTags, keepCover: jobIn.keepCover, coverFile: coverFileOf(jobIn), norm: jobIn.norm };
    if (!FORMATS[job.format]) return { ok: false, error: "Nieznany format." };
    return { ok: true, plan: publicPlan(makePlan(job, info, c)) };
  }

  function cancel(id) {
    const s = running.get(String(id));
    if (!s) return false;
    s.cancelled = true;
    try { if (s.child) s.child.kill("SIGKILL"); } catch {}
    return true;
  }

  return { capabilities, probe, plan, start, cancel, FORMATS, QUALITY, RATES, AUDIO_EXT, _makePlan: makePlan, _filterChain: filterChain, _codecArgs: codecArgs };
}

module.exports = { createEngine, FORMATS, QUALITY, RATES, AUDIO_EXT, DITHER };
