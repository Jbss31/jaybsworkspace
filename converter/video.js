"use strict";
// Eksport wideo z Visualizera: klatki RGBA przychodza z okna (po jednej), ffmpeg koduje H.264 + AAC do MP4.
// Wszystkie argumenty ffmpeg powstaja z zweryfikowanych liczb i list dozwolonych wartosci (spawn bez powloki).
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const FPS_OK = [24, 25, 30, 48, 50, 60];
const QUALITY = { std: { crf: 20, preset: "medium", bpp: 0.07 }, high: { crf: 17, preset: "slow", bpp: 0.12 }, max: { crf: 14, preset: "slower", bpp: 0.2 } };
// H.265 (x265) na procesorze: CRF o ok. 5 wyżej daje podobną jakość jak x264 przy wyraźnie mniejszym pliku; preset o stopień szybszy (x265 jest wolny)
const QUALITY_HEVC = { std: { crf: 25, preset: "fast" }, high: { crf: 22, preset: "medium" }, max: { crf: 19, preset: "slow" } };
const ABR_OK = [128, 192, 256, 320];
const MAX_PIXELS = 3840 * 2160;
const VENC = ["h264", "hevc"];
const LUFS_OK = [-14, -16];
// przestrzeń barw podana przez koder w oknie programu (WebCodecs decoderConfig.colorSpace) -> znaczniki w strumieniu (h264/hevc_metadata),
// żeby odtwarzacze odczytały kolory tak, jak je zakodowano (bez znaczników zgadują - np. BT.601 zamiast BT.709 i kolory się przesuwają)
const VC_PRIM = { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 };
const VC_TRC = { bt709: 1, smpte170m: 6, "iec61966-2-1": 13, linear: 8, pq: 16, hlg: 18 };
const VC_MAT = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, "bt2020-ncl": 9 };
function vcolorArgs(c) {
  if (!c || typeof c !== "object") throw new Error("Niepoprawna przestrzeń barw.");
  const out = [];
  for (const [k, map, name] of [["primaries", VC_PRIM, "colour_primaries"], ["transfer", VC_TRC, "transfer_characteristics"], ["matrix", VC_MAT, "matrix_coefficients"]]) {
    if (c[k] == null) continue;
    if (!(c[k] in map)) throw new Error("Niepoprawna przestrzeń barw.");
    out.push(name + "=" + map[c[k]]);
  }
  if (c.fullRange != null) { if (typeof c.fullRange !== "boolean") throw new Error("Niepoprawna przestrzeń barw."); out.push("video_full_range_flag=" + (c.fullRange ? 1 : 0)); }
  return out;
}
const VENC_MAX = 64 * 1048576; // jedna porcja zakodowanych klatek (z nagłówkiem: 4 bajty = liczba klatek)
const MAX_AUDIO_BYTES = 2 * 1024 * 1024 * 1024;
// GIF (Video Editor): klatki zapisywane bezstratnie (FFV1) do pliku tymczasowego, potem paleta 256 kolorow z calego fragmentu
// (palettegen) i zapis GIF z ditheringiem (paletteuse) - bez trzymania wszystkich klatek w pamieci.
const GIF_FPS_OK = [10, 12, 15, 20, 25];
const GIF_MAX_W = 1920;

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

function createVideoExporter({ ffmpegPath, isMedia }) {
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
    c.hevc = await probe("libx265"); // H.265 na procesorze (opcjonalnie)
    const a = await run(ffmpegPath, ["-hide_banner", "-nostdin", "-f", "lavfi", "-i", "sine=frequency=440:duration=0.3", "-c:a", "aac", "-f", "null", "-"], 30000);
    c.aac = a.code === 0;
    c.ok = !!c.encoder && c.aac;
    if (!c.encoder) c.error = "Ten ffmpeg nie ma kodera H.264.";
    else if (!c.aac) c.error = "Ten ffmpeg nie ma kodera AAC.";
    caps = c; return c;
  }

  function validateGif(o) {
    const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
    if (!int(o.w, 32, GIF_MAX_W) || !int(o.h, 32, GIF_MAX_W)) throw new Error("Rozmiar GIF musi mieć od 32 do 1920 px.");
    if (!GIF_FPS_OK.includes(o.fps)) throw new Error("Niedozwolona liczba klatek na sekundę dla GIF.");
    if (!int(o.frames, 1, 25 * 60 * 10)) throw new Error("Niepoprawna liczba klatek.");
    if (o.mix != null) throw new Error("GIF nie ma dźwięku.");
    if (typeof o.out !== "string" || !path.isAbsolute(o.out) || !/\.gif$/i.test(o.out)) throw new Error("Niepoprawna ścieżka pliku wyjściowego.");
    const dir = path.dirname(o.out);
    let st; try { st = fs.statSync(dir); } catch { throw new Error("Folder docelowy nie istnieje."); }
    if (!st.isDirectory()) throw new Error("Folder docelowy nie jest folderem.");
    try { fs.accessSync(dir, fs.constants.W_OK); } catch { throw new Error("Brak uprawnień do zapisu w folderze docelowym."); }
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
    if (o.mix != null) validateMix(o);
    // venc: obraz zakodowany już w oknie programu (WebCodecs, karta graficzna) - strumień H.264 / H.265 (Annex B); ffmpeg tylko łączy go z dźwiękiem
    if (o.venc !== undefined && !VENC.includes(o.venc)) throw new Error("Niepoprawny koder obrazu.");
    if (o.vcolor !== undefined && o.vcolor !== null) vcolorArgs(o.vcolor); // rzuca błąd przy złych danych
    // vcodec: kodek pliku przy kodowaniu na procesorze ("h264" domyślnie, "hevc" = H.265 / x265); przy venc kodek wynika z venc
    if (o.vcodec !== undefined && !["h264", "hevc"].includes(o.vcodec)) throw new Error("Niepoprawny kodek wideo.");
    // lufs: wyrównanie głośności do -14 / -16 LUFS (szczyty -1 dBTP), dwa przebiegi loudnorm; brak = bez zmian
    if (o.lufs !== undefined && o.lufs !== null && !LUFS_OK.includes(o.lufs)) throw new Error("Niepoprawna głośność docelowa.");
    if (typeof o.out !== "string" || !path.isAbsolute(o.out) || !/\.mp4$/i.test(o.out)) throw new Error("Niepoprawna ścieżka pliku wyjściowego.");
    const dir = path.dirname(o.out);
    let st; try { st = fs.statSync(dir); } catch { throw new Error("Folder docelowy nie istnieje."); }
    if (!st.isDirectory()) throw new Error("Folder docelowy nie jest folderem.");
    try { fs.accessSync(dir, fs.constants.W_OK); } catch { throw new Error("Brak uprawnień do zapisu w folderze docelowym."); }
  }

  // Miks dzwieku z wielu plikow (Video Editor): lista klipow audio zweryfikowana liczba po liczbie.
  function validateMix(o) {
    const m = o.mix, num = (x, lo, hi) => typeof x === "number" && isFinite(x) && x >= lo && x <= hi;
    if (!m || typeof m !== "object" || !Array.isArray(m.items) || m.items.length > 400) throw new Error("Niepoprawny miks dźwięku.");
    if (!isMedia) throw new Error("Miks dźwięku jest niedostępny.");
    m.items.forEach(it => {
      if (!it || typeof it !== "object") throw new Error("Niepoprawny klip dźwiękowy.");
      if (typeof it.path !== "string" || !path.isAbsolute(it.path) || !isMedia(it.path)) throw new Error("Plik dźwiękowy nie został wczytany do edytora.");
      if (!num(it.in, 0, 360000) || !num(it.d, 0.01, 86400) || !num(it.at, 0, 86400) || !num(it.speed, 0.25, 4) || !num(it.vol, 0, 4) || !num(it.fi, 0, 86400) || !num(it.fo, 0, 86400)) throw new Error("Niepoprawne parametry klipu dźwiękowego.");
      if (typeof it.rev !== "boolean") throw new Error("Niepoprawne parametry klipu dźwiękowego.");
      // obwiednia głośności (klatki kluczowe głośności): [[czas od początku klipu w pliku wynikowym, wzmocnienie 0-4], ...], czasy rosnąco
      if (it.env !== undefined) {
        const e = it.env;
        if (!Array.isArray(e) || e.length < 2 || e.length > 4000) throw new Error("Niepoprawna automatyka głośności.");
        let last = -1;
        for (const q of e) { if (!Array.isArray(q) || q.length !== 2 || !num(q[0], 0, it.d + 0.05) || !num(q[1], 0, 4) || q[0] < last) throw new Error("Niepoprawna automatyka głośności."); last = q[0]; }
      }
    });
  }

  async function begin(o) {
    if (o && o.fmt === "gif") return beginGif(o);
    const c = await capabilities();
    if (!c.ok) throw new Error(c.error || "Eksport wideo jest niedostępny.");
    validate(o);
    const id = "v" + (++seq);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-vid-"));
    if (!o.venc && o.vcodec === "hevc" && !c.hevc) throw new Error("Ten ffmpeg nie ma kodera H.265 (libx265) — wybierz H.264 albo kartę graficzną.");
    const s = { id, lufs: o.lufs != null ? o.lufs : null, ln: null, venc: o.venc || null, vcolor: o.vcolor || null, vcodec: o.venc ? o.venc : (o.vcodec || "h264"), o: { w: o.w, h: o.h, fps: o.fps, q: o.q, abr: o.abr, frames: o.frames, start: o.start, out: o.out },
      dir, audio: path.join(dir, "audio.bin"), audioBytes: 0, child: null, tmp: path.join(path.dirname(o.out), "." + path.basename(o.out) + ".jaybs-" + id + ".part"),
      written: 0, err: "", fail: null, closed: false, closeCode: null, cancelled: false, frameBytes: o.w * o.h * 4, waiters: [] };
    if (o.mix) s.mix = { items: o.mix.items.map(it => ({ path: it.path, in: it.in, d: it.d, at: it.at, speed: it.speed, vol: it.vol, fi: it.fi, fo: it.fo, rev: it.rev, env: it.env ? it.env.map(q => [q[0], q[1]]) : null })) };
    else fs.writeFileSync(s.audio, Buffer.alloc(0));
    sessions.set(id, s);
    return { id };
  }

  async function beginGif(o) {
    const v = await run(ffmpegPath, ["-hide_banner", "-version"], 15000);
    if (v.spawnError || v.code !== 0) throw new Error("Nie udało się uruchomić ffmpeg.");
    validateGif(o);
    const id = "g" + (++seq);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-gif-"));
    const s = { id, gif: true, o: { w: o.w, h: o.h, fps: o.fps, frames: o.frames, out: o.out },
      dir, mid: path.join(dir, "frames.mkv"), pal: path.join(dir, "palette.png"), child: null,
      tmp: path.join(path.dirname(o.out), "." + path.basename(o.out) + ".jaybs-" + id + ".part"),
      written: 0, err: "", fail: null, closed: false, closeCode: null, cancelled: false, frameBytes: o.w * o.h * 4, waiters: [] };
    sessions.set(id, s);
    return { id };
  }
  // etap 1 (w trakcie wysylania klatek): RGBA -> bezstratny plik tymczasowy
  function gifArgs1(s) {
    const o = s.o;
    return ["-hide_banner", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${o.w}x${o.h}`, "-framerate", String(o.fps), "-i", "pipe:0",
      "-c:v", "ffv1", "-pix_fmt", "bgr0", "-frames:v", String(o.frames), "-f", "matroska", s.mid];
  }
  // etap 2: paleta z calego fragmentu; etap 3: GIF z ta paleta (dithering sierra2_4a), zapetlony w nieskonczonosc
  function gifArgs2(s) { return ["-hide_banner", "-y", "-loglevel", "error", "-i", s.mid, "-vf", "palettegen=max_colors=256:stats_mode=full:reserve_transparent=0", "-frames:v", "1", s.pal]; }
  function gifArgs3(s) {
    return ["-hide_banner", "-y", "-loglevel", "error", "-i", s.mid, "-i", s.pal, "-lavfi", "[0:v][1:v]paletteuse=dither=sierra2_4a:diff_mode=rectangle",
      "-loop", "0", "-f", "gif", s.tmp];
  }

  function get(id) { const s = sessions.get(String(id)); if (!s) throw new Error("Nie ma takiej sesji eksportu."); return s; }

  function audio(id, chunk) {
    const s = get(id);
    if (s.mix) throw new Error("Ta sesja miksuje dźwięk z plików.");
    if (s.child) throw new Error("Dźwięk trzeba wysłać przed startem.");
    const b = Buffer.from(chunk);
    if (s.audioBytes + b.length > MAX_AUDIO_BYTES) throw new Error("Plik audio jest za duży.");
    fs.appendFileSync(s.audio, b);
    s.audioBytes += b.length;
    return s.audioBytes;
  }

  function tempoChain(sp) {
    const f = []; let x = sp;
    while (x > 2.0000001) { f.push("atempo=2"); x /= 2; }
    while (x < 0.5 - 1e-7) { f.push("atempo=0.5"); x /= 0.5; }
    if (Math.abs(x - 1) > 1e-6) f.push("atempo=" + x.toFixed(6));
    return f;
  }
  const n6 = x => (+x).toFixed(6);
  // obwiednia głośności jako surowy dźwięk mono f32 (8000 próbek/s, liniowo między punktami) - plik w folderze sesji;
  // ffmpeg mnoży przez nią dźwięk klipu (amultiply). Plik zamiast wyrażenia: długa automatyka nie mieści się w linii poleceń Windows.
  const ENV_RATE = 8000;
  function writeEnv(file, env, d) {
    const n = Math.max(2, Math.ceil(d * ENV_RATE) + 1), b = Buffer.alloc(n * 4); let j = 0;
    for (let i = 0; i < n; i++) {
      const t = i / ENV_RATE; while (j < env.length - 2 && env[j + 1][0] <= t) j++;
      const A = env[j], B = env[Math.min(j + 1, env.length - 1)];
      const v = t <= A[0] ? A[1] : t >= B[0] ? B[1] : A[1] + (B[1] - A[1]) * (t - A[0]) / Math.max(1e-9, B[0] - A[0]);
      b.writeFloatLE(v, i * 4);
    }
    fs.writeFileSync(file, b);
  }
  function mixGraph(s) {
    const items = s.mix.items, dur = s.o.frames / s.o.fps, paths = [...new Set(items.map(i => i.path))];
    const parts = [], labels = [], envs = [];
    items.forEach((it, k) => {
      const idx = 2 + paths.indexOf(it.path), srcLen = it.d * it.speed;
      const f = [`atrim=start=${n6(it.in)}:end=${n6(it.in + srcLen)}`, "asetpts=PTS-STARTPTS"];
      if (it.rev) f.push("areverse");
      f.push(...tempoChain(it.speed));
      f.push("aresample=48000", "aformat=sample_fmts=fltp:channel_layouts=stereo");
      if (Math.abs(it.vol - 1) > 1e-6) f.push("volume=" + n6(it.vol));
      if (it.env) { // automatyka głośności: [klip] × [obwiednia]
        const file = path.join(s.dir, "env" + k + ".f32"), ei = 2 + paths.length + envs.length; writeEnv(file, it.env, it.d); envs.push(file);
        parts.push(`[${idx}:a:0]${f.join(",")}[p${k}]`, `[${ei}:a:0]pan=stereo|c0=c0|c1=c0,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[e${k}]`, `[p${k}][e${k}]amultiply[m${k}]`);
        f.length = 0; f.push("anull");
      }
      const fi = Math.min(it.fi, it.d), fo = Math.min(it.fo, it.d);
      if (fi > 0.001) f.push(`afade=t=in:st=0:d=${n6(fi)}`);
      if (fo > 0.001) f.push(`afade=t=out:st=${n6(Math.max(0, it.d - fo))}:d=${n6(fo)}`);
      const ms = Math.max(0, Math.round(it.at * 1000));
      if (ms > 0) f.push(`adelay=${ms}|${ms}`);
      parts.push(`${it.env ? `[m${k}]` : `[${idx}:a:0]`}${f.join(",")}[c${k}]`); labels.push(`[c${k}]`);
    });
    parts.push(`[1:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[sil]`);
    const all = ["[sil]", ...labels];
    parts.push(`${all.join("")}amix=inputs=${all.length}:normalize=0:duration=first:dropout_transition=0,alimiter=limit=0.97:level=0,atrim=0:${n6(dur)},asetpts=PTS-STARTPTS[aout]`);
    return { graph: parts.join(";"), paths, envs };
  }

  // dźwięk eksportu: miks klipów (filter_complex -> [aout]) albo plik PCM z okna; norm = dodatkowy filtr (loudnorm) na końcu
  function audioIn(s, a, norm) {
    const o = s.o;
    if (s.mix) {
      const m = mixGraph(s);
      a.push("-f", "lavfi", "-t", n6(o.frames / o.fps), "-i", "anullsrc=r=48000:cl=stereo");
      for (const p of m.paths) a.push("-i", p);
      for (const e of m.envs) a.push("-f", "f32le", "-ar", String(ENV_RATE), "-ac", "1", "-i", e);
      a.push("-filter_complex", m.graph + (norm ? `;[aout]${norm}[aoutn]` : ""), "-map", "0:v:0", "-map", norm ? "[aoutn]" : "[aout]");
    } else {
      a.push("-ss", o.start.toFixed(6), "-t", (o.frames / o.fps).toFixed(6), "-i", s.audio, "-map", "0:v:0", "-map", "1:a:0");
      if (norm) a.push("-filter:a", norm);
    }
  }
  // drugi przebieg loudnorm: zmierzone wartości -> zmiana głośności liniowa (bez kompresji dynamiki, jeśli szczyty pozwalają)
  // (szczyty -1,5 dBTP przed kodowaniem AAC: koder dodaje do ok. 0,5 dB, w pliku zostaje ok. -1 dBTP - sprawdzone testem t_glosnosc)
  function lnFilter(s) {
    const m = s.ln;
    return `loudnorm=I=${s.lufs}:TP=-1.5:LRA=20:measured_I=${m.I}:measured_TP=${m.TP}:measured_LRA=${m.LRA}:measured_thresh=${m.thresh}:offset=${m.offset}:linear=true:print_format=none,aresample=48000`;
  }
  // pierwszy przebieg: pomiar głośności dźwięku eksportu (przed kodowaniem obrazu)
  async function measureLoudness(s) {
    const a = ["-hide_banner", "-nostdin", "-f", "lavfi", "-t", "0.1", "-i", "color=c=black:s=16x16:r=10"];
    audioIn(s, a, `loudnorm=I=${s.lufs}:TP=-1.5:LRA=20:print_format=json`);
    a.splice(a.indexOf("-map"), 2); // bez obrazu
    a.push("-f", "null", "-");
    const r = await run(ffmpegPath, a, 30 * 60000);
    const j = /\{[^{}]*"input_i"[^{}]*\}/.exec(r.err || "");
    if (!j) throw new Error("Nie udało się zmierzyć głośności. " + (r.err || "").split("\n").filter(Boolean).slice(-1)[0]);
    const v = JSON.parse(j[0]), num = x => { const n = +x; return Number.isFinite(n) ? n : null; };
    const I = num(v.input_i), TP = num(v.input_tp), LRA = num(v.input_lra), th = num(v.input_thresh), off = num(v.target_offset);
    if (I === null || I < -70) return null; // cisza - nie ma czego wyrównywać
    return { I, TP: TP === null ? 0 : TP, LRA: LRA === null ? 0 : LRA, thresh: th === null ? -70 : th, offset: off === null ? 0 : off };
  }
  // głośność gotowego pliku (EBU R128): zintegrowana LUFS i szczyt prawdziwy (dBTP)
  async function fileLoudness(file) {
    const r = await run(ffmpegPath, ["-hide_banner", "-nostdin", "-nostats", "-i", file, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"], 10 * 60000);
    const e = r.err || "", sum = e.slice(e.lastIndexOf("Summary:"));
    const I = /I:\s+(-?[\d.]+) LUFS/.exec(sum), P = /Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(sum);
    return I ? { lufs: +(+I[1]).toFixed(1), tp: P && P[1] !== "-inf" ? +(+P[1]).toFixed(1) : null } : null;
  }

  function buildArgs(s, enc) {
    const o = s.o, q = QUALITY[o.q];
    const a = ["-hide_banner", "-y", "-loglevel", "error"];
    if (s.venc) a.push("-thread_queue_size", "512", "-f", s.venc === "hevc" ? "hevc" : "h264", "-framerate", String(o.fps), "-i", "pipe:0");
    else a.push("-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${o.w}x${o.h}`, "-framerate", String(o.fps), "-i", "pipe:0");
    audioIn(s, a, s.ln ? lnFilter(s) : "");
    if (s.venc) {
      // obraz bez ponownego kodowania; znacznik hvc1 - H.265 odtwarzany też na Apple / w przeglądarkach
      // surowy strumień nie ma znaczników czasu: klatka N = N / kl./s (bez nich ffmpeg gubi dźwięk i skraca obraz)
      const vc = s.vcolor ? vcolorArgs(s.vcolor) : [];
      a.push("-c:v", "copy", "-bsf:v", `setts=ts=N/(${o.fps}*TB)` + (vc.length ? `,${s.venc === "hevc" ? "hevc" : "h264"}_metadata=${vc.join(":")}` : ""));
      if (s.venc === "hevc") a.push("-tag:v", "hvc1");
      a.push("-c:a", "aac", "-b:a", o.abr + "k", "-ar", "48000", "-ac", "2",
        "-frames:v", String(o.frames), "-t", (o.frames / o.fps).toFixed(6), "-movflags", "+faststart", "-f", "mp4", s.tmp);
      return a;
    }
    a.push("-vf", "scale=flags=bicubic+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,format=yuv420p");
    if (s.vcodec === "hevc") { const qh = QUALITY_HEVC[o.q] || QUALITY_HEVC.high; a.push("-c:v", "libx265", "-preset", qh.preset, "-crf", String(qh.crf), "-tag:v", "hvc1", "-x265-params", "log-level=error"); }
    else if (enc === "libx264") a.push("-c:v", "libx264", "-preset", q.preset, "-crf", String(q.crf), "-profile:v", "high");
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
    if (!s.gif && !s.mix && s.audioBytes < 16) throw new Error("Brak danych audio.");
    if (!s.gif && s.lufs != null && !s.ln) s.ln = await measureLoudness(s);
    const args = s.gif ? gifArgs1(s) : buildArgs(s, (await capabilities()).encoder);
    const child = spawn(ffmpegPath, args, { windowsHide: true, stdio: ["pipe", "ignore", "pipe"] });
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
    let b = Buffer.from(buf), n = 1;
    if (s.venc) {
      // porcja zakodowanych klatek: [liczba klatek: uint32 LE][dane H.264/H.265]
      if (b.length < 5 || b.length > VENC_MAX) throw new Error("Zły rozmiar porcji obrazu.");
      n = b.readUInt32LE(0); b = b.subarray(4);
      if (!Number.isInteger(n) || n < 1 || n > 600) throw new Error("Zła liczba klatek w porcji.");
      if (s.written + n > s.o.frames) throw new Error("Za dużo klatek.");
    } else {
      if (b.length !== s.frameBytes) throw new Error(`Zły rozmiar klatki (${b.length} zamiast ${s.frameBytes}).`);
      if (s.written >= s.o.frames) throw new Error("Za dużo klatek.");
    }
    await new Promise((res, rej) => {
      let settled = false;
      const w = () => done(new Error("ffmpeg zakończył pracę"));
      const done = e => { if (settled) return; settled = true; const i = s.waiters.indexOf(w); if (i >= 0) s.waiters.splice(i, 1); e ? rej(new Error((s.fail || e.message) + " " + lastErr(s))) : res(); };
      s.waiters.push(w);
      try { s.child.stdin.write(b, done); } catch (e) { done(e); }
    });
    s.written += n;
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
      if (s.gif) {
        // dlugosc pracy zalezy od liczby klatek: limit czasu z zapasem (min. 2 min)
        const lim = Math.max(120000, s.o.frames * s.o.w * s.o.h / 2000);
        const r2 = await run(ffmpegPath, gifArgs2(s), lim);
        if (s.cancelled) return { ok: false, cancelled: true };
        if (r2.code !== 0) throw new Error("ffmpeg (paleta GIF) zgłosił błąd: " + String(r2.err).trim().split("\n").slice(-2).join(" ").slice(0, 300));
        const r3 = await run(ffmpegPath, gifArgs3(s), lim);
        if (s.cancelled) return { ok: false, cancelled: true };
        if (r3.code !== 0) throw new Error("ffmpeg (zapis GIF) zgłosił błąd: " + String(r3.err).trim().split("\n").slice(-2).join(" ").slice(0, 300));
      }
      let st; try { st = fs.statSync(s.tmp); } catch { throw new Error("Nie powstał plik wyjściowy."); }
      if (st.size < (s.gif ? 100 : 1000)) throw new Error("Plik wyjściowy jest pusty.");
      fs.renameSync(s.tmp, s.o.out);
      const loud = s.gif ? null : await fileLoudness(s.o.out).catch(() => null);
      return { ok: true, out: s.o.out, size: st.size, loud, norm: s.lufs != null ? (s.ln ? s.lufs : "cisza") : null };
    } finally { await cleanup(s); }
  }

  async function cancel(id) {
    const s = sessions.get(String(id));
    if (!s) return false;
    s.cancelled = true;
    await cleanup(s);
    return true;
  }

  return { capabilities, begin, audio, start, frame, finish, cancel, QUALITY, FPS_OK, ABR_OK, GIF_FPS_OK, VENC, LUFS_OK, _fileLoudness: fileLoudness, _args: buildArgs, _mixGraph: mixGraph, _gifArgs: [gifArgs1, gifArgs2, gifArgs3] };
}

module.exports = { createVideoExporter, QUALITY, GIF_FPS_OK };
