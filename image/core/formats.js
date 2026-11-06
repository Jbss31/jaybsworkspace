// Image Converter - formaty: co umiemy czytać i zapisywać, ustawienia domyślne, sprawdzanie ustawień i opcje dla sharp.
// Czysta logika (bez Electrona i bez sharp), do użycia w procesie roboczym i w testach Node.
"use strict";

// rozszerzenia przyjmowane przy dodawaniu plików (także te, których jeszcze nie obsługujemy - dostaną czytelny komunikat)
const IMAGE_EXT = /\.(png|jpe?g|jpe|jfif|webp|avif|gif|bmp|dib|tiff?|ico|cur|svg|psd|psb|heic|heif|hif)$/i;

// formaty wyjściowe; browser = Chromium umie go wyświetlić w podglądzie bez przeliczania
const OUT = {
  png:  { label: "PNG",  ext: "png",  mime: "image/png",  alpha: true,  anim: false, browser: true },
  jpg:  { label: "JPG",  ext: "jpg",  mime: "image/jpeg", alpha: false, anim: false, browser: true },
  webp: { label: "WebP", ext: "webp", mime: "image/webp", alpha: true,  anim: true,  browser: true },
  avif: { label: "AVIF", ext: "avif", mime: "image/avif", alpha: true,  anim: false, browser: true },
  gif:  { label: "GIF",  ext: "gif",  mime: "image/gif",  alpha: true,  anim: true,  browser: true },
  tiff: { label: "TIFF", ext: "tif",  mime: "image/tiff", alpha: true,  anim: false, browser: false },
  bmp:  { label: "BMP",  ext: "bmp",  mime: "image/bmp",  alpha: false, anim: false, browser: true },
  ico:  { label: "ICO",  ext: "ico",  mime: "image/x-icon", alpha: true, anim: false, browser: false }
};
// formaty wyjściowe, które zapisują EXIF / profil kolorów ICC
const EXIF_FORMATS = ["jpg", "png", "webp", "avif"];
const ICC_FORMATS = ["jpg", "png", "webp", "avif", "tiff"];
const OUT_ORDER = ["png", "jpg", "webp", "avif", "gif", "tiff", "bmp", "ico"];

// formaty wejściowe rozpoznane przez sharp (metadata().format) -> typ MIME do podglądu "przed" bez przeliczania
const IN_BROWSER = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml", heif: "image/avif", bmp: "image/bmp" };
const IN_LABEL = { jpeg: "JPG", png: "PNG", webp: "WebP", gif: "GIF", svg: "SVG", tiff: "TIFF", heif: "AVIF", avif: "AVIF", bmp: "BMP", ico: "ICO", psd: "PSD" };
const ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];

const DEFAULTS = {
  format: "webp",
  background: "#ffffff",      // tło w miejscu przezroczystości dla formatów bez kanału alfa
  keepAnimation: true,
  jpg:  { quality: 85, progressive: true, chroma: "4:2:0", mozjpeg: true },
  png:  { level: 6, palette: false, colours: 256 },
  webp: { quality: 80, lossless: false, effort: 4 },
  avif: { quality: 55, lossless: false, effort: 4 },
  gif:  { colours: 256, dither: 1 },
  tiff: { compression: "lzw", quality: 90 },
  ico: { sizes: [16, 24, 32, 48, 64, 128, 256] },   // rozmiary zapisane w jednym pliku ICO (każdy jako PNG)
  // ROZMIAR: mode none | px | percent | long; fit (przy zachowanych proporcjach): fit (zmieść) | fill (wypełnij i przytnij) | pad (dopełnij tłem)
  size: { mode: "none", width: 1920, height: 1080, percent: 50, long: 1920, lock: true, fit: "fit", anchor: "centre", noEnlarge: true, preset: "" },
  // EDYCJA: obrót wg EXIF, obrót 0/90/180/270, odbicia, kadr none | ratio | margins | trim, DPI (0 = bez zmiany)
  edit: { autoRotate: true, rotate: 0, flipH: false, flipV: false, crop: "none", ratioW: 1, ratioH: 1, cropAnchor: "centre", mt: 0, mr: 0, mb: 0, ml: 0, trim: 10, dpi: 0 },
  // METADANE: keep - zachowaj EXIF (aparat, data, autor…); removeGps - przy zachowaniu usuń lokalizację; icc: srgb (przelicz, bez profilu) | srgb-embed (przelicz i dołącz profil sRGB) | keep (zostaw oryginalny profil)
  meta: { keep: false, removeGps: true, icc: "srgb" },
  // ZNAK WODNY: type none | text | image; size - wysokość tekstu w % krótszego boku; imageSize - szerokość logo w % szerokości obrazu;
  // margin - % krótszego boku; position - kotwica albo "tile" (powtarzany na całym obrazie); opacity 0..1
  mark: { type: "none", text: "© ", font: "sans", bold: true, colour: "#ffffff", opacity: 0.5, size: 4, imageSize: 20, position: "bottom-right", margin: 3, shadow: true, image: "" }
};
const MARK_POS = ["top-left", "top", "top-right", "left", "centre", "right", "bottom-left", "bottom", "bottom-right", "tile"];

// położenie kadru / przycięcia: środek, krawędzie, rogi; "attention" = inteligentnie (najciekawszy fragment, tylko przy "wypełnij")
const ANCHORS = ["centre", "top", "bottom", "left", "right", "top-left", "top-right", "bottom-left", "bottom-right", "attention"];

// gotowe rozmiary (sprawdzone 2026-11: Spotify - kwadrat 640–10000 px, sRGB, bez profilu i znacznika obrotu; dystrybutorzy 3000×3000;
// YouTube 1280×720 16:9, plik < 2 MB; Instagram 1080×1080, 1080×1350 (4:5), 1080×1440 (3:4), 1080×1920 (9:16), 1080×566 (1.91:1), profil 320×320)
const SIZE_PRESETS = [
  { id: "cover3000", label: "Cover 3000×3000 (Spotify, distributors)", size: { mode: "px", width: 3000, height: 3000, lock: true, fit: "fill", anchor: "centre", noEnlarge: true } },
  { id: "cover1400", label: "Cover 1400×1400 (podcasts, MP3 tags)", size: { mode: "px", width: 1400, height: 1400, lock: true, fit: "fill", anchor: "centre", noEnlarge: true } },
  { id: "yt", label: "YouTube thumbnail 1280×720 (max 2 MB)", maxBytes: 2000000, maxLabel: "2 MB", size: { mode: "px", width: 1280, height: 720, lock: true, fit: "fill", anchor: "centre", noEnlarge: false } },
  { id: "igsq", label: "Instagram square 1080×1080", size: { mode: "px", width: 1080, height: 1080, lock: true, fit: "fill", anchor: "centre", noEnlarge: false } },
  { id: "igpt", label: "Instagram portrait 1080×1350 (4:5)", size: { mode: "px", width: 1080, height: 1350, lock: true, fit: "fill", anchor: "centre", noEnlarge: false } },
  { id: "ig34", label: "Instagram portrait 1080×1440 (3:4)", size: { mode: "px", width: 1080, height: 1440, lock: true, fit: "fill", anchor: "centre", noEnlarge: false } },
  { id: "igst", label: "Instagram story / reel 1080×1920 (9:16)", size: { mode: "px", width: 1080, height: 1920, lock: true, fit: "fill", anchor: "centre", noEnlarge: false } },
  { id: "igls", label: "Instagram landscape 1080×566", size: { mode: "px", width: 1080, height: 566, lock: true, fit: "fill", anchor: "centre", noEnlarge: false } },
  { id: "avatar", label: "Profile picture 320×320", size: { mode: "px", width: 320, height: 320, lock: true, fit: "fill", anchor: "centre", noEnlarge: false } },
  { id: "fhd", label: "Full HD 1920×1080 (video, Visualizer)", size: { mode: "px", width: 1920, height: 1080, lock: true, fit: "fill", anchor: "centre", noEnlarge: false } },
  { id: "uhd", label: "4K 3840×2160", size: { mode: "px", width: 3840, height: 2160, lock: true, fit: "fill", anchor: "centre", noEnlarge: false } },
  { id: "icon", label: "App icon 1024×1024 (whole picture, padded)", size: { mode: "px", width: 1024, height: 1024, lock: true, fit: "pad", anchor: "centre", noEnlarge: false } },
  { id: "web", label: "Web – long edge 1920 px", size: { mode: "long", long: 1920, noEnlarge: true } },
  { id: "mail", label: "E-mail – long edge 1024 px", size: { mode: "long", long: 1024, noEnlarge: true } }
];

const clampN = (v, a, b, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
const intN = (v, a, b, d) => Math.round(clampN(v, a, b, d));
const bool = (v, d) => typeof v === "boolean" ? v : d;
const pick = (v, list, d) => list.includes(v) ? v : d;
const HEX = /^#[0-9a-f]{6}$/i;

// ustawienia z interfejsu -> poprawne ustawienia (wszystko, co nieznane lub poza zakresem, wraca do domyślnych)
function sanitize(s) {
  s = s && typeof s === "object" ? s : {};
  const D = DEFAULTS, j = s.jpg || {}, p = s.png || {}, w = s.webp || {}, a = s.avif || {}, g = s.gif || {}, t = s.tiff || {};
  const fmt = OUT[s.format] ? s.format : D.format;
  return {
    format: fmt,
    background: typeof s.background === "string" && HEX.test(s.background) ? s.background.toLowerCase() : D.background,
    keepAnimation: bool(s.keepAnimation, D.keepAnimation),
    jpg: { quality: intN(j.quality, 1, 100, D.jpg.quality), progressive: bool(j.progressive, D.jpg.progressive), chroma: pick(j.chroma, ["4:2:0", "4:4:4"], D.jpg.chroma), mozjpeg: bool(j.mozjpeg, D.jpg.mozjpeg) },
    png: { level: intN(p.level, 0, 9, D.png.level), palette: bool(p.palette, D.png.palette), colours: intN(p.colours, 2, 256, D.png.colours) },
    webp: { quality: intN(w.quality, 1, 100, D.webp.quality), lossless: bool(w.lossless, D.webp.lossless), effort: intN(w.effort, 0, 6, D.webp.effort) },
    avif: { quality: intN(a.quality, 1, 100, D.avif.quality), lossless: bool(a.lossless, D.avif.lossless), effort: intN(a.effort, 0, 9, D.avif.effort) },
    gif: { colours: intN(g.colours, 2, 256, D.gif.colours), dither: clampN(g.dither, 0, 1, D.gif.dither) },
    tiff: { compression: pick(t.compression, ["lzw", "deflate", "jpeg", "none"], D.tiff.compression), quality: intN(t.quality, 1, 100, D.tiff.quality) },
    ico: { sizes: (() => { const z = s.ico && Array.isArray(s.ico.sizes) ? ICO_SIZES.filter(n => s.ico.sizes.map(Number).includes(n)) : []; return z.length ? z : D.ico.sizes.slice(); })() },
    size: sanitizeSize(s.size),
    edit: sanitizeEdit(s.edit),
    meta: sanitizeMeta(s.meta),
    mark: sanitizeMark(s.mark)
  };
}
function sanitizeMark(m) {
  m = m && typeof m === "object" ? m : {}; const D = DEFAULTS.mark;
  return {
    type: pick(m.type, ["none", "text", "image"], D.type), text: typeof m.text === "string" ? m.text.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 200) : D.text,
    font: pick(m.font, ["sans", "serif", "mono"], D.font), bold: bool(m.bold, D.bold),
    colour: typeof m.colour === "string" && HEX.test(m.colour) ? m.colour.toLowerCase() : D.colour,
    opacity: clampN(m.opacity, 0.05, 1, D.opacity), size: clampN(m.size, 1, 40, D.size), imageSize: clampN(m.imageSize, 2, 100, D.imageSize),
    position: pick(m.position, MARK_POS, D.position), margin: clampN(m.margin, 0, 30, D.margin), shadow: bool(m.shadow, D.shadow),
    image: typeof m.image === "string" && m.image.length < 1024 && IMAGE_EXT.test(m.image) ? m.image : ""
  };
}
function sanitizeMeta(m) {
  m = m && typeof m === "object" ? m : {}; const D = DEFAULTS.meta;
  return { keep: bool(m.keep, D.keep), removeGps: bool(m.removeGps, D.removeGps), icc: pick(m.icc, ["srgb", "srgb-embed", "keep"], D.icc) };
}
function sanitizeSize(z) {
  z = z && typeof z === "object" ? z : {}; const D = DEFAULTS.size;
  return {
    mode: pick(z.mode, ["none", "px", "percent", "long"], D.mode),
    width: intN(z.width, 0, 30000, D.width), height: intN(z.height, 0, 30000, D.height),   // 0 = automatycznie
    percent: clampN(z.percent, 1, 1000, D.percent), long: intN(z.long, 1, 30000, D.long),
    lock: bool(z.lock, D.lock), fit: pick(z.fit, ["fit", "fill", "pad"], D.fit), anchor: pick(z.anchor, ANCHORS, D.anchor),
    noEnlarge: bool(z.noEnlarge, D.noEnlarge), preset: typeof z.preset === "string" ? z.preset.slice(0, 80) : ""
  };
}
function sanitizeEdit(e) {
  e = e && typeof e === "object" ? e : {}; const D = DEFAULTS.edit;
  return {
    autoRotate: bool(e.autoRotate, D.autoRotate), rotate: pick(Number(e.rotate), [0, 90, 180, 270], D.rotate),
    flipH: bool(e.flipH, D.flipH), flipV: bool(e.flipV, D.flipV),
    crop: pick(e.crop, ["none", "ratio", "margins", "trim"], D.crop),
    ratioW: clampN(e.ratioW, 0.01, 100, D.ratioW), ratioH: clampN(e.ratioH, 0.01, 100, D.ratioH),
    cropAnchor: pick(e.cropAnchor, ANCHORS.filter(a => a !== "attention"), D.cropAnchor),
    mt: clampN(e.mt, 0, 95, 0), mr: clampN(e.mr, 0, 95, 0), mb: clampN(e.mb, 0, 95, 0), ml: clampN(e.ml, 0, 95, 0),
    trim: intN(e.trim, 1, 100, D.trim), dpi: intN(e.dpi, 0, 2400, D.dpi)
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
    case "tiff": {
      const o = S.tiff.compression === "jpeg" ? { compression: "jpeg", quality: S.tiff.quality } : { compression: S.tiff.compression, predictor: S.tiff.compression === "none" ? "none" : "horizontal" };
      if (S.edit && S.edit.dpi) { o.xres = S.edit.dpi / 25.4; o.yres = S.edit.dpi / 25.4; o.resolutionUnit = "inch"; }   // sharp: piksele na mm
      return ["tiff", o];
    }
    case "bmp": return ["raw", {}];                                   // BMP zapisuje core/codecs/bmp.js
    case "ico": return ["png", { compressionLevel: 6 }];            // obraz wzorcowy; rozmiary i plik ICO - core/codecs/ico.js
    default: throw new Error("Unknown output format: " + S.format);
  }
}

// komunikat dla plików, których nie obsługujemy z samego rozszerzenia; null = próbujemy normalnie (decyduje zawartość pliku)
function unsupportedByExt(p) { return null; }
const HEIC_MSG = "HEIC photos (iPhone) are not supported. On the iPhone: Settings → Camera → Formats → Most Compatible saves JPG instead.";

module.exports = { IMAGE_EXT, OUT, OUT_ORDER, EXIF_FORMATS, ICC_FORMATS, IN_BROWSER, IN_LABEL, ICO_SIZES, DEFAULTS, ANCHORS, SIZE_PRESETS, sanitize, sanitizeSize, sanitizeEdit, sanitizeMeta, sanitizeMark, MARK_POS, sharpOutput, unsupportedByExt, HEIC_MSG };
