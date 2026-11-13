// MIDI Extractor - Stem Extractor: część w procesie głównym Electrona.
// - katalog modeli (tryb Szybki / Dokładny), pobieranie przy pierwszym użyciu z kontrolą SHA-256, wskazanie plików z dysku,
// - zadania rozdzielania w osobnym procesie (midi/stems-worker.js): postęp, szacowany czas, anulowanie,
// - odczyt i zapis ścieżek WAV.
// Modele leżą w <userData>/models/demucs (np. %APPDATA%\<nazwa programu>\models\demucs) - poza Gitem i poza plikiem .exe.
// Pliki audio użytkownika nigdy nie są wysyłane do internetu; sieć służy wyłącznie do jednorazowego pobrania modelu.
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const D = require("../modules/midi/core/demucs.js");

// Modele (licencja MIT: wagi Meta / Défossez i in. „Hybrid Transformers for Music Source Separation”, eksport ONNX StemSplitio).
// sha256: null = suma jeszcze nieprzypięta (zapisywana przy pierwszym pobraniu w models/demucs/sums.json i pokazywana w logu).
const HF = "https://huggingface.co/StemSplitio/";
const MODELS = {
  fast: {
    files: [{ name: "htdemucs_fp16weights.onnx", url: HF + "htdemucs-onnx/resolve/main/htdemucs_fp16weights.onnx", sha256: null, mb: 166, stems: D.C.STEMS }]
  },
  accurate: {
    files: ["drums", "bass", "other", "vocals"].map(s => ({
      name: "htdemucs_ft_" + s + "_fp16weights.onnx",
      url: HF + "htdemucs-ft-" + s + "-onnx/resolve/main/htdemucs_ft_" + s + "_fp16weights.onnx",
      sha256: null, mb: 166, stems: [s]
    }))
  }
};
const MIN_BYTES = 20 * 1024 * 1024, MAX_BYTES = 1024 * 1024 * 1024;

function create({ app, dialog, getWin, utilityProcess }) {
  const dir = () => path.join(app.getPath("userData"), "models", "demucs");
  const tmpRoot = path.join(os.tmpdir(), "jaybs-midi-stems");
  const sumsFile = () => path.join(dir(), "sums.json");
  const prefsFile = () => path.join(app.getPath("userData"), "midi-stems.json");
  const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
  const writeJson = (f, o) => { try { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2)); } catch {} };

  // ---------- modele ----------
  const fileOf = f => path.join(dir(), f.name);
  function modeStatus(mode) {
    const m = MODELS[mode]; if (!m) throw new Error("Nieznany tryb");
    const files = m.files.map(f => ({ name: f.name, mb: f.mb, have: fs.existsSync(fileOf(f)) && fs.statSync(fileOf(f)).size >= MIN_BYTES }));
    return { mode, ready: files.every(f => f.have), files, mb: m.files.reduce((a, f) => a + f.mb, 0), missingMb: m.files.reduce((a, f, i) => a + (files[i].have ? 0 : f.mb), 0) };
  }
  let dl = null;   // { mode, done, total, file, state, err }
  async function downloadOne(f, onBytes) {
    fs.mkdirSync(dir(), { recursive: true });
    const tmp = fileOf(f) + ".part";
    const r = await fetch(f.url, { redirect: "follow" });
    if (!r.ok || !r.body) throw new Error("HTTP " + r.status + " (" + f.name + ")");
    const h = crypto.createHash("sha256"), out = fs.createWriteStream(tmp);
    let got = 0;
    try {
      for await (const chunk of r.body) {
        if (dl && dl.state === "cancel") throw new Error("cancelled");
        const b = Buffer.from(chunk); got += b.length;
        if (got > MAX_BYTES) throw new Error("Plik za duży");
        h.update(b);
        if (!out.write(b)) await new Promise(res => out.once("drain", res));
        onBytes(b.length);
      }
      await new Promise((res, rej) => out.end(err => err ? rej(err) : res()));
    } catch (e) { out.destroy(); try { fs.unlinkSync(tmp); } catch {} throw e; }
    if (got < MIN_BYTES) { try { fs.unlinkSync(tmp); } catch {} throw new Error("Pobrany plik jest za mały - to nie jest model (" + f.name + ")"); }
    const sum = h.digest("hex");
    if (f.sha256 && sum !== f.sha256) { try { fs.unlinkSync(tmp); } catch {} throw new Error("Zła suma kontrolna " + f.name); }
    fs.renameSync(tmp, fileOf(f));
    const sums = readJson(sumsFile(), {}); sums[f.name] = sum; writeJson(sumsFile(), sums);
    console.log("[midi-stems] pobrano", f.name, got, "B, sha256", sum);
  }
  function download(mode) {
    const st = modeStatus(mode);
    if (dl && dl.state === "run") return dl;
    const todo = MODELS[mode].files.filter((f, i) => !st.files[i].have);
    dl = { mode, done: 0, total: todo.reduce((a, f) => a + f.mb * 1048576, 0), file: "", state: "run", err: "" };
    (async () => {
      try {
        for (const f of todo) { dl.file = f.name; await downloadOne(f, n => { dl.done += n; }); }
        dl.state = "done";
      } catch (e) { dl.state = dl.state === "cancel" ? "cancelled" : "error"; dl.err = String(e && e.message || e); }
    })();
    return dl;
  }
  async function pick(mode) {
    const win = getWin();
    const r = await dialog.showOpenDialog(win, { title: "Model files (.onnx)", properties: ["openFile", "multiSelections"], filters: [{ name: "ONNX", extensions: ["onnx"] }] });
    if (r.canceled || !r.filePaths.length) return modeStatus(mode);
    fs.mkdirSync(dir(), { recursive: true });
    const known = new Map([].concat(MODELS.fast.files, MODELS.accurate.files).map(f => [f.name.toLowerCase(), f]));
    let copied = 0;
    for (const p of r.filePaths) {
      const f = known.get(path.basename(p).toLowerCase());
      if (!f) continue;
      const st = fs.statSync(p); if (st.size < MIN_BYTES || st.size > MAX_BYTES) continue;
      if (f.sha256) { const h = crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"); if (h !== f.sha256) throw new Error("Zła suma kontrolna " + f.name); }
      if (path.resolve(p) !== path.resolve(fileOf(f))) fs.copyFileSync(p, fileOf(f));
      copied++;
    }
    if (!copied) throw new Error("Żaden wskazany plik nie pasuje do nazw modeli (" + MODELS[mode].files.map(f => f.name).join(", ") + ")");
    return modeStatus(mode);
  }

  // ---------- GPU ----------
  let gpuName = "";
  async function gpu() {
    if (gpuName) return gpuName;
    try {
      const i = await app.getGPUInfo("basic");
      const d = (i.gpuDevice || []).find(x => x.active) || (i.gpuDevice || [])[0];
      gpuName = d && (d.deviceString || d.description) || "";
    } catch {}
    return gpuName;
  }

  // ---------- zadania ----------
  let job = null;   // { id, child, state, done, total, ms, device, files, err, t0, mode, log[] }
  function cleanTmp(except) {
    try { for (const d of fs.readdirSync(tmpRoot)) if (d !== except) fs.rmSync(path.join(tmpRoot, d), { recursive: true, force: true }); } catch {}
  }
  function start(L, R, mode, prefer) {
    if (!(L instanceof Float32Array) || !(R instanceof Float32Array) || L.length !== R.length || L.length < 1000) throw new Error("Niepoprawne dane audio");
    if (L.length > D.C.SR * 600) throw new Error("Za długi sampel (limit 10 minut)");
    const st = modeStatus(mode); if (!st.ready) throw new Error("Brak modelu dla trybu: " + mode);
    if (job && job.state === "run") cancel();
    const id = Date.now().toString(36);
    cleanTmp(id);
    const models = MODELS[mode].files.map(f => ({ file: fileOf(f), stems: f.stems }));
    const child = utilityProcess.fork(path.join(__dirname, "stems-worker.js"), [], { serviceName: "Jaybs Stem Extractor", stdio: "pipe" });
    job = { id, child, state: "run", done: 0, total: D.offsets(L.length).length * models.length, ms: 0, device: "", fallback: false, why: "", files: null, err: "", t0: Date.now(), mode, log: [] };
    const j = job;
    child.on("message", m => {
      if (!m || j !== job) return;
      if (m.type === "progress") { j.done = m.done; j.total = m.total; j.ms = m.ms; }
      else if (m.type === "device") { j.device = m.device; if (m.fallback) { j.fallback = true; j.why = m.why || j.why; } }
      else if (m.type === "log") j.log.push(m.msg);
      else if (m.type === "done") { j.state = "done"; j.files = m.files; j.ms = m.ms; j.device = m.device; if (m.fallback) { j.fallback = true; j.why = m.fallback; } try { child.kill(); } catch {} }
      else if (m.type === "error") { j.state = "error"; j.err = m.msg; try { child.kill(); } catch {} }
    });
    child.on("exit", code => { if (j.state === "run") { j.state = "error"; j.err = "Proces rozdzielania zakończył się nieoczekiwanie (kod " + code + ")"; } });
    child.postMessage({ cmd: "run", L, R, models, dir: path.join(tmpRoot, id), prefer: prefer === "cpu" ? "cpu" : "gpu" });
    return poll();
  }
  function cancel() {
    if (!job || job.state !== "run") return poll();
    job.state = "cancelled";
    try { job.child.kill(); } catch {}
    return poll();
  }
  function poll() {
    const r = { download: dl ? { mode: dl.mode, done: dl.done, total: dl.total, file: dl.file, state: dl.state, err: dl.err } : null, gpu: gpuName };
    if (!job) return Object.assign(r, { job: null });
    const j = job, el = Date.now() - j.t0;
    const eta = j.state === "run" && j.done > 0 ? Math.round(j.ms / j.done * (j.total - j.done) / 1000) : null;
    return Object.assign(r, { job: { id: j.id, mode: j.mode, state: j.state, done: j.done, total: j.total, elapsed: Math.round(el / 100) / 10, eta, device: j.device, fallback: j.fallback, why: j.why, err: j.err, ready: !!j.files, ms: j.ms, log: j.log.slice(-5) } });
  }
  function stemFile(stem) {
    if (!job || !job.files || !job.files[stem]) throw new Error("Brak ścieżki " + stem);
    return job.files[stem];
  }
  function read(stem) {
    const w = D.wavDecode(new Uint8Array(fs.readFileSync(stemFile(stem))));
    return { sr: w.sr, L: w.channels[0], R: w.channels[1] || w.channels[0] };
  }
  const NICE = { drums: "Drums", bass: "Bass", other: "Other", vocals: "Vocals" };
  async function save(stems, base) {
    stems = (Array.isArray(stems) ? stems : [stems]).filter(s => D.C.STEMS.includes(s));
    if (!stems.length) throw new Error("Nie wybrano ścieżek");
    stems.forEach(stemFile);
    const prefs = readJson(prefsFile(), {});
    const r = await dialog.showOpenDialog(getWin(), { title: "Folder for the stems (WAV)", defaultPath: prefs.lastDir && fs.existsSync(prefs.lastDir) ? prefs.lastDir : app.getPath("music"), properties: ["openDirectory", "createDirectory"] });
    if (r.canceled || !r.filePaths[0]) return null;
    const folder = r.filePaths[0]; prefs.lastDir = folder; writeJson(prefsFile(), prefs);
    const safe = String(base || "sample").replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").slice(0, 100) || "sample";
    const out = [];
    for (const s of stems) {
      let p = path.join(folder, safe + " - " + NICE[s] + ".wav"), k = 2;
      while (fs.existsSync(p)) p = path.join(folder, safe + " - " + NICE[s] + " (" + (k++) + ").wav");
      fs.copyFileSync(stemFile(s), p); out.push(p);
    }
    return { folder, files: out };
  }
  app.on("will-quit", () => { try { if (job && job.state === "run") job.child.kill(); } catch {} try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch {} });

  return {
    models: async () => ({ fast: modeStatus("fast"), accurate: modeStatus("accurate"), gpu: await gpu(), dir: dir() }),
    download: mode => { modeStatus(mode); download(mode); return poll(); },
    downloadCancel: () => { if (dl && dl.state === "run") dl.state = "cancel"; return poll(); },
    pick, start, cancel, poll, read, save
  };
}
module.exports = { create, MODELS };
