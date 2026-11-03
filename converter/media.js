"use strict";
// Pliki multimedialne dla Video Editora: sprawdzanie, odczyt parametrow (ffmpeg -i), dzwiek do waveformu i wykrywania beatow,
// oraz tymczasowa kopia "compat" (VP9/Opus) dla plikow, ktorych Chromium nie odtwarza (np. ProRes, DNxHD, MPEG-2, WMV).
// Argumenty ffmpeg powstaja wylacznie z zweryfikowanych sciezek i liczb, spawn bez powloki.
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const EXT_VIDEO = ["mp4", "m4v", "mov", "mkv", "webm", "avi", "wmv", "flv", "mpg", "mpeg", "mts", "m2ts", "ts", "3gp", "ogv", "mxf", "f4v", "vob", "qt"];
const EXT_AUDIO = ["wav", "mp3", "flac", "aiff", "aif", "m4a", "aac", "ogg", "opus", "wma", "ac3", "mka", "oga"];
const PEAK_HZ = 11025;
const MAX_PEAK_BYTES = 400 * 1024 * 1024;
const MAX_COMPAT_JOBS = 8;

function kindOf(p) {
  const e = path.extname(p).slice(1).toLowerCase();
  if (EXT_VIDEO.includes(e)) return "video";
  if (EXT_AUDIO.includes(e)) return "audio";
  return null;
}

function createMedia({ ffmpegPath }) {
  const registered = new Map(); // sciezka -> rodzaj (tylko takie pliki moga trafic do ffmpeg)
  const jobs = new Map();
  let seq = 0;
  let encCache = null;

  function run(args, timeoutMs, keepStdout, maxOut) {
    return new Promise(resolve => {
      const chunks = []; let n = 0, err = "", done = false, over = false, ch;
      try { ch = spawn(ffmpegPath, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return resolve({ code: -1, err: String(e.message), spawnError: true }); }
      const to = setTimeout(() => { try { ch.kill("SIGKILL"); } catch {} }, timeoutMs || 20000);
      ch.stdout.on("data", d => { if (!keepStdout) return; n += d.length; if (maxOut && n > maxOut) { over = true; try { ch.kill("SIGKILL"); } catch {} return; } chunks.push(d); });
      ch.stderr.on("data", d => { err += d; if (err.length > 100000) err = err.slice(-50000); });
      ch.on("error", e => { if (done) return; done = true; clearTimeout(to); resolve({ code: -1, err: err + String(e.message), spawnError: true }); });
      ch.on("close", code => { if (done) return; done = true; clearTimeout(to); resolve({ code, err, out: keepStdout ? Buffer.concat(chunks) : null, over }); });
    });
  }

  function check(p) {
    if (typeof p !== "string" || !p || p.length > 1000 || p.includes("\0")) throw new Error("Niepoprawna ścieżka pliku.");
    if (!path.isAbsolute(p)) throw new Error("Ścieżka pliku musi być bezwzględna.");
    const k = kindOf(p);
    if (!k) throw new Error("To nie jest obsługiwany plik wideo ani audio: " + path.basename(p));
    let st; try { st = fs.statSync(p); } catch { throw new Error("Nie znaleziono pliku: " + path.basename(p)); }
    if (!st.isFile()) throw new Error("To nie jest plik: " + path.basename(p));
    if (st.size < 16) throw new Error("Plik jest pusty: " + path.basename(p));
    return { kind: k, size: st.size };
  }

  function register(paths) {
    if (!Array.isArray(paths) || paths.length > 500) throw new Error("Niepoprawna lista plików.");
    return paths.map(p => {
      try { const c = check(p); registered.set(p, c.kind); return { path: p, ok: true, kind: c.kind, size: c.size }; }
      catch (e) { return { path: String(p).slice(0, 200), ok: false, err: e.message }; }
    });
  }
  const isRegistered = p => registered.has(p);
  function need(p) { if (!registered.has(p)) throw new Error("Plik nie został wczytany do edytora."); check(p); return registered.get(p); }

  function parseProbe(txt) {
    const r = { dur: 0, hasV: false, hasA: false, w: 0, h: 0, fps: 0, vcodec: "", acodec: "", ahz: 0 };
    const d = txt.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
    if (d) r.dur = (+d[1]) * 3600 + (+d[2]) * 60 + (+d[3]);
    for (const line of txt.split("\n")) {
      if (!/^\s*Stream #/.test(line)) continue;
      const v = line.match(/Video:\s*([^\s,(]+)/);
      if (v && !r.hasV && !/attached pic/.test(line)) {
        const wh = line.match(/,\s*(\d{2,5})x(\d{2,5})(?:[\s,\[]|$)/);
        if (wh) { r.hasV = true; r.vcodec = v[1]; r.w = +wh[1]; r.h = +wh[2]; const f = line.match(/(\d+(?:\.\d+)?)\s*fps/); r.fps = f ? +f[1] : 0; const tb = line.match(/(\d+(?:\.\d+)?)\s*tbr/); if (!r.fps && tb) r.fps = +tb[1]; }
        continue;
      }
      const a = line.match(/Audio:\s*([^\s,(]+)/);
      if (a && !r.hasA) { r.hasA = true; r.acodec = a[1]; const hz = line.match(/(\d+)\s*Hz/); r.ahz = hz ? +hz[1] : 0; }
    }
    return r;
  }

  async function probe(p) {
    const c = check(p);
    const r = await run(["-hide_banner", "-nostdin", "-i", p], 30000);
    if (r.spawnError) throw new Error("Nie udało się uruchomić ffmpeg.");
    const info = parseProbe(r.err);
    if (!info.dur && !info.hasV && !info.hasA) throw new Error("Nie udało się odczytać pliku: " + path.basename(p));
    info.kind = c.kind; info.size = c.size;
    if (c.kind === "video" && !info.hasV && info.hasA) info.kind = "audio";
    return info;
  }

  // Dzwiek mono 11025 Hz s16le: waveform i wykrywanie beatow dla dowolnego formatu.
  async function peaks(p) {
    need(p);
    const r = await run(["-hide_banner", "-nostdin", "-v", "error", "-i", p, "-vn", "-map", "0:a:0?", "-ac", "1", "-ar", String(PEAK_HZ), "-f", "s16le", "-"], 15 * 60 * 1000, true, MAX_PEAK_BYTES);
    if (r.spawnError) throw new Error("Nie udało się uruchomić ffmpeg.");
    if (r.over) throw new Error("Ścieżka dźwiękowa jest zbyt długa, aby ją przeanalizować.");
    return { hz: PEAK_HZ, data: r.out || Buffer.alloc(0) };
  }

  async function vpEncoder() {
    if (encCache) return encCache;
    for (const e of ["libvpx-vp9", "libvpx"]) {
      const r = await run(["-hide_banner", "-nostdin", "-f", "lavfi", "-i", "color=c=black:s=64x64:r=10:d=0.3", "-c:v", e, "-f", "null", "-"], 30000);
      if (r.code === 0) return (encCache = e);
    }
    return (encCache = "");
  }

  async function compatStart(p) {
    const kind = need(p);
    const info = await probe(p);
    if (jobs.size >= MAX_COMPAT_JOBS) throw new Error("Za dużo jednoczesnych konwersji.");
    const hasV = kind === "video" && info.hasV;
    let enc = "";
    if (hasV) { enc = await vpEncoder(); if (!enc) throw new Error("Ten ffmpeg nie ma kodera VP8/VP9, więc tego formatu nie da się podejrzeć."); }
    if (!hasV && !info.hasA) throw new Error("Plik nie zawiera obrazu ani dźwięku.");
    const id = "m" + (++seq);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-media-"));
    const out = path.join(dir, hasV ? "compat.webm" : "compat.ogg");
    const a = ["-hide_banner", "-nostdin", "-y", "-v", "error", "-progress", "pipe:1", "-i", p];
    if (hasV) {
      a.push("-map", "0:v:0", "-map", "0:a:0?", "-vf", "scale='min(1920,iw)':-2:flags=bicubic,format=yuv420p");
      if (enc === "libvpx-vp9") a.push("-c:v", enc, "-crf", "24", "-b:v", "0", "-deadline", "realtime", "-cpu-used", "8", "-row-mt", "1");
      else a.push("-c:v", enc, "-crf", "10", "-b:v", "6M", "-deadline", "realtime", "-cpu-used", "8");
      a.push("-g", "12", "-c:a", "libopus", "-b:a", "160k", "-f", "webm", out);
    } else a.push("-map", "0:a:0", "-vn", "-c:a", "libvorbis", "-q:a", "6", "-f", "ogg", out);
    const j = { id, dir, out, dur: info.dur || 0, prog: 0, done: false, err: "", child: null, log: "" };
    try { j.child = spawn(ffmpegPath, a, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} throw new Error("Nie udało się uruchomić ffmpeg."); }
    let buf = "";
    j.child.stdout.on("data", d => {
      buf += d; const lines = buf.split("\n"); buf = lines.pop();
      for (const l of lines) { const m = l.match(/^out_time_(?:us|ms)=(\d+)/); if (m && j.dur > 0) j.prog = Math.min(.99, (+m[1] / 1e6) / j.dur); }
    });
    j.child.stderr.on("data", d => { j.log = (j.log + d).slice(-1500); });
    j.child.on("error", e => { j.err = "Nie udało się uruchomić ffmpeg: " + e.message; j.done = true; });
    j.child.on("close", code => {
      if (j.cancelled) { j.done = true; return; }
      if (code !== 0) j.err = "Konwersja nie powiodła się: " + (j.log.split("\n").filter(Boolean).slice(-2).join(" ").slice(0, 250) || "kod " + code);
      else { try { j.size = fs.statSync(out).size; if (j.size < 500) j.err = "Konwersja dała pusty plik."; } catch { j.err = "Brak pliku wynikowego."; } }
      if (!j.err) j.prog = 1;
      j.done = true;
    });
    jobs.set(id, j);
    return { id, ext: hasV ? "webm" : "ogg" };
  }
  function job(id) { const j = jobs.get(String(id)); if (!j) throw new Error("Nie ma takiej konwersji."); return j; }
  function compatStatus(id) { const j = job(id); return { done: j.done, prog: j.prog, err: j.err, size: j.size || 0 }; }
  function compatRead(id, off, len) {
    const j = job(id);
    if (!j.done || j.err) throw new Error("Konwersja nie jest gotowa.");
    if (!Number.isInteger(off) || !Number.isInteger(len) || off < 0 || len < 1 || len > 8 * 1024 * 1024) throw new Error("Niepoprawny zakres odczytu.");
    const fd = fs.openSync(j.out, "r");
    try { const b = Buffer.alloc(Math.min(len, Math.max(0, j.size - off))); const n = b.length ? fs.readSync(fd, b, 0, b.length, off) : 0; return b.subarray(0, n); }
    finally { fs.closeSync(fd); }
  }
  function compatFree(id) {
    const j = jobs.get(String(id)); if (!j) return false;
    j.cancelled = true; try { if (!j.done && j.child) j.child.kill("SIGKILL"); } catch {}
    setTimeout(() => { try { fs.rmSync(j.dir, { recursive: true, force: true }); } catch {} }, j.done ? 0 : 1500);
    jobs.delete(j.id); return true;
  }
  function dispose() { for (const id of [...jobs.keys()]) compatFree(id); }

  return { register, isRegistered, probe, peaks, compatStart, compatStatus, compatRead, compatFree, dispose, parseProbe, kindOf, EXT_VIDEO, EXT_AUDIO, PEAK_HZ };
}

module.exports = { createMedia, kindOf, EXT_VIDEO, EXT_AUDIO };
