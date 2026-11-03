"use strict";
// Eksport wideo z Visualizera: klatki RGBA przychodza z okna (po jednej), ffmpeg koduje H.264 + AAC do MP4.
// Wszystkie argumenty ffmpeg powstaja z zweryfikowanych liczb i list dozwolonych wartosci (spawn bez powloki).
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const FPS_OK = [24, 25, 30, 48, 50, 60];
const QUALITY = { std: { crf: 20, preset: "medium", bpp: 0.07 }, high: { crf: 17, preset: "slow", bpp: 0.12 }, max: { crf: 14, preset: "slower", bpp: 0.2 } };
const ABR_OK = [128, 192, 256, 320];
const MAX_PIXELS = 3840 * 2160;
const MAX_AUDIO_BYTES = 2 * 1024 * 1024 * 1024;

function run(cmd, args, timeoutMs) {
  return new Promise(resolve => {
    let out = "", err = "", done = false;
    let ch;
    try { ch = spawn(cmd, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { return resolve({ code: -1, out, err: String(e.message), spawnError: true }); }
    const to = setTimeout(() => { try { ch.kill("SIGKILL"); } catch {} }, timeoutMs || 20000);
    ch.stdout.on("data", d => { out += d; if (out.length > 200000) out = out.slice(-100000); });
    ch.stderr.on("data", d => { err += d; if (err.length > 200000) err = err.slice(-100000); });
    ch.on("error", e => { if (done) return; done = true; clearTimeout(to); resolve({ code: -1, out, err: err + String(e.message), spawnError: true }); });
    ch.on("close", code => { if (done) return; done = true; clearTimeout(to); resolve({ code, out, err }); });
  });
}

function createVideoExporter({ ffmpegPath }) {
  let caps = null;
  const sessions = new Map();
  let seq = 0;

  // Koder wideo: libx264 (najlepsza jakosc), w razie braku libopenh264 albo h264_mf (Windows Media Foundation).
  async function capabilities(force) {
    if (caps && !force) return caps;
    const c = { ok: false, encoder: null, aac: false, error: "" };
    const v = await run(ffmpegPath, ["-hide_banner", "-version"], 15000);
    if (v.spawnError || v.code !== 0) { c.error = "Nie udało się uruchomić ffmpeg."; caps = c; return c; }
    const probe = async enc => {
      const r = await run(ffmpegPath, ["-hide_banner", "-nostdin", "-f", "lavfi", "-i", "color=c=black:s=128x128:r=10:d=0.5", "-c:v", enc, "-pix_fmt", "yuv420p", "-f", "null", "-"], 30000);
      return r.code === 0;
    };
    for (const enc of ["libx264", "libopenh264", "h264_mf"]) { if (await probe(enc)) { c.encoder = enc; break; } }
    const a = await run(ffmpegPath, ["-hide_banner", "-nostdin", "-f", "lavfi", "-i", "sine=frequency=440:duration=0.3", "-c:a", "aac", "-f", "null", "-"], 30000);
    c.aac = a.code === 0;
    c.ok = !!c.encoder && c.aac;
    if (!c.encoder) c.error = "Ten ffmpeg nie ma kodera H.264.";
    else if (!c.aac) c.error = "Ten ffmpeg nie ma kodera AAC.";
    caps = c; return c;
  }

  function validate(o) {
    const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
    if (!o || typeof o !== "object") throw new Error("Niepoprawne parametry eksportu.");
    if (!int(o.w, 128, 3840) || !int(o.h, 128, 3840) || o.w % 2 || o.h % 2) throw new Error("Rozdzielczość musi być parzysta, od 128 do 3840 px.");
    if (o.w * o.h > MAX_PIXELS) throw new Error("Maksymalna liczba pikseli to 3840×2160.");
    if (!FPS_OK.includes(o.fps)) throw new Error("Niedozwolona liczba klatek na sekundę.");
    if (!QUALITY[o.q]) throw new Error("Niepoprawna jakość.");
    if (!ABR_OK.includes(o.abr)) throw new Error("Niepoprawny bitrate dźwięku.");
    if (!int(o.frames, 1, 60 * 60 * 120)) throw new Error("Niepoprawna liczba klatek.");
    if (!(typeof o.start === "number" && isFinite(o.start) && o.start >= 0 && o.start < 86400)) throw new Error("Niepoprawny początek klipu.");
    if (typeof o.out !== "string" || !path.isAbsolute(o.out) || !/\.mp4$/i.test(o.out)) throw new Error("Niepoprawna ścieżka pliku wyjściowego.");
    const dir = path.dirname(o.out);
    let st; try { st = fs.statSync(dir); } catch { throw new Error("Folder docelowy nie istnieje."); }
    if (!st.isDirectory()) throw new Error("Folder docelowy nie jest folderem.");
    try { fs.accessSync(dir, fs.constants.W_OK); } catch { throw new Error("Brak uprawnień do zapisu w folderze docelowym."); }
  }

  async function begin(o) {
    const c = await capabilities();
    if (!c.ok) throw new Error(c.error || "Eksport wideo jest niedostępny.");
    validate(o);
    const id = "v" + (++seq);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-vid-"));
    const s = { id, o: { w: o.w, h: o.h, fps: o.fps, q: o.q, abr: o.abr, frames: o.frames, start: o.start, out: o.out },
      dir, audio: path.join(dir, "audio.bin"), audioBytes: 0, child: null, tmp: path.join(path.dirname(o.out), "." + path.basename(o.out) + ".jaybs-" + id + ".part"),
      written: 0, err: "", fail: null, closed: false, closeCode: null, cancelled: false, frameBytes: o.w * o.h * 4, waiters: [] };
    fs.writeFileSync(s.audio, Buffer.alloc(0));
    sessions.set(id, s);
    return { id };
  }

  function get(id) { const s = sessions.get(String(id)); if (!s) throw new Error("Nie ma takiej sesji eksportu."); return s; }

  function audio(id, chunk) {
    const s = get(id);
    if (s.child) throw new Error("Dźwięk trzeba wysłać przed startem.");
    const b = Buffer.from(chunk);
    if (s.audioBytes + b.length > MAX_AUDIO_BYTES) throw new Error("Plik audio jest za duży.");
    fs.appendFileSync(s.audio, b);
    s.audioBytes += b.length;
    return s.audioBytes;
  }

  function buildArgs(s, enc) {
    const o = s.o, q = QUALITY[o.q];
    const a = ["-hide_banner", "-y", "-loglevel", "error",
      "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${o.w}x${o.h}`, "-framerate", String(o.fps), "-i", "pipe:0",
      "-ss", o.start.toFixed(6), "-t", (o.frames / o.fps).toFixed(6), "-i", s.audio,
      "-map", "0:v:0", "-map", "1:a:0",
      "-vf", "scale=flags=bicubic+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=yuv420p"];
    if (enc === "libx264") a.push("-c:v", "libx264", "-preset", q.preset, "-crf", String(q.crf), "-profile:v", "high");
    else { const kbps = Math.max(2000, Math.round(o.w * o.h * o.fps * q.bpp * 1.4 / 1000)); a.push("-c:v", enc, "-b:v", kbps + "k"); }
    a.push("-g", String(o.fps * 2), "-bf", "2",
      "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
      "-c:a", "aac", "-b:a", o.abr + "k", "-ar", "48000", "-ac", "2",
      "-frames:v", String(o.frames), "-t", (o.frames / o.fps).toFixed(6),
      "-movflags", "+faststart", "-f", "mp4", s.tmp);
    return a;
  }

  async function start(id) {
    const s = get(id);
    if (s.child) throw new Error("Eksport już wystartował.");
    if (s.audioBytes < 16) throw new Error("Brak danych audio.");
    const c = await capabilities();
    const child = spawn(ffmpegPath, buildArgs(s, c.encoder), { windowsHide: true, stdio: ["pipe", "ignore", "pipe"] });
    s.child = child;
    child.stderr.on("data", d => { s.err = (s.err + d).slice(-4000); });
    child.stdin.on("error", e => { if (!s.fail) s.fail = "ffmpeg przerwał odbiór klatek (" + e.code + ")."; });
    child.on("error", e => { s.fail = "Nie udało się uruchomić ffmpeg: " + e.message; s.closed = true; s.closeCode = -1; flush(s); });
    child.on("close", code => { s.closed = true; s.closeCode = code; flush(s); });
    return true;
  }
  function flush(s) { const w = s.waiters.splice(0); w.forEach(f => f()); }

  function lastErr(s) { return (s.err || "").split("\n").filter(Boolean).slice(-2).join(" ").slice(0, 300); }

  async function frame(id, buf) {
    const s = get(id);
    if (!s.child || s.closed) throw new Error(s.fail || ("ffmpeg zakończył pracę: " + lastErr(s)));
    if (s.fail) throw new Error(s.fail + " " + lastErr(s));
    const b = Buffer.from(buf);
    if (b.length !== s.frameBytes) throw new Error(`Zły rozmiar klatki (${b.length} zamiast ${s.frameBytes}).`);
    if (s.written >= s.o.frames) throw new Error("Za dużo klatek.");
    await new Promise((res, rej) => {
      let settled = false;
      const w = () => done(new Error("ffmpeg zakończył pracę"));
      const done = e => { if (settled) return; settled = true; const i = s.waiters.indexOf(w); if (i >= 0) s.waiters.splice(i, 1); e ? rej(new Error((s.fail || e.message) + " " + lastErr(s))) : res(); };
      s.waiters.push(w);
      try { s.child.stdin.write(b, done); } catch (e) { done(e); }
    });
    s.written++;
    return s.written;
  }

  async function cleanup(s) {
    if (s.child && !s.closed) {
      try { s.child.stdin.destroy(); } catch {}
      try { s.child.kill("SIGKILL"); } catch {}
      if (!s.closed) await Promise.race([new Promise(res => s.waiters.push(res)), new Promise(res => setTimeout(res, 3000))]);
    }
    try { fs.rmSync(s.dir, { recursive: true, force: true }); } catch {}
    try { fs.rmSync(s.tmp, { force: true }); } catch {}
    sessions.delete(s.id);
  }

  async function finish(id) {
    const s = get(id);
    try {
      if (!s.child) throw new Error("Eksport nie wystartował.");
      if (s.written !== s.o.frames) throw new Error(`Wysłano ${s.written} z ${s.o.frames} klatek.`);
      try { s.child.stdin.end(); } catch {}
      if (!s.closed) await new Promise(res => { s.waiters.push(res); });
      if (s.cancelled) return { ok: false, cancelled: true };
      if (s.closeCode !== 0) throw new Error("ffmpeg zgłosił błąd: " + (lastErr(s) || ("kod " + s.closeCode)));
      let st; try { st = fs.statSync(s.tmp); } catch { throw new Error("Nie powstał plik wyjściowy."); }
      if (st.size < 1000) throw new Error("Plik wyjściowy jest pusty.");
      fs.renameSync(s.tmp, s.o.out);
      return { ok: true, out: s.o.out, size: st.size };
    } finally { await cleanup(s); }
  }

  async function cancel(id) {
    const s = sessions.get(String(id));
    if (!s) return false;
    s.cancelled = true;
    await cleanup(s);
    return true;
  }

  return { capabilities, begin, audio, start, frame, finish, cancel, QUALITY, FPS_OK, ABR_OK, _args: buildArgs };
}

module.exports = { createVideoExporter, QUALITY };
