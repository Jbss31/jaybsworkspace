// Image Converter - BMP (Windows Bitmap): odczyt 1/4/8/16/24/32 bit (BI_RGB, RLE8, RLE4, BITFIELDS) i zapis 24 bit.
// Czysta logika na buforach (bez sharp). Wynik odczytu: {width, height, channels: 4, data (RGBA), hasAlpha}.
// Używany też przez ico.js do obrazków zapisanych w ikonie jako DIB (bez nagłówka pliku "BM").
"use strict";

const MAX_PIXELS = 268402689;

function readDIB(buf, off, opts) {
  opts = opts || {};
  const hsize = buf.readUInt32LE(off);
  let w, h, bpp, comp = 0, used = 0, masks = null;
  if (hsize === 12) { w = buf.readUInt16LE(off + 4); h = buf.readInt16LE(off + 6); bpp = buf.readUInt16LE(off + 10); }
  else if (hsize >= 40) {
    w = buf.readInt32LE(off + 4); h = buf.readInt32LE(off + 8); bpp = buf.readUInt16LE(off + 14);
    comp = buf.readUInt32LE(off + 16); used = buf.readUInt32LE(off + 32);
    if (comp === 3 || comp === 6) {
      const mo = hsize >= 52 ? off + 40 : off + hsize;   // przy nagłówku 40 maski są zaraz za nim
      masks = [buf.readUInt32LE(mo), buf.readUInt32LE(mo + 4), buf.readUInt32LE(mo + 8), (hsize >= 56 || comp === 6) ? buf.readUInt32LE(mo + 12) : 0];
    }
  } else throw new Error("Unsupported BMP header");
  if (opts.icon) h = h / 2;                              // w ikonie wysokość = obraz + maska AND
  const topDown = h < 0; h = Math.abs(h);
  if (!(w > 0 && h > 0) || w * h > MAX_PIXELS) throw new Error("Bad BMP size");
  if (![1, 4, 8, 16, 24, 32].includes(bpp)) throw new Error("Unsupported BMP bit depth: " + bpp);
  // paleta
  const palOff = off + hsize + (masks && hsize === 40 ? (comp === 6 ? 16 : 12) : 0);
  const pe = hsize === 12 ? 3 : 4;
  const ncol = bpp <= 8 ? (used || 1 << bpp) : 0;
  const pal = [];
  for (let i = 0; i < ncol; i++) { const p = palOff + i * pe; if (p + 3 > buf.length) break; pal.push([buf[p + 2], buf[p + 1], buf[p]]); }
  const dataOff = opts.dataOff != null ? opts.dataOff : palOff + ncol * pe;
  const out = Buffer.alloc(w * h * 4);
  const put = (x, y, r, g, b, a) => { const yy = topDown ? y : h - 1 - y, i = (yy * w + x) * 4; out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a; };
  let alphaSeen = false;
  if (comp === 1 || comp === 2) {                         // RLE8 / RLE4 (zawsze od dołu)
    let p = dataOff, x = 0, y = 0;
    out.fill(0);
    while (p + 1 < buf.length && y < h) {
      const n = buf[p++], c = buf[p++];
      if (n > 0) { for (let k = 0; k < n && x < w; k++, x++) { const idx = comp === 1 ? c : (k & 1 ? c & 15 : c >> 4); const q = pal[idx] || [0, 0, 0]; put(x, y, q[0], q[1], q[2], 255); } }
      else if (c === 0) { x = 0; y++; }
      else if (c === 1) break;
      else if (c === 2) { x += buf[p++]; y += buf[p++]; }
      else {
        for (let k = 0; k < c && x < w; k++, x++) { const idx = comp === 1 ? buf[p + k] : (k & 1 ? buf[p + (k >> 1)] & 15 : buf[p + (k >> 1)] >> 4); const q = pal[idx] || [0, 0, 0]; put(x, y, q[0], q[1], q[2], 255); }
        const bytes = comp === 1 ? c : (c + 1) >> 1; p += bytes + (bytes & 1);
      }
    }
    return { width: w, height: h, channels: 4, data: out, hasAlpha: false, bpp };
  }
  const stride = ((w * bpp + 31) >> 5) << 2;
  if (dataOff + stride * h > buf.length + stride) throw new Error("BMP file is truncated");
  const sh = m => { if (!m) return [0, 0]; let s = 0; while (!((m >>> s) & 1)) s++; let n = 0; while ((m >>> (s + n)) & 1) n++; return [s, n]; };
  const M = masks || (bpp === 16 ? [0x7C00, 0x03E0, 0x001F, 0] : bpp === 32 ? [0xFF0000, 0xFF00, 0xFF, 0xFF000000] : null);
  const S = M ? M.map(sh) : null;
  const ext = (v, i) => { const [s, n] = S[i]; if (!n) return i === 3 ? 255 : 0; const x = (v >>> s) & ((1 << n) - 1); return n >= 8 ? x >> (n - 8) : Math.round(x * 255 / ((1 << n) - 1)); };
  for (let y = 0; y < h; y++) {
    const row = dataOff + y * stride;
    for (let x = 0; x < w; x++) {
      if (bpp <= 8) {
        const bit = x * bpp, byte = buf[row + (bit >> 3)] || 0, idx = bpp === 8 ? byte : (byte >> (8 - bpp - (bit & 7))) & ((1 << bpp) - 1);
        const q = pal[idx] || [0, 0, 0]; put(x, y, q[0], q[1], q[2], 255);
      } else if (bpp === 24) { const p = row + x * 3; put(x, y, buf[p + 2], buf[p + 1], buf[p], 255); }
      else {
        const v = bpp === 16 ? buf.readUInt16LE(row + x * 2) : buf.readUInt32LE(row + x * 4);
        const a = bpp === 32 && (masks ? masks[3] : true) ? ext(v, 3) : 255;
        if (a) alphaSeen = true;
        put(x, y, ext(v, 0), ext(v, 1), ext(v, 2), a);
      }
    }
  }
  // 32 bit bez użytej alfy (wszystkie 0) = obraz nieprzezroczysty
  let hasAlpha = false;
  if (bpp === 32) { if (alphaSeen) hasAlpha = true; else if (!opts.icon) for (let i = 3; i < out.length; i += 4) out[i] = 255; }
  return { width: w, height: h, channels: 4, data: out, hasAlpha, bpp, stride, topDown, end: dataOff + stride * h };
}

function decode(buf) {
  if (buf.length < 26 || buf[0] !== 0x42 || buf[1] !== 0x4D) throw new Error("Not a BMP file");
  const dataOff = buf.readUInt32LE(10);
  return readDIB(buf, 14, { dataOff });
}

// szybki odczyt wymiarów bez dekodowania pikseli
function probe(buf) {
  if (buf.length < 26 || buf[0] !== 0x42 || buf[1] !== 0x4D) throw new Error("Not a BMP file");
  const hs = buf.readUInt32LE(14);
  const w = hs === 12 ? buf.readUInt16LE(18) : buf.readInt32LE(18), h = Math.abs(hs === 12 ? buf.readInt16LE(20) : buf.readInt32LE(22));
  const bpp = hs === 12 ? buf.readUInt16LE(24) : buf.readUInt16LE(28);
  return { width: w, height: h, bpp, hasAlpha: bpp === 32 };
}

// zapis: 24 bit (bez przezroczystości - pipeline wcześniej wypełnia ją kolorem tła); data: surowe piksele 1, 3 lub 4 kanały
function encode(data, w, h, ch) {
  const stride = ((w * 24 + 31) >> 5) << 2, size = 54 + stride * h, out = Buffer.alloc(size);
  out.write("BM", 0, "latin1"); out.writeUInt32LE(size, 2); out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14); out.writeInt32LE(w, 18); out.writeInt32LE(h, 22); out.writeUInt16LE(1, 26); out.writeUInt16LE(24, 28);
  out.writeUInt32LE(stride * h, 34); out.writeInt32LE(2835, 38); out.writeInt32LE(2835, 42);   // 72 DPI
  for (let y = 0; y < h; y++) {
    const row = 54 + (h - 1 - y) * stride;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * ch, p = row + x * 3;
      if (ch < 3) { out[p] = out[p + 1] = out[p + 2] = data[i]; }
      else { out[p] = data[i + 2]; out[p + 1] = data[i + 1]; out[p + 2] = data[i]; }
    }
  }
  return out;
}

module.exports = { decode, probe, encode, readDIB };
