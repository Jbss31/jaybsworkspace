// Image Converter - PSD/PSB (Photoshop): odczyt SPŁASZCZONEGO obrazu (sekcja "Image Data" na końcu pliku).
// Photoshop zapisuje ten obraz, gdy przy zapisie jest włączone "Maksymalizuj zgodność" (domyślnie tak; Photopea i Krita też).
// Warstwy i efekty nie są przeliczane. Obsługa: RGB, skala szarości, CMYK (przeliczenie przybliżone, bez profilu), paleta;
// 8 i 16 bitów; kompresja brak/RLE. Wynik: {width, height, channels: 3|4, data, hasAlpha}.
"use strict";

const MAX_PIXELS = 268402689;
const MODES = { 0: "bitmap", 1: "grayscale", 2: "indexed", 3: "rgb", 4: "cmyk", 7: "multichannel", 8: "duotone", 9: "lab" };

function header(buf) {
  if (buf.length < 26 || buf.toString("latin1", 0, 4) !== "8BPS") throw new Error("Not a PSD file");
  const version = buf.readUInt16BE(4);
  if (version !== 1 && version !== 2) throw new Error("Unknown PSD version");
  return { version, channels: buf.readUInt16BE(12), height: buf.readUInt32BE(14), width: buf.readUInt32BE(18), depth: buf.readUInt16BE(22), mode: buf.readUInt16BE(24) };
}

function probe(buf) {
  const h = header(buf);
  return { width: h.width, height: h.height, hasAlpha: false, mode: MODES[h.mode] || String(h.mode), depth: h.depth, psb: h.version === 2 };
}

function decode(buf) {
  const H = header(buf), W = H.width, Ht = H.height, psb = H.version === 2;
  if (!(W > 0 && Ht > 0) || W * Ht > MAX_PIXELS) throw new Error("Bad PSD size");
  if (H.depth !== 8 && H.depth !== 16) throw new Error("PSD with " + H.depth + "-bit colour is not supported (only 8 and 16 bit).");
  if (![1, 2, 3, 4].includes(H.mode)) throw new Error("PSD colour mode “" + (MODES[H.mode] || H.mode) + "” is not supported (RGB, grayscale, CMYK, indexed are).");
  let p = 26;
  const cmLen = buf.readUInt32BE(p); const cmData = buf.subarray(p + 4, p + 4 + cmLen); p += 4 + cmLen;   // paleta (tryb indeksowany)
  p += 4 + buf.readUInt32BE(p);                                                                               // zasoby obrazu
  // warstwy: ujemna liczba warstw = pierwszy dodatkowy kanał spłaszczonego obrazu to przezroczystość
  let mergedAlpha = false;
  const lmLen = psb ? Number(buf.readBigUInt64BE(p)) : buf.readUInt32BE(p), lmStart = p + (psb ? 8 : 4);
  if (lmLen >= (psb ? 10 : 6)) { const liLen = psb ? Number(buf.readBigUInt64BE(lmStart)) : buf.readUInt32BE(lmStart); if (liLen >= 2) mergedAlpha = buf.readInt16BE(lmStart + (psb ? 8 : 4)) < 0; }
  p = lmStart + lmLen;
  if (p + 2 > buf.length) throw new Error("The PSD file has no flattened image (save it with “Maximize compatibility” on).");
  const comp = buf.readUInt16BE(p); p += 2;
  const bpc = H.depth / 8, rowBytes = W * bpc, plane = rowBytes * Ht;
  const base = H.mode === 1 || H.mode === 2 ? 1 : H.mode === 4 ? 4 : 3;
  const useCh = Math.min(H.channels, base + (H.channels > base ? 1 : 0));
  const planes = [];
  if (comp === 0) {
    for (let c = 0; c < useCh; c++) { const s = p + c * plane; if (s + plane > buf.length) throw new Error("The PSD file is truncated"); planes.push(buf.subarray(s, s + plane)); }
  } else if (comp === 1) {
    const cntSize = psb ? 4 : 2, counts = [];
    for (let i = 0; i < H.channels * Ht; i++) counts.push(psb ? buf.readUInt32BE(p + i * 4) : buf.readUInt16BE(p + i * 2));
    let q = p + H.channels * Ht * cntSize;
    for (let c = 0; c < H.channels; c++) {
      const out = c < useCh ? Buffer.alloc(plane) : null;
      for (let y = 0; y < Ht; y++) {
        const n = counts[c * Ht + y], end = q + n;
        if (out) {
          let o = y * rowBytes, r = q;
          while (r < end && o < (y + 1) * rowBytes) {
            const k = buf[r++];
            if (k < 128) { const len = k + 1; buf.copy(out, o, r, r + len); o += len; r += len; }
            else if (k > 128) { const len = 257 - k; out.fill(buf[r++], o, o + len); o += len; }
          }
        }
        q = end;
      }
      if (out) planes.push(out);
    }
  } else throw new Error("This PSD uses ZIP compression for the flattened image, which is not supported.");
  const get = (c, i) => bpc === 1 ? planes[c][i] : planes[c][i * 2];   // 16 bit -> górny bajt
  const hasAlpha = mergedAlpha && useCh > base;
  const ch = (base === 1 && H.mode !== 2 ? 1 : 3) + (hasAlpha ? 1 : 0), out = Buffer.alloc(W * Ht * ch);
  for (let i = 0, o = 0; i < W * Ht; i++) {
    if (H.mode === 3) { out[o++] = get(0, i); out[o++] = get(1, i); out[o++] = get(2, i); }
    else if (H.mode === 1) out[o++] = get(0, i);
    else if (H.mode === 2) { const k = get(0, i) * 1; out[o++] = cmData[k] || 0; out[o++] = cmData[256 + k] || 0; out[o++] = cmData[512 + k] || 0; }
    else {   // CMYK zapisany odwrotnie (255 = brak farby): przybliżone przeliczenie na RGB
      const c = get(0, i), m = get(1, i), y = get(2, i), k = get(3, i);
      out[o++] = Math.round(c * k / 255); out[o++] = Math.round(m * k / 255); out[o++] = Math.round(y * k / 255);
    }
    if (hasAlpha) out[o++] = get(base, i);
  }
  return { width: W, height: Ht, channels: ch, data: out, hasAlpha, mode: MODES[H.mode], approxColour: H.mode === 4 };
}

module.exports = { probe, decode };
