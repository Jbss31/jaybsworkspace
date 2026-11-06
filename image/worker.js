// Image Converter - proces roboczy w tle (Electron utilityProcess; w testach zwykły proces Node przez child_process.fork).
// Tu działa sharp (libvips) - ciężka praca nie blokuje okna programu, a uszkodzony plik nie wywraca całej aplikacji.
// Wiadomości: {id, op, args} -> {id, ok, value} albo {id, ok:false, err}.
"use strict";
const fs = require("fs");
const path = require("path");
const P = require("./core/pipeline");
const F = require("./core/formats");
const MK = require("./core/mark");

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

// ---------- podgląd (szybki) ----------
// Obraz w rozmiarze ekranu (najwyżej PREVIEW_EDGE px) i z niższym wysiłkiem kodowania - wygląd jak w wyniku, czas ułamek sekundy.
// Rozmiar pliku liczy osobno "estimate" (w tle), a fragment w pełnej rozdzielczości do zoomu 100% - "region".
const PREVIEW_EDGE = 1600;
async function preview(a) {
  const s = need(), file = String(a.path), t0 = Date.now();
  const info = await P.probe(s, file);
  if (!info.ok) return { ok: false, error: info.error };
  const edge = Math.max(256, Math.min(4096, Number(a.edge) || PREVIEW_EDGE));
  const b = await P.build(s, file, info, a.settings, { maxEdge: edge, fast: true });
  // "przed": oryginalne bajty, gdy nic się nie zmienia w geometrii i przeglądarka je pokaże; inaczej ta sama geometria jako PNG
  let before, beforeMime = F.IN_BROWSER[info.format];
  const sameGeo = b.plan.identity && !b.plan.trim;
  if (info.format === "heif") beforeMime = "image/avif";
  if (sameGeo && beforeMime && info.size <= 32 * 1048576) before = fs.readFileSync(file);
  else { const bb = await P.build(s, file, info, a.settings, { lossless: true, maxEdge: edge, noMark: true }); before = await bb.img.toBuffer(); beforeMime = "image/png"; }
  // "po": formaty bezstratne wyglądają dokładnie jak "przed" - nie kodujemy (oszczędza sekundy przy AVIF/WebP bezstratnym)
  let after, afterMime = b.out.mime, w, h, pages = 1, same = false;
  if (P.isLossless(b.S) && !b.animated && !(b.out.alpha === false)) {
    const marked = MK.active(b.S.mark);   // ze znakiem wodnym "po" różni się od "przed" - budujemy osobno
    const bb = sameGeo || marked ? await P.build(s, file, info, a.settings, { lossless: true, maxEdge: edge }) : null;
    after = bb ? await bb.img.toBuffer() : before; afterMime = "image/png"; same = !marked;
    const m = await s(after).metadata(); w = m.width; h = m.height;
  } else {
    const r = await b.img.toBuffer({ resolveWithObject: true });
    after = r.data; w = r.info.width; h = r.info.pageHeight || r.info.height; pages = r.info.pages || 1;
    if (b.post === "bmp") { after = await s(r.data, { raw: { width: r.info.width, height: r.info.height, channels: r.info.channels } }).png({ compressionLevel: 1 }).toBuffer(); afterMime = "image/png"; }
    else if (!b.out.browser) { after = await s(r.data).png({ compressionLevel: 1 }).toBuffer(); afterMime = "image/png"; }
  }
  const fullW = b.full.w || Math.round(w / b.k), fullH = b.full.h || Math.round(h / b.k);
  return {
    ok: true, ms: Date.now() - t0, warnings: b.warnings.concat(P.sizeWarnings(b, fullW, fullH)), geometry: !sameGeo, lossless: same,
    scale: w / fullW,
    before: { data: before, mime: beforeMime, size: info.size, width: info.width, height: info.height, label: info.label, pages: info.pages },
    after: { data: after, mime: afterMime, width: w, height: h, fullW, fullH, label: b.out.label, pages, asPng: !b.out.browser }
  };
}

// ---------- pamięć pełnej geometrii (surowe piksele) do próbek rozmiaru i fragmentów 100% ----------
const geoCache = new Map();   // klucz -> Promise<{data, info, b}>; najwyżej 2 obrazy (pamięć)
function geoKey(file, S) {
  let mt = 0; try { mt = fs.statSync(file).mtimeMs; } catch {}
  const g = { edit: Object.assign({}, S.edit, { dpi: 0 }), size: S.size, mark: MK.active(S.mark) ? S.mark : null };
  return file + "|" + mt + "|" + JSON.stringify(g);
}
async function fullGeometry(s, file, info, S) {
  const key = geoKey(file, S);
  if (geoCache.has(key)) { const v = geoCache.get(key); geoCache.delete(key); geoCache.set(key, v); return v; }
  const p = (async () => {
    const b = await P.build(s, file, info, S, { geometry: true });
    const r = await b.img.raw().toBuffer({ resolveWithObject: true });
    const g = { data: r.data, info: r.info, b, plain: r.data };
    // znak wodny także w pełnej rozdzielczości (fragment 100% "po" i próbki do szacunku rozmiaru); "plain" = bez znaku ("przed")
    if (MK.active(b.S.mark)) {
      const L = await MK.layers(s, b.S.mark, r.info.width, r.info.height, 1, r.info.height);
      if (L.layers.length) {
        const m = await s(r.data, { raw: { width: r.info.width, height: r.info.height, channels: r.info.channels } }).composite(L.layers).raw().toBuffer({ resolveWithObject: true });
        if (m.info.width === r.info.width && m.info.height === r.info.height) { g.data = m.data; g.info = m.info; }
      }
    }
    return g;
  })();
  geoCache.set(key, p); p.catch(() => geoCache.delete(key));
  while (geoCache.size > 2) geoCache.delete(geoCache.keys().next().value);
  return p;
}
// zakodowanie surowego fragmentu tak jak w wyniku (tło dla formatów bez alfy, DPI pomijamy)
function encodeRaw(s, raw, rinfo, S, rect, fast) {
  const out = F.OUT[S.format];
  let img = s(raw, { raw: { width: rinfo.width, height: rinfo.height, channels: rinfo.channels } });
  if (rect) img = img.extract(rect);
  if (!out.alpha && rinfo.channels === 4) img = img.flatten({ background: S.background });
  const [fmt, opts] = F.sharpOutput(fast ? P.fastSettings(S) : S);
  return img.toFormat(fmt, opts).toBuffer();
}

// ---------- rozmiar pliku: dokładnie (gdy szybko) albo szacunek z próbek pełnej rozdzielczości ----------
// przybliżony czas kodowania w sekundach na megapiksel (zmierzone 2026-11-06 na PRAWDZIWYM zdjęciu, sharp 0.35, 2 rdzenie:
// AVIF stratny e4 5,9 / e6 17,6 / e9 61; bezstratny e4 8,6 / e6 21,8 / e9 77 s/MP; WebP bezstratny e4 1,1 s/MP)
function costPerMP(S) {
  switch (S.format) {
    case "avif": return S.avif.lossless ? 1.5 * Math.pow(1.55, S.avif.effort) : 0.6 * Math.pow(1.68, S.avif.effort);
    case "webp": return S.webp.lossless ? 0.3 + 0.25 * S.webp.effort : 0.08 + 0.03 * S.webp.effort;
    case "png": return 0.05 + 0.04 * S.png.level + (S.png.palette ? 0.4 : 0);
    case "gif": return 0.5;
    default: return 0.08;
  }
}
const EXACT_SECONDS = 1.5;
async function estimate(a) {
  const s = need(), file = String(a.path), t0 = Date.now();
  const info = await P.probe(s, file);
  if (!info.ok) return { ok: false, error: info.error };
  const S = F.sanitize(a.settings);
  const g = (await P.build(s, file, info, S, { geometry: true })).plan;   // tylko plan (bez liczenia pikseli)
  const mp = (g.outW || info.width) * (g.outH || info.height) * Math.max(1, info.pages || 1) / 1e6;
  const anim = info.pages > 1 && S.keepAnimation && F.OUT[S.format].anim;
  const huge = (g.outW || info.width) * (g.outH || info.height) > 50e6;   // > 50 MP: bez kopii surowych pikseli w pamięci
  if (anim || huge || S.format === "bmp" || S.format === "ico" || mp * costPerMP(S) / 2 <= EXACT_SECONDS) {
    const b = await P.build(s, file, info, S);
    const r = await b.img.toBuffer({ resolveWithObject: true });
    const fin = await P.post(s, b, r);
    return { ok: true, exact: true, size: fin.data.length, width: fin.width, height: fin.height, warnings: fin.warnings, ms: Date.now() - t0 };
  }
  // wolne ustawienia: CAŁY obraz kodowany z najniższym wysiłkiem (szybko, uwzględnia całą treść - gładkie tło i szczegóły),
  // a przelicznik "wysiłek użytkownika / najniższy" z 9 próbek 192×192 rozłożonych siatką. Próbki z wysiłkiem najwyżej 6:
  // pomiar 2026-11-06 na prawdziwych zdjęciach - wysiłek 7–9 zmienia rozmiar o ≤ 2,5% (czasem plik jest większy), a trwa 3–4× dłużej.
  // Dokładność metody (test na 4 zdjęciach): ±5% (stara metoda z 6 próbek: do -51% przy gładkim tle).
  const G = await fullGeometry(s, file, info, S), W = G.info.width, H = G.info.height;
  const S0 = JSON.parse(JSON.stringify(S)), Sx = JSON.parse(JSON.stringify(S));
  if (S.format === "avif") { S0.avif.effort = 0; Sx.avif.effort = Math.min(S.avif.effort, S.avif.lossless ? 4 : 6); }   // bezstratny: e4 ≈ e6 (±3%)
  if (S.format === "webp") { S0.webp.effort = 0; Sx.webp.effort = Math.min(S.webp.effort, 6); }
  if (S.format === "png") { S0.png.level = Math.min(S.png.level, 1); }
  const full0 = (await encodeRaw(s, G.data, G.info, S0, null, false)).length;
  let bx = 0, b0 = 0;
  const T = 192, tw = Math.min(T, W), th = Math.min(T, H);
  for (let jy = 0; jy < 3; jy++) for (let ix = 0; ix < 3; ix++) {
    const r = { left: Math.round((W - tw) * (ix + 0.5) / 3), top: Math.round((H - th) * (jy + 0.5) / 3), width: tw, height: th };
    bx += (await encodeRaw(s, G.data, G.info, Sx, r, false)).length; b0 += (await encodeRaw(s, G.data, G.info, S0, r, false)).length;
  }
  let size = full0 * (b0 ? bx / b0 : 1);
  if (S.edit.dpi && (S.format === "jpg" || S.format === "png")) size += 18;
  return { ok: true, exact: false, size: Math.round(size), width: W, height: H, warnings: G.b.warnings.concat(P.sizeWarnings(G.b, W, H)), ms: Date.now() - t0 };
}

// ---------- fragment w pełnej rozdzielczości (zoom 100% i więcej) ----------
async function region(a) {
  const s = need(), file = String(a.path), t0 = Date.now();
  const info = await P.probe(s, file);
  if (!info.ok) return { ok: false, error: info.error };
  const S = F.sanitize(a.settings);
  const pl = (await P.build(s, file, info, S, { geometry: true })).plan;
  if ((pl.outW || info.width) * (pl.outH || info.height) > 50e6) return { ok: false, error: "too big" };
  const G = await fullGeometry(s, file, info, S), W = G.info.width, H = G.info.height;
  const q = a.rect || {};
  const x = Math.max(0, Math.min(W - 1, Math.floor(+q.x || 0))), y = Math.max(0, Math.min(H - 1, Math.floor(+q.y || 0)));
  const rect = { left: x, top: y, width: Math.max(1, Math.min(W - x, Math.ceil(+q.w || 1), 2400)), height: Math.max(1, Math.min(H - y, Math.ceil(+q.h || 1), 1600)) };
  const before = await s(G.plain, { raw: { width: W, height: H, channels: G.plain.length / (W * H) } }).extract(rect).png({ compressionLevel: 1 }).toBuffer();
  let after, mime = F.OUT[S.format].mime;
  if (P.isLossless(S) && F.OUT[S.format].alpha || S.format === "bmp") {   // bezstratnie: "po" = te same piksele (ze znakiem wodnym; BMP bez przezroczystości)
    if (S.format !== "bmp" && G.data === G.plain) after = before;
    else { let im = s(G.data, { raw: { width: W, height: H, channels: G.info.channels } }).extract(rect); if (S.format === "bmp") im = im.flatten({ background: S.background }); after = await im.png({ compressionLevel: 1 }).toBuffer(); }
    mime = "image/png";
  }
  else { after = await encodeRaw(s, G.data, G.info, S, rect, true); if (!F.OUT[S.format].browser) { after = await s(after).png({ compressionLevel: 1 }).toBuffer(); mime = "image/png"; } }
  return { ok: true, rect: { x: rect.left, y: rect.top, w: rect.width, h: rect.height }, full: { w: W, h: H }, before, after, mime, ms: Date.now() - t0 };
}

// konwersja do pliku: zapis do pliku tymczasowego i zamiana nazwy dopiero na końcu (niedokończony plik nie zostaje)
const cancelled = new Set();
async function convert(a) {
  const s = need(), file = String(a.input), out = String(a.output), id = String(a.id);
  const info = await P.probe(s, file);
  if (!info.ok) return { ok: false, error: info.error };
  const tmp = path.join(path.dirname(out), "." + path.basename(out) + "." + id + ".part");
  try {
    const b = await P.build(s, file, info, a.settings);
    const r = await b.img.toBuffer({ resolveWithObject: true });
    const fin = await P.post(s, b, r), h = fin.height;
    if (cancelled.has(id)) return { ok: false, cancelled: true };
    await fs.promises.writeFile(tmp, fin.data);
    if (cancelled.has(id)) { rm(tmp); return { ok: false, cancelled: true }; }
    if (fs.existsSync(out) && !a.replace) { rm(tmp); return { ok: false, error: "The output file appeared while converting: " + out }; }
    fs.renameSync(tmp, out);   // przy "zastąp" rename podmienia istniejący plik dopiero po udanym zapisie
    return { ok: true, out, replaced: !!a.replace, size: fin.data.length, width: r.info.width, height: h, warnings: fin.warnings, srcSize: info.size };
  } catch (e) { rm(tmp); throw e; }
  finally { cancelled.delete(id); }
}
function rm(p) { try { fs.unlinkSync(p); } catch {} }

// miniatura do kolejki (pierwsza klatka, obrócona wg EXIF, najwyżej 96 px)
async function thumb(a) {
  const s = need(), file = String(a.path);
  const info = await P.probe(s, file);
  if (!info.ok) throw new Error(info.error);
  return P.openInput(s, file, info, { animated: false, limitInputPixels: P.LIMIT_PIXELS, failOn: "error" }).autoOrient()
    .resize(96, 96, { fit: "inside", withoutEnlargement: true }).webp({ quality: 70, effort: 1 }).toBuffer();
}

const OPS = {
  caps,
  thumb,
  estimate,
  region,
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
