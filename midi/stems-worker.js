// MIDI Extractor - Stem Extractor: proces w tle (Electron utilityProcess). Uruchamia modele HTDemucs (ONNX) na GPU (DirectML)
// albo na procesorze, raportuje postęp i zapisuje ścieżki jako pliki WAV. Anulowanie = zakończenie tego procesu przez silnik.
// Logika dzielenia/sklejania: modules/midi/core/demucs.js (bez interfejsu, pod przyszłą wtyczkę VST3).
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const D = require("../modules/midi/core/demucs.js");

const port = process.parentPort;
const send = m => { try { port.postMessage(m); } catch {} };

// Sesja modelu. GPU = DirectML z wyłączonym łączeniem grafu (ep.dml.disable_graph_fusion): połączony graf HTDemucs
// potrzebował za dużo pamięci karty (błąd 8007000E na RTX 3070 Ti 8 GB, 2026-11-13). CPU = wszystkie rdzenie.
async function makeSession(ort, file, device) {
  if (device === "gpu") {
    return ort.InferenceSession.create(file, {
      executionProviders: ["dml"], graphOptimizationLevel: "basic", enableMemPattern: false, executionMode: "sequential",
      extra: { "ep.dml.disable_graph_fusion": "1" }
    });
  }
  return ort.InferenceSession.create(file, { executionProviders: ["cpu"], graphOptimizationLevel: "all", intraOpNumThreads: Math.max(1, os.cpus().length) });
}

const hasNaN = a => { for (let i = 0; i < a.length; i += 997) if (a[i] !== a[i]) return true; return false; };
const short = e => String(e && e.message || e).split("\n")[0].replace(/^.*Status Message:\s*/, "").slice(0, 160);

async function run(job) {
  let ort;
  try { ort = require("onnxruntime-node"); } catch (e) { throw new Error("Brak biblioteki onnxruntime-node"); }
  const L = job.L, R = job.R, n = L.length;
  const N = D.normalize(L, R), offs = D.offsets(n);
  const acc = D.makeAcc(n, D.C.STEMS);
  const total = offs.length * job.models.length;
  // GPU tylko na Windows (DirectML); po pierwszym błędzie GPU wszystko dalej na CPU
  let device = job.prefer === "cpu" || process.platform !== "win32" ? "cpu" : "gpu";
  let done = 0, fallback = "", t0 = Date.now();
  const toCpu = async (ses, file, why) => {
    fallback = why; send({ type: "log", msg: "GPU: " + why + " - przełączam na CPU" });
    try { if (ses) await ses.release(); } catch {}
    device = "cpu"; send({ type: "device", device, fallback: true, why });
    return makeSession(ort, file, "cpu");
  };
  for (let mi = 0; mi < job.models.length; mi++) {
    const m = job.models[mi];
    let ses;
    try { ses = await makeSession(ort, m.file, device); }
    catch (e) { if (device !== "gpu") throw e; ses = await toCpu(null, m.file, short(e)); }
    send({ type: "device", device, fallback: !!fallback, why: fallback });
    const inName = ses.inputNames.includes("mix") ? "mix" : ses.inputNames[0];
    const outName = ses.outputNames.includes("stems") ? "stems" : ses.outputNames[0];
    for (const o of offs) {
      const ch = D.chunk(N.L, N.R, o);
      const feed = () => ({ [inName]: new ort.Tensor("float32", ch.data, [1, 2, D.C.SEG]) });
      let out = null;
      if (device === "gpu") {
        try { out = (await ses.run(feed()))[outName].data; if (hasNaN(out)) { out = null; ses = await toCpu(ses, m.file, "niepoprawny wynik (NaN)"); } }
        catch (e) { out = null; ses = await toCpu(ses, m.file, short(e)); }
      }
      if (!out) out = (await ses.run(feed()))[outName].data;
      D.add(acc, out, o, ch, m.stems, mi === 0);
      done++;
      send({ type: "progress", done, total, ms: Date.now() - t0 });
    }
    try { await ses.release(); } catch {}
  }
  const st = D.finish(acc, N.mean, N.std);
  fs.mkdirSync(job.dir, { recursive: true });
  const files = {};
  for (const s of D.C.STEMS) {
    const f = path.join(job.dir, s + ".wav");
    fs.writeFileSync(f, D.wavEncode(st[s], D.C.SR, 32));
    files[s] = f;
  }
  return { files, device, fallback, ms: Date.now() - t0 };
}

port.on("message", async e => {
  const job = e.data;
  if (!job || job.cmd !== "run") return;
  try { send(Object.assign({ type: "done" }, await run(job))); }
  catch (err) { send({ type: "error", msg: String(err && err.message || err) }); }
});
send({ type: "ready" });
