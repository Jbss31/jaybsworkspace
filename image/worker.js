// Image Converter - proces roboczy w tle (Electron utilityProcess; w testach zwykły proces Node przez child_process.fork).
// Tu działa sharp (libvips) - ciężka praca nie blokuje okna programu, a uszkodzony plik nie wywraca całej aplikacji.
// Wiadomości: {id, op, args} -> {id, ok, value} albo {id, ok:false, err}.
"use strict";
const fs = require("fs");
const path = require("path");
const P = require("./core/pipeline");
const F = require("./core/formats");

let sharp = null, sharpErr = "";
try {
  sharp = require("sharp");
  sharp.cache(false);   // każdy plik czytamy na nowo (plik mógł się zmienić między podglądem a konwersją)
} catch (e) { sharpErr = String(e && e.message || e).split("\n")[0]; }

const port = process.parentPort
  ? { on: f => process.parentPort.on("message", e => f(e.data)), send: m => process.parentPort.postMessage(m) }
  : { on: f => process.on("message", f), send: m => process.send(m) };

const need = () => { if (!sharp) throw new Error("The sharp library is missing (" + sharpErr + "). Run: npm install sharp"); return sharp; };

async function caps() {
  if (!sharp) return { ok: false, error: sharpErr || "sharp missing" };
  const fin = {}, fout = {};
  for (const [k, v] of Object.entries(sharp.format)) { fin[k] = !!(v.input && v.input.file); fout[k] = !!(v.output && v.output.file); }
  return { ok: true, sharp: sharp.versions.sharp, vips: sharp.versions.vips, threads: sharp.concurrency(), input: fin, output: fout };
}

// podgląd: wynik liczony naprawdę (dokładny rozmiar pliku) + obraz "przed" do wyświetlenia
async function preview(a) {
  const s = need(), file = String(a.path), t0 = Date.now();
  const info = await P.probe(s, file);
  if (!info.ok) return { ok: false, error: info.error };
  const b = P.build(s, file, info, a.settings);
  const r = await b.img.toBuffer({ resolveWithObject: true });
  const outH = r.info.pageHeight || r.info.height;
  let shown = r.data, shownMime = b.out.mime;
  if (!b.out.browser) { shown = await s(r.data).png({ compressionLevel: 1 }).toBuffer(); shownMime = "image/png"; }
  // "przed": oryginalne bajty, jeśli przeglądarka je pokaże (do 64 MB), w przeciwnym razie PNG z pierwszej klatki
  let before, beforeMime = F.IN_BROWSER[info.format];
  if (info.format === "heif") beforeMime = "image/avif";
  if (beforeMime && info.size <= 64 * 1048576) before = fs.readFileSync(file);
  else { before = await s(file, { limitInputPixels: P.LIMIT_PIXELS }).rotate().png({ compressionLevel: 1 }).toBuffer(); beforeMime = "image/png"; }
  return {
    ok: true, ms: Date.now() - t0, warnings: b.warnings,
    before: { data: before, mime: beforeMime, size: info.size, width: info.width, height: info.height, label: info.label, pages: info.pages },
    after: { data: shown, mime: shownMime, size: r.info.size, width: r.info.width, height: outH, label: b.out.label, pages: r.info.pages || 1, asPng: !b.out.browser }
  };
}

// konwersja do pliku: zapis do pliku tymczasowego i zamiana nazwy dopiero na końcu (niedokończony plik nie zostaje)
const cancelled = new Set();
async function convert(a) {
  const s = need(), file = String(a.input), out = String(a.output), id = String(a.id);
  const info = await P.probe(s, file);
  if (!info.ok) return { ok: false, error: info.error };
  const b = P.build(s, file, info, a.settings);
  const tmp = path.join(path.dirname(out), "." + path.basename(out) + "." + id + ".part");
  try {
    const r = await b.img.toFile(tmp);
    if (cancelled.has(id)) { rm(tmp); return { ok: false, cancelled: true }; }
    if (fs.existsSync(out) && !a.replace) { rm(tmp); return { ok: false, error: "The output file appeared while converting: " + out }; }
    fs.renameSync(tmp, out);   // przy "zastąp" rename podmienia istniejący plik dopiero po udanym zapisie
    return { ok: true, out, replaced: !!a.replace, size: r.size, width: r.width, height: r.pageHeight || r.height, warnings: b.warnings, srcSize: info.size };
  } catch (e) { rm(tmp); throw e; }
  finally { cancelled.delete(id); }
}
function rm(p) { try { fs.unlinkSync(p); } catch {} }

// miniatura do kolejki (pierwsza klatka, obrócona wg EXIF, najwyżej 96 px)
async function thumb(a) {
  const s = need(), file = String(a.path);
  return s(file, { animated: false, limitInputPixels: P.LIMIT_PIXELS, failOn: "error" }).rotate()
    .resize(96, 96, { fit: "inside", withoutEnlargement: true }).webp({ quality: 70, effort: 1 }).toBuffer();
}

const OPS = {
  caps,
  thumb,
  probe: async a => { const s = need(); const out = []; for (const p of (a.paths || []).slice(0, 5000)) out.push(Object.assign({ path: p }, await P.probe(s, String(p)))); return out; },
  preview,
  convert,
  cancel: async a => { cancelled.add(String(a.id)); return true; }
};

port.on(async m => {
  if (!m || typeof m !== "object") return;
  const fn = OPS[m.op];
  try {
    if (!fn) throw new Error("Unknown operation: " + m.op);
    port.send({ id: m.id, ok: true, value: await fn(m.args || {}) });
  } catch (e) { port.send({ id: m.id, ok: false, err: String(e && e.message || e).split("\n")[0] }); }
});
