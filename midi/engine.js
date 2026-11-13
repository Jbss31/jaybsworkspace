// MIDI Extractor - część w procesie głównym Electrona: uruchamianie modeli ONNX (onnxruntime-node) i zapis plików.
// Kanał IPC "midi" (tylko z głównej ramki huba; moduł rozmawia z hubem przez postMessage "jaybs-midi").
// Obliczenia modelu wykonują wątki biblioteki onnxruntime, więc proces główny i interfejs nie są blokowane.
"use strict";
const fs = require("fs");
const path = require("path");
const STEMS = require("./stems");   // Stem Extractor (rozdzielanie ścieżek)

const BP_MODEL = path.join(__dirname, "models", "basic-pitch", "nmp.onnx");
// nazwy wejścia/wyjść modelu Basic Pitch (jak w basic_pitch/inference.py); gdyby się różniły, dobieramy po kształcie
const BP_IN = "serving_default_input_2:0";
const BP_OUT = { note: "StatefulPartitionedCall:1", onset: "StatefulPartitionedCall:2", contour: "StatefulPartitionedCall:0" };
const N_SAMPLES = 43844, MAX_BATCH = 64;

function register({ ipcMain, dialog, app, getWin }) {
  let ort = null, ortErr = "", bp = null, bpLoading = null;
  let stems = null;
  const st = () => stems || (stems = STEMS.create({ app, dialog, getWin, utilityProcess: require("electron").utilityProcess }));
  const made = new Set();   // pliki zapisane przez moduł (tylko je wolno pokazać w folderze)

  function loadOrt() {
    if (ort || ortErr) return ort;
    try { ort = require("onnxruntime-node"); }
    catch (e) { ortErr = "Brak biblioteki onnxruntime-node (" + String(e && e.message || e).split("\n")[0] + ")"; }
    return ort;
  }
  async function basicPitch() {
    if (bp) return bp;
    if (bpLoading) return bpLoading;
    bpLoading = (async () => {
      const o = loadOrt(); if (!o) throw new Error(ortErr);
      if (!fs.existsSync(BP_MODEL)) throw new Error("Brak pliku modelu: midi/models/basic-pitch/nmp.onnx");
      const buf = fs.readFileSync(BP_MODEL);   // odczyt także z wnętrza archiwum app.asar
      const s = await o.InferenceSession.create(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength), { executionProviders: ["cpu"], graphOptimizationLevel: "all" });
      const outs = s.outputNames, ins = s.inputNames;
      const map = {
        input: ins.includes(BP_IN) ? BP_IN : ins[0],
        note: outs.includes(BP_OUT.note) ? BP_OUT.note : null,
        onset: outs.includes(BP_OUT.onset) ? BP_OUT.onset : null,
        contour: outs.includes(BP_OUT.contour) ? BP_OUT.contour : null
      };
      bp = { s, map };
      return bp;
    })();
    try { return await bpLoading; } finally { bpLoading = null; }
  }

  // jedno wywołanie: paczka okien [count, 43844, 1] -> mapy note/onset [count,172,88] i contour [count,172,264]
  async function infer(data, count) {
    if (!(data instanceof Float32Array)) data = new Float32Array(data || []);
    count = Math.floor(+count);
    if (!(count >= 1 && count <= MAX_BATCH) || data.length !== count * N_SAMPLES) throw new Error("Niepoprawne dane wejściowe");
    const m = await basicPitch();
    const t = new ort.Tensor("float32", data, [count, N_SAMPLES, 1]);
    const r = await m.s.run({ [m.map.input]: t });
    let note = m.map.note && r[m.map.note], onset = m.map.onset && r[m.map.onset], contour = m.map.contour && r[m.map.contour];
    if (!note || !onset || !contour) {   // awaryjnie: po kształcie (264 = kontur; dwa wyjścia po 88 w kolejności z listy)
      const all = m.s.outputNames.map(n => r[n]);
      contour = all.find(x => x.dims[2] === 264);
      const n88 = all.filter(x => x.dims[2] === 88); note = n88[0]; onset = n88[1];
    }
    return { frames: note.dims[1], note: note.data, onset: onset.data, contour: contour.data };
  }

  ipcMain.handle("midi", async (e, name, args) => {
    const win = getWin();
    if (!win || e.senderFrame !== win.webContents.mainFrame) return { ok: false, err: "Odrzucono" };
    if (!Array.isArray(args)) return { ok: false, err: "Niepoprawne argumenty" };
    try {
      switch (name) {
        case "status": {
          const o = loadOrt();
          return { ok: true, value: { ort: !!o, ortErr, model: fs.existsSync(BP_MODEL), version: o && o.env && o.env.versions ? String(o.env.versions.common || "") : "" } };
        }
        case "infer": return { ok: true, value: await infer(args[0], args[1]) };
        case "saveMid": {
          const bytes = args[0];
          if (!(bytes instanceof Uint8Array) || bytes.length < 14 || bytes.length > 64 * 1024 * 1024) return { ok: false, err: "Niepoprawny plik MIDI" };
          const def = String(args[1] || "notes.mid").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").slice(0, 120) || "notes.mid";
          const r = await dialog.showSaveDialog(win, { title: "Zapisz plik MIDI", defaultPath: path.join(app.getPath("music"), /\.midi?$/i.test(def) ? def : def + ".mid"), filters: [{ name: "MIDI", extensions: ["mid"] }] });
          if (r.canceled || !r.filePath) return { ok: true, value: null };
          let p = r.filePath; if (!/\.midi?$/i.test(p)) p += ".mid";
          fs.writeFileSync(p, Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
          made.add(p);
          return { ok: true, value: p };
        }
        // ---------- Stem Extractor ----------
        case "stemModels": return { ok: true, value: await st().models() };
        case "stemDownload": return { ok: true, value: st().download(String(args[0])) };
        case "stemDownloadCancel": return { ok: true, value: st().downloadCancel() };
        case "stemPick": return { ok: true, value: await st().pick(String(args[0])) };
        case "stemStart": return { ok: true, value: st().start(args[0], args[1], String(args[2]), String(args[3] || "gpu")) };
        case "stemPoll": return { ok: true, value: st().poll() };
        case "stemCancel": return { ok: true, value: st().cancel() };
        case "stemRead": return { ok: true, value: st().read(String(args[0])) };
        case "stemSave": return { ok: true, value: await st().save(args[0], String(args[1] || "")) };
        default: return { ok: false, err: "Nieznana funkcja" };
      }
    } catch (err) { return { ok: false, err: String(err && err.message || err) }; }
  });
}
module.exports = { register };
