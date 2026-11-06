// Image Converter - przebieg konwersji jednego obrazu: odczyt -> obrót/odbicia (EXIF + użytkownik, core/geometry.js) -> kadr ->
// zmiana rozmiaru -> tło dla przezroczystości -> zapis w formacie -> DPI (core/dpi.js).
// Biblioteka sharp jest przekazywana z zewnątrz (proces roboczy albo test), dzięki czemu ten plik nie zależy od Electrona.
"use strict";
const fs = require("fs");
const F = require("./formats");
const G = require("./geometry");
const DPI = require("./dpi");

const LIMIT_PIXELS = 268402689;   // ok. 16384 × 16384 - ochrona przed "bombami" (domyślna granica sharp)

// opis pliku źródłowego (wymiary po obrocie wg EXIF, klatki animacji, przezroczystość)
async function probe(sharp, file) {
  const msg = F.unsupportedByExt(file);
  if (msg) return { ok: false, error: msg, size: safeSize(file) };
  let m;
  try { m = await sharp(file, { limitInputPixels: LIMIT_PIXELS }).metadata(); }
  catch (e) { return { ok: false, error: "Not a supported image (" + firstLine(e) + ").", size: safeSize(file) }; }
  if (m.format === "heif" && m.compression !== "av1") return { ok: false, error: F.HEIC_MSG, size: safeSize(file) };
  const turned = m.orientation >= 5 && m.orientation <= 8;
  const pages = m.pages || 1;
  const h = pages > 1 && m.pageHeight ? m.pageHeight : m.height;
  return {
    ok: true, format: m.format, label: F.IN_LABEL[m.format] || String(m.format).toUpperCase(),
    width: turned ? h : m.width, height: turned ? m.width : h, pages,
    hasAlpha: !!m.hasAlpha, space: m.space || "", icc: !!m.icc, exif: !!m.exif, orientation: m.orientation || 1,
    density: m.density || null, size: safeSize(file)
  };
}
function safeSize(f) { try { return fs.statSync(f).size; } catch { return 0; } }
function firstLine(e) { return String(e && e.message || e).split("\n")[0].replace(/^Input file /, "").slice(0, 160); }

const hexRgb = h => ({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16), alpha: 1 });

// ustawienia "szybkie" do podglądu: niższy wysiłek kodowania (prawie nie zmienia wyglądu, a bardzo skraca czas)
function fastSettings(S) {
  const f = JSON.parse(JSON.stringify(S));
  f.avif.effort = Math.min(f.avif.effort, 2); f.webp.effort = Math.min(f.webp.effort, 2); f.png.level = Math.min(f.png.level, 1);
  return f;
}
// czy format zapisuje obraz bez strat (wtedy podgląd "po" = "przed", nie trzeba nic kodować)
function isLossless(S) {
  return S.format === "png" && !S.png.palette || S.format === "webp" && S.webp.lossless || S.format === "avif" && S.avif.lossless || S.format === "tiff" && S.tiff.compression !== "jpeg";
}

// zbudowanie potoku sharp (asynchronicznie: przy "przytnij brzegi" potrzebny jest pierwszy przebieg); zwraca też ostrzeżenia.
// Opcje: o.lossless - obraz "przed" do podglądu (ta sama geometria, PNG, przezroczystość zachowana);
// o.maxEdge - ogranicz dłuższy bok wyniku (podgląd w rozmiarze ekranu); o.fast - niższy wysiłek kodowania;
// o.geometry - sama geometria bez tła i formatu (do próbek rozmiaru i fragmentów 100%), zawsze pierwsza klatka.
async function build(sharp, file, info, Sraw, o) {
  o = o || {};
  let S = F.sanitize(o.lossless ? Object.assign({}, Sraw, { format: "png", png: { level: 1, palette: false }, keepAnimation: false }) : Sraw);
  if (o.geometry) S.keepAnimation = false;
  const out = F.OUT[S.format], warnings = [];
  const scale = info.format === "svg" ? G.svgScale(info, S) : 1;
  const g = G.plan(info, S, { scale });
  warnings.push(...g.warnings);
  const animIn = info.pages > 1;
  let keepAnim = animIn && S.keepAnimation && out.anim;
  if (keepAnim && g.animRotate90) { keepAnim = false; warnings.push("Animated images cannot be turned by 90°: only the first frame is saved."); }
  else if (keepAnim && g.trim) { keepAnim = false; warnings.push("Trimming borders works on still images: only the first frame is saved."); }
  else if (animIn && !keepAnim && !o.lossless && !o.geometry) warnings.push(out.anim ? "Animation off: only the first frame is saved." : out.label + " cannot store animation: only the first frame is saved.");
  const inOpts = { animated: keepAnim, limitInputPixels: LIMIT_PIXELS, failOn: "error" };
  if (scale > 1) inOpts.density = 72 * scale;
  let img = sharp(file, inOpts);
  // obrót i odbicia (sharp: odbicie przed obrotem; animację o 180° obracamy dwoma odbiciami)
  if (keepAnim && g.rotate === 180) { if (!g.flop) img = img.flop(); img = img.flip(); }
  else { if (g.flop) img = img.flop(); if (g.rotate) img = img.rotate(g.rotate); }
  if (g.crop) img = img.extract(g.crop);
  let geo = g;
  if (g.trim) {   // pierwszy przebieg: obrót + kadr + przycięcie brzegów -> surowe piksele; rozmiar planujemy od nowa dla przyciętego obrazu
    const r = await img.trim({ threshold: g.trim }).raw().toBuffer({ resolveWithObject: true });
    img = sharp(r.data, { raw: { width: r.info.width, height: r.info.height, channels: r.info.channels } });
    const S0 = Object.assign({}, S, { edit: Object.assign({}, S.edit, { autoRotate: false, rotate: 0, flipH: false, flipV: false, crop: "none" }) });
    geo = G.plan({ width: r.info.width, height: r.info.height, orientation: 1, pages: 1 }, S0);
  }
  let resize = geo.resize;
  const fullW = geo.outW, fullH = geo.outH;   // wymiary pełnego wyniku (pierwsza klatka)
  let k = 1;
  if (o.maxEdge && fullW && fullH && Math.max(fullW, fullH) > o.maxEdge) {
    k = o.maxEdge / Math.max(fullW, fullH);
    const w = Math.max(1, Math.round(fullW * k)), h = Math.max(1, Math.round(fullH * k));
    resize = resize && (resize.fit === "cover" || resize.fit === "contain") ? Object.assign({}, resize, { width: w, height: h, withoutEnlargement: false }) : { width: w, height: h, fit: "fill" };
  }
  if (resize) {
    const ro = Object.assign({}, resize); delete ro.pad;
    if (ro.position === "attention") ro.position = sharp.strategy.attention;
    if (resize.pad) ro.background = out.alpha || o.geometry ? { r: 0, g: 0, b: 0, alpha: 0 } : hexRgb(S.background);
    img = img.resize(ro);
  }
  const res = { S, out, warnings, animated: keepAnim, plan: geo, full: { w: fullW, h: fullH }, k };
  if (o.geometry) { res.img = img; return res; }
  if (!out.alpha && (info.hasAlpha || (resize && resize.pad))) {
    img = img.flatten({ background: S.background });
    if (info.hasAlpha && !o.lossless) warnings.push("Transparency replaced with the background colour " + S.background + ".");
  }
  if (S.edit.dpi && !DPI.DPI_FORMATS.includes(S.format) && !o.lossless) warnings.push(out.label + " does not store DPI – the DPI setting is ignored.");
  const [fmt, opts] = F.sharpOutput(o.fast ? fastSettings(S) : S);
  res.img = img.toFormat(fmt, opts);
  return res;
}

// ostrzeżenie, gdy "nie powiększaj" zatrzymało zmianę rozmiaru (w, h = wymiary pełnego wyniku)
function sizeWarnings(b, w, h) {
  const S = b.S, t = b.plan.target, out = [];
  if (t && S.size.noEnlarge && w && h) {
    if (t.exact && (w < t.width || h < t.height) || t.long && Math.max(w, h) < t.long || !t.exact && !t.long && (t.width && w < t.width || t.height && h < t.height))
      out.push("The image is smaller than the target size and was not enlarged (“Don't enlarge” is on).");
  }
  return out;
}

// po zakodowaniu: DPI w pliku i ostrzeżenie, gdy "nie powiększaj" zatrzymało zmianę rozmiaru
function finish(b, data, w, h) {
  return { data: DPI.setDpi(data, b.S.format, b.S.edit.dpi), warnings: b.warnings.concat(sizeWarnings(b, w, h)) };
}

module.exports = { probe, build, finish, sizeWarnings, fastSettings, isLossless, hexRgb, LIMIT_PIXELS };
