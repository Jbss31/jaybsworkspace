// Image Converter - presety WSZYSTKICH ustawień obrazu (format, jakość, rozmiar, edycja, metadane; własne także znak wodny i wzorzec nazw).
// Czysta logika: wczytywana przez moduł w ramce (jak formats.js). F = image/core/formats.js (przekazywany, bez require).
// Wbudowane presety nie zmieniają znaku wodnego (zostaje ten ustawiony) - opisują cel pliku, nie Twój podpis.
"use strict";

// s: zmiany względem ustawień domyślnych; size: id gotowego rozmiaru z F.SIZE_PRESETS albo obiekt rozmiaru
const BUILTIN = [
  { id: "b-web", label: "Web – light WebP (1920 px)", tip: "WebP quality 80, long edge at most 1920 px, metadata removed, sRGB. Good for websites and sharing.",
    s: { format: "webp", webp: { quality: 80, effort: 4 } }, size: "web" },
  { id: "b-avif", label: "Web – smallest AVIF (1920 px)", tip: "AVIF quality 55, long edge at most 1920 px. About 30–50% smaller than JPG; all current browsers show it.",
    s: { format: "avif", avif: { quality: 55, effort: 4 } }, size: "web" },
  { id: "b-spotify", label: "Spotify / album cover 3000×3000 JPG", tip: "Square 3000×3000 (filled, centre), JPG quality 92, sRGB without a profile, no metadata – what Spotify and distributors ask for.",
    s: { format: "jpg", jpg: { quality: 92, chroma: "4:4:4" } }, size: "cover3000" },
  { id: "b-yt", label: "YouTube thumbnail 1280×720 JPG", tip: "1280×720, JPG quality 88. The size estimate warns when the file is over the 2 MB limit.",
    s: { format: "jpg", jpg: { quality: 88 } }, size: "yt" },
  { id: "b-ig", label: "Instagram portrait 1080×1350 JPG", tip: "1080×1350 (4:5), JPG quality 90, sRGB – Instagram does not compress it again as much.",
    s: { format: "jpg", jpg: { quality: 90 } }, size: "igpt" },
  { id: "b-mail", label: "E-mail – small JPG (1024 px)", tip: "JPG quality 75, long edge at most 1024 px – small attachments.",
    s: { format: "jpg", jpg: { quality: 75 } }, size: "mail" },
  { id: "b-archive", label: "Archive – lossless WebP with metadata", tip: "Lossless WebP (every pixel the same), original size, EXIF and GPS kept, original colour profile kept.",
    s: { format: "webp", webp: { lossless: true, effort: 4 }, meta: { keep: true, removeGps: false, icc: "keep" } } },
  { id: "b-print", label: "Print – TIFF 300 DPI", tip: "TIFF with lossless LZW compression, 300 DPI, original colour profile and metadata kept.",
    s: { format: "tiff", tiff: { compression: "lzw" }, edit: { dpi: 300 }, meta: { keep: true, removeGps: true, icc: "keep" } } },
  { id: "b-viz", label: "Audio Visualizer background 1920×1080 JPG", tip: "1920×1080 (filled, centre), JPG quality 90 – ready to send to the Audio Visualizer (➦ after converting).",
    s: { format: "jpg", jpg: { quality: 90 } }, size: "fhd" },
  { id: "b-tagcover", label: "Cover for MP3/FLAC tags 1400×1400 JPG", tip: "Square 1400×1400, JPG quality 85 (usually 200–600 kB) – a cover for audio tags; send it to the Audio Converter (➦).",
    s: { format: "jpg", jpg: { quality: 85 } }, size: "cover1400" },
  { id: "b-icon", label: "Windows icon ICO (16–256)", tip: "ICO file with sizes 16, 24, 32, 48, 64, 128 and 256 – for programs and shortcuts.",
    s: { format: "ico", ico: { sizes: [16, 24, 32, 48, 64, 128, 256] } } },
  { id: "b-favicon", label: "Favicon ICO (16, 32, 48)", tip: "Small ICO for a website tab (favicon.ico).",
    s: { format: "ico", ico: { sizes: [16, 32, 48] } } }
];

const isObj = v => v && typeof v === "object" && !Array.isArray(v);
function merge(a, b) { const o = Object.assign({}, a); for (const k of Object.keys(b || {})) o[k] = isObj(b[k]) && isObj(a[k]) ? merge(a[k], b[k]) : b[k]; return o; }
const clone = v => JSON.parse(JSON.stringify(v));

// pełne ustawienia z presetu wbudowanego; cur - obecne ustawienia (z nich zostaje znak wodny)
function fromBuiltin(F, p, cur) {
  let s = merge(clone(F.DEFAULTS), p.s || {});
  if (p.size) { const z = F.SIZE_PRESETS.find(x => x.id === p.size); if (z) s.size = merge(s.size, Object.assign({}, z.size, { preset: z.id })); }
  if (cur && cur.mark) s.mark = clone(cur.mark);
  return F.sanitize(s);
}
// porównanie ustawień (czy wybrany preset został zmieniony); wbudowane: bez znaku wodnego
function sameSettings(F, a, b, ignoreMark) {
  const x = F.sanitize(a), y = F.sanitize(b);
  if (ignoreMark) { delete x.mark; delete y.mark; }
  return JSON.stringify(x) === JSON.stringify(y);
}
// własne presety z localStorage: [{id, name, s, pattern}]
function sanitizeUser(F, list) {
  if (!Array.isArray(list)) return [];
  const out = [], ids = new Set();
  for (const p of list.slice(0, 100)) {
    if (!p || typeof p !== "object" || typeof p.name !== "string" || !p.name.trim()) continue;
    const id = typeof p.id === "string" && /^u[\w-]{1,40}$/.test(p.id) && !ids.has(p.id) ? p.id : "u" + Math.random().toString(36).slice(2, 10);
    ids.add(id);
    out.push({ id, name: p.name.trim().slice(0, 60), s: F.sanitize(p.s), pattern: typeof p.pattern === "string" ? p.pattern.slice(0, 120) : null });
  }
  return out;
}

module.exports = { BUILTIN, fromBuiltin, sameSettings, sanitizeUser, merge };
