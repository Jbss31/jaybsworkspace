// Image Converter - znak wodny: tekst (rysowany jako SVG przez sharp/librsvg) albo obraz (np. logo PNG z przezroczystością).
// Wynik: lista warstw dla sharp .composite() dla obrazu o wymiarach W×H (przy animacji - każda klatka osobno).
// Rozmiary w % krótszego boku (tekst: wysokość liter, margines) albo szerokości obrazu (logo), więc partia zdjęć
// w różnych rozdzielczościach dostaje znak wodny w tej samej proporcji.
"use strict";
const fs = require("fs");

const FONTS = {
  sans: "Arial, 'Segoe UI', Helvetica, 'DejaVu Sans', 'Liberation Sans', sans-serif",
  serif: "Georgia, 'Times New Roman', 'DejaVu Serif', 'Liberation Serif', serif",
  mono: "Consolas, 'Courier New', 'DejaVu Sans Mono', 'Liberation Mono', monospace"
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
// usunięcie znaków sterujących (poza zwykłymi); tekst w jednej linii
const cleanText = s => String(s || "").replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 200);

function active(M) {
  return !!M && (M.type === "text" && cleanText(M.text).trim() !== "" || M.type === "image" && !!M.image);
}

// położenie prostokąta w×h w obrazie W×H (kotwica jak w kadrowaniu), margines m
function place(anchor, W, H, w, h, m) {
  const ax = /left/.test(anchor) ? 0 : /right/.test(anchor) ? 2 : 1, ay = /^top/.test(anchor) ? 0 : /^bottom/.test(anchor) ? 2 : 1;
  const left = ax === 0 ? m : ax === 2 ? W - w - m : Math.round((W - w) / 2);
  const top = ay === 0 ? m : ay === 2 ? H - h - m : Math.round((H - h) / 2);
  return { left: Math.max(0, Math.min(W - w, left)), top: Math.max(0, Math.min(H - h, top)) };
}

// SVG z napisem w pudełku w×h; tekst wyrównany wg kotwicy (pudełko zawsze ma zapas na różne szerokości liter)
function textSvg(M, w, h, fs, align) {
  const anchor = align === 0 ? "start" : align === 2 ? "end" : "middle";
  const x = align === 0 ? Math.round(fs * 0.15) : align === 2 ? w - Math.round(fs * 0.15) : Math.round(w / 2);
  const y = Math.round(h / 2 + fs * 0.35);
  const style = `font-family="${esc(FONTS[M.font] || FONTS.sans)}" font-size="${fs}"${M.bold ? ' font-weight="bold"' : ""} text-anchor="${anchor}"`;
  const t = esc(cleanText(M.text));
  const sh = M.shadow ? `<filter id="b" x="-10%" y="-50%" width="120%" height="200%"><feGaussianBlur stdDeviation="${Math.max(0.6, fs * 0.04).toFixed(1)}"/></filter>` +
    `<text x="${x + Math.max(1, Math.round(fs * 0.05))}" y="${y + Math.max(1, Math.round(fs * 0.05))}" ${style} fill="#000" fill-opacity="${(M.opacity * 0.7).toFixed(3)}" filter="url(#b)">${t}</text>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${sh}<text x="${x}" y="${y}" ${style} fill="${M.colour}" fill-opacity="${M.opacity.toFixed(3)}">${t}</text></svg>`;
}

// pamięć wczytanego logo (ścieżka + data zmiany)
const logoCache = new Map();
async function logo(sharp, file) {
  let st; try { st = fs.statSync(file); } catch { return null; }
  const key = file + "|" + st.mtimeMs;
  if (logoCache.has(key)) return logoCache.get(key);
  const p = (async () => { const r = await sharp(file, { limitInputPixels: 1e8 }).autoOrient().ensureAlpha().png().toBuffer({ resolveWithObject: true }); return { data: r.data, w: r.info.width, h: r.info.height }; })();
  logoCache.set(key, p); if (logoCache.size > 4) logoCache.delete(logoCache.keys().next().value);
  try { return await p; } catch (e) { logoCache.delete(key); throw e; }
}

// warstwy znaku wodnego dla obrazu W×H; pages/pageH - animacja (warstwa powtarzana na każdej klatce). Zwraca {layers, warnings}.
async function layers(sharp, M, W, H, pages, pageH) {
  const warnings = [];
  if (!active(M) || !(W > 0 && H > 0)) return { layers: [], warnings };
  const fh = pages > 1 && pageH ? pageH : H;            // wysokość jednej klatki
  const short = Math.min(W, fh), m = Math.round(short * M.margin / 100);
  const tile = M.position === "tile";
  let input, w, h;
  if (M.type === "text") {
    const fs = Math.max(6, Math.round(short * M.size / 100));
    const len = [...cleanText(M.text)].length;
    if (tile) {   // kafelek z napisem pod kątem; sharp powtarza go na całym obrazie
      const tw = Math.max(fs * 2, Math.round(len * fs * 0.62 + fs * 3)), th = Math.round(fs * 4);
      const inner = textSvg(M, tw, th, fs, 1).replace(/^<svg[^>]*>|<\/svg>$/g, "");
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${tw}" height="${th}"><g transform="rotate(-25 ${tw / 2} ${th / 2})">${inner}</g></svg>`;
      input = await sharp(Buffer.from(svg)).png().toBuffer();
      return { layers: [{ input, tile: true, top: 0, left: 0 }], warnings };
    }
    const align = /left/.test(M.position) ? 0 : /right/.test(M.position) ? 2 : 1;
    w = Math.max(1, Math.min(W, Math.round(len * fs * 0.75 + fs * 2)));   // zapas na szerokie litery; i tak nie szerzej niż obraz
    h = Math.max(1, Math.min(fh, Math.round(fs * 1.6)));
    input = await sharp(Buffer.from(textSvg(M, w, h, fs, align))).png().toBuffer();
    if (len * fs * 0.5 > W - 2 * m) warnings.push("The watermark text is wider than the picture – make it smaller.");
  } else {
    let L;
    try { L = await logo(sharp, M.image); } catch (e) { L = null; }
    if (!L) { warnings.push("The watermark image cannot be read – the file was saved without a watermark."); return { layers: [], warnings }; }
    w = Math.max(1, Math.round(W * M.imageSize / 100));
    h = Math.max(1, Math.round(w * L.h / L.w));
    const maxW = Math.max(1, W - 2 * m), maxH = Math.max(1, fh - 2 * m);
    if (w > maxW || h > maxH) { const k = Math.min(maxW / w, maxH / h); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k)); }
    // przezroczystość: kanał alfa logo mnożony przez krycie (dest-in z jednolitym kolorem o danej alfie)
    const a = Math.round(255 * M.opacity);
    input = await sharp(L.data).resize(w, h, { fit: "fill" })
      .composite([{ input: Buffer.from([255, 255, 255, a]), raw: { width: 1, height: 1, channels: 4 }, tile: true, blend: "dest-in" }]).png().toBuffer();
    if (tile) return { layers: [{ input: await sharp(input).extend({ top: m, bottom: m, left: m, right: m, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(), tile: true, top: 0, left: 0 }], warnings };
  }
  const p = place(M.position, W, fh, w, h, m);
  const out = [];
  for (let i = 0; i < Math.max(1, pages > 1 ? pages : 1); i++) out.push({ input, top: p.top + i * fh, left: p.left });
  return { layers: out, warnings };
}

module.exports = { layers, active, place, FONTS, cleanText };
