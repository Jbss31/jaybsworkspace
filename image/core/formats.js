// Image Converter - formaty: co umiemy czytać i zapisywać, ustawienia domyślne, sprawdzanie ustawień i opcje dla sharp.
// Czysta logika (bez Electrona i bez sharp), do użycia w procesie roboczym i w testach Node.
"use strict";

// rozszerzenia przyjmowane przy dodawaniu plików (także te, których jeszcze nie obsługujemy - dostaną czytelny komunikat)
const IMAGE_EXT = /\.(png|jpe?g|jpe|jfif|webp|avif|gif|bmp|dib|tiff?|ico|cur|svg|psd|heic|heif|hif)$/i;

// formaty wyjściowe; browser = Chromium umie go wyświetlić w podglądzie bez przeliczania
const OUT = {
  png:  { label: "PNG",  ext: "png",  mime: "image/png",  alpha: true,  anim: false, browser: true },
  jpg:  { label: "JPG",  ext: "jpg",  mime: "image/jpeg", alpha: false, anim: false, browser: true },
  webp: { label: "WebP", ext: "webp", mime: "image/webp", alpha: true,  anim: true,  browser: true },
  avif: { label: "AVIF", ext: "avif", mime: "image/avif", alpha: true,  anim: false, browser: true },
  gif:  { label: "GIF",  ext: "gif",  mime: "image/gif",  alpha: true,  anim: true,  browser: true },
  tiff: { label: "TIFF", ext: "tif",  mime: "image/tiff", alpha: true,  anim: false, browser: false },
  bmp:  { label: "BMP",  ext: "bmp",  mime: "image/bmp",  alpha: false, anim: false, browser: true, later: "e" },
  ico:  { label: "ICO",  ext: "ico",  mime: "image/x-icon", alpha: true, anim: false, browser: true, later: "e" }
};
const OUT_ORDER = ["png", "jpg", "webp", "avif", "gif", "tiff", "bmp", "ico"];

// formaty wejściowe rozpoznane przez sharp (metadata().format) -> typ MIME do podglądu "przed" bez przeliczania
const IN_BROWSER = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml", heif: "image/avif" };
const IN_LABEL = { jpeg: "JPG", png: "PNG", webp: "WebP", gif: "GIF", svg: "SVG", tiff: "TIFF", heif: "AVIF", avif: "AVIF" };

const DEFAULTS = {
  format: "webp",
  background: "#ffffff",      // tło w miejscu przezroczystości dla formatów bez kanału alfa
  keepAnimation: true,
  jpg:  { quality: 85, progressive: true, chroma: "4:2:0", mozjpeg: true },
  png:  { level: 6, palette: false, colours: 256 },
  webp: { quality: 80, lossless: false, effort: 4 },
  avif: { quality: 55, lossless: false, effort: 4 },
  gif:  { colours: 256, dither: 1 },
  tiff: { compression: "lzw", quality: 90 }
};

const clampN = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
const intN = (v, a, b, d) => Math.round(clampN(v, a, b, d));
const bool = (v, d) => typeof v === "boolean" ? v : d;
const pick = (v, list, d) => list.includes(v) ? v : d;
const HEX = /^#[0-9a-f]{6}$/i;

// ustawienia z interfejsu -> poprawne ustawienia (wszystko, co nieznane lub poza zakresem, wraca do domyślnych)
function sanitize(s) {
  s = s && typeof s === "object" ? s : {};
  const D = DEFAULTS, j = s.jpg || {}, p = s.png || {}, w = s.webp || {}, a = s.avif || {}, g = s.gif || {}, t = s.tiff || {};
  const fmt = OUT[s.format] && !OUT[s.format].later ? s.format : D.format;
  return {
    format: fmt,
    background: typeof s.background === "string" && HEX.test(s.background) ? s.background.toLowerCase() : D.background,
    keepAnimation: bool(s.keepAnimation, D.keepAnimation),
    jpg: { quality: intN(j.quality, 1, 100, D.jpg.quality), progressive: bool(j.progressive, D.jpg.progressive), chroma: pick(j.chroma, ["4:2:0", "4:4:4"], D.jpg.chroma), mozjpeg: bool(j.mozjpeg, D.jpg.mozjpeg) },
    png: { level: intN(p.level, 0, 9, D.png.level), palette: bool(p.palette, D.png.palette), colours: intN(p.colours, 2, 256, D.png.colours) },
    webp: { quality: intN(w.quality, 1, 100, D.webp.quality), lossless: bool(w.lossless, D.webp.lossless), effort: intN(w.effort, 0, 6, D.webp.effort) },
    avif: { quality: intN(a.quality, 1, 100, D.avif.quality), lossless: bool(a.lossless, D.avif.lossless), effort: intN(a.effort, 0, 9, D.avif.effort) },
    gif: { colours: intN(g.colours, 2, 256, D.gif.colours), dither: clampN(g.dither, 0, 1, D.gif.dither) },
    tiff: { compression: pick(t.compression, ["lzw", "deflate", "jpeg", "none"], D.tiff.compression), quality: intN(t.quality, 1, 100, D.tiff.quality) }
  };
}

// ustawienia -> [nazwa formatu w sharp, opcje] (do img.toFormat(...))
function sharpOutput(S) {
  switch (S.format) {
    case "jpg": return ["jpeg", { quality: S.jpg.quality, progressive: S.jpg.progressive, chromaSubsampling: S.jpg.chroma, mozjpeg: S.jpg.mozjpeg }];
    case "png": return ["png", S.png.palette ? { compressionLevel: S.png.level, palette: true, colours: S.png.colours, effort: 7 } : { compressionLevel: S.png.level, adaptiveFiltering: true }];
    case "webp": return ["webp", S.webp.lossless ? { lossless: true, effort: S.webp.effort } : { quality: S.webp.quality, effort: S.webp.effort }];
    case "avif": return ["avif", S.avif.lossless ? { lossless: true, effort: S.avif.effort } : { quality: S.avif.quality, effort: S.avif.effort }];
    case "gif": return ["gif", { colours: S.gif.colours, dither: S.gif.dither, effort: 7 }];
    case "tiff": return ["tiff", S.tiff.compression === "jpeg" ? { compression: "jpeg", quality: S.tiff.quality } : { compression: S.tiff.compression, predictor: S.tiff.compression === "none" ? "none" : "horizontal" }];
    default: throw new Error("Unknown output format: " + S.format);
  }
}

// komunikat dla plików, których (jeszcze) nie obsługujemy; null = próbujemy normalnie
function unsupportedByExt(p) {
  const e = String(p).toLowerCase().split(".").pop();
  if (e === "heic" || e === "heif" || e === "hif") return null; // AVIF bywa zapisany jako .heif - decyduje zawartość pliku
  if (e === "bmp" || e === "dib") return "BMP files arrive in stage e.";
  if (e === "ico" || e === "cur") return "ICO files arrive in stage e.";
  if (e === "psd") return "PSD files arrive in stage e.";
  return null;
}
const HEIC_MSG = "HEIC photos (iPhone) are not supported. On the iPhone: Settings → Camera → Formats → Most Compatible saves JPG instead.";

module.exports = { IMAGE_EXT, OUT, OUT_ORDER, IN_BROWSER, IN_LABEL, DEFAULTS, sanitize, sharpOutput, unsupportedByExt, HEIC_MSG };
