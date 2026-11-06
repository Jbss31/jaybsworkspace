// Image Converter - ICO (ikony Windows): odczyt (największy obrazek; PNG albo DIB z maską AND) i zapis wielu rozmiarów
// w jednym pliku (każdy rozmiar jako PNG - obsługiwane przez Windows od Vista, przeglądarki i edytory).
"use strict";
const BMP = require("./bmp");
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4E, 0x47]);

function entries(buf) {
  if (buf.length < 6 || buf.readUInt16LE(0) !== 0 || ![1, 2].includes(buf.readUInt16LE(2))) throw new Error("Not an ICO file");
  const n = buf.readUInt16LE(4), list = [];
  for (let i = 0; i < n && 6 + i * 16 + 16 <= buf.length; i++) {
    const p = 6 + i * 16, size = buf.readUInt32LE(p + 8), off = buf.readUInt32LE(p + 12);
    if (off + size > buf.length || size < 8) continue;
    const png = buf.subarray(off, off + 4).equals(PNG_SIG);
    let w = buf[p] || 256, h = buf[p + 1] || 256;
    if (png && size >= 24) { w = buf.readUInt32BE(off + 16); h = buf.readUInt32BE(off + 20); }
    list.push({ w, h, bpp: buf.readUInt16LE(p + 6) || 32, size, off, png });
  }
  if (!list.length) throw new Error("The ICO file contains no images");
  return list;
}
const best = list => list.slice().sort((a, b) => b.w * b.h - a.w * a.h || b.bpp - a.bpp)[0];

function probe(buf) {
  const list = entries(buf), b = best(list);
  return { width: b.w, height: b.h, hasAlpha: true, sizes: [...new Set(list.map(e => e.w))].sort((x, y) => x - y) };
}

// zwraca {png: Buffer} albo {width, height, channels:4, data}
function decode(buf) {
  const e = best(entries(buf));
  if (e.png) return { png: buf.subarray(e.off, e.off + e.size) };
  const img = BMP.readDIB(buf, e.off, { icon: true });
  // maska AND (1 bit na piksel) - przezroczystość dla obrazków bez kanału alfa
  if (img.bpp < 32 || !img.hasAlpha) {
    const ms = ((img.width + 31) >> 5) << 2, mOff = img.end;
    if (mOff + ms * img.height <= buf.length + ms) {
      for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
        const bit = (buf[mOff + (img.height - 1 - y) * ms + (x >> 3)] >> (7 - (x & 7))) & 1;
        img.data[(y * img.width + x) * 4 + 3] = bit ? 0 : 255;
      }
    } else for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
  }
  return img;
}

// images: [{size, png: Buffer}] -> plik ICO
function encode(images) {
  images = images.slice().sort((a, b) => a.size - b.size);
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4);
  let off = head.length;
  images.forEach((im, i) => {
    const p = 6 + i * 16;
    head[p] = im.size >= 256 ? 0 : im.size; head[p + 1] = im.size >= 256 ? 0 : im.size;
    head[p + 2] = 0; head[p + 3] = 0; head.writeUInt16LE(1, p + 4); head.writeUInt16LE(32, p + 6);
    head.writeUInt32LE(im.png.length, p + 8); head.writeUInt32LE(off, p + 12); off += im.png.length;
  });
  return Buffer.concat([head, ...images.map(i => i.png)]);
}

const ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
module.exports = { probe, decode, encode, entries, ICO_SIZES };
