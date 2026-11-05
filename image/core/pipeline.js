// Image Converter - przebieg konwersji jednego obrazu (odczyt -> obrót wg EXIF -> tło dla przezroczystości -> zapis w formacie).
// Biblioteka sharp jest przekazywana z zewnątrz (proces roboczy albo test), dzięki czemu ten plik nie zależy od Electrona.
"use strict";
const fs = require("fs");
const F = require("./formats");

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

// zbudowanie potoku sharp; zwraca też ostrzeżenia, które pokażemy przy pliku
function build(sharp, file, info, Sraw) {
  const S = F.sanitize(Sraw), out = F.OUT[S.format], warnings = [];
  const animIn = info.pages > 1;
  const keepAnim = animIn && S.keepAnimation && out.anim;
  if (animIn && !keepAnim) warnings.push(out.anim ? "Animation off: only the first frame is saved." : F.OUT[S.format].label + " cannot store animation: only the first frame is saved.");
  let img = sharp(file, { animated: keepAnim, limitInputPixels: LIMIT_PIXELS, failOn: "error" });
  img = img.rotate();   // obrót według EXIF (etap d: opcja)
  if (!out.alpha && info.hasAlpha) {
    img = img.flatten({ background: S.background });
    warnings.push("Transparency replaced with the background colour " + S.background + ".");
  }
  const [fmt, opts] = F.sharpOutput(S);
  img = img.toFormat(fmt, opts);
  return { img, S, out, warnings, animated: keepAnim };
}

module.exports = { probe, build, LIMIT_PIXELS };
