// Image Converter - zapis DPI w gotowym pliku bez przenoszenia innych metadanych (EXIF, GPS).
// JPG: pola gęstości w nagłówku JFIF (APP0); PNG: blok pHYs (piksele na metr). TIFF ustawia sharp (opcje xres/yres),
// WebP/AVIF/GIF nie mają miejsca na DPI. Zwraca nowy Buffer albo ten sam, gdy format nie jest obsługiwany.
"use strict";

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

function jpeg(buf, dpi) {
  if (buf[0] !== 0xFF || buf[1] !== 0xD8) return buf;
  const d = Math.max(1, Math.min(65535, Math.round(dpi)));
  // pierwszy segment po SOI: APP0 "JFIF\0"?
  if (buf[2] === 0xFF && buf[3] === 0xE0 && buf.toString("latin1", 6, 11) === "JFIF\0") {
    const out = Buffer.from(buf);
    out[13] = 1;                       // jednostka: piksele na cal
    out.writeUInt16BE(d, 14); out.writeUInt16BE(d, 16);
    return out;
  }
  // brak JFIF: wstawiamy minimalny APP0 zaraz po SOI
  const app0 = Buffer.alloc(18);
  app0.writeUInt16BE(0xFFE0, 0); app0.writeUInt16BE(16, 2); app0.write("JFIF\0", 4, "latin1");
  app0[9] = 1; app0[10] = 1; app0[11] = 1; app0.writeUInt16BE(d, 12); app0.writeUInt16BE(d, 14); app0[16] = 0; app0[17] = 0;
  return Buffer.concat([buf.subarray(0, 2), app0, buf.subarray(2)]);
}

function png(buf, dpi) {
  if (buf.readUInt32BE(0) !== 0x89504E47) return buf;
  const ppm = Math.round(dpi / 0.0254);
  const data = Buffer.alloc(9); data.writeUInt32BE(ppm, 0); data.writeUInt32BE(ppm, 4); data[8] = 1;
  const type = Buffer.from("pHYs", "latin1");
  const chunk = Buffer.alloc(21); chunk.writeUInt32BE(9, 0); type.copy(chunk, 4); data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([type, data])), 17);
  const parts = [buf.subarray(0, 8)];
  let p = 8, inserted = false;
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p), t = buf.toString("latin1", p + 4, p + 8), end = p + 12 + len;
    if (end > buf.length) return buf;                         // uszkodzony plik - nie ruszamy
    if (t === "pHYs") { p = end; continue; }                    // stary pHYs pomijamy
    if (!inserted && t === "IDAT") { parts.push(chunk); inserted = true; }
    parts.push(buf.subarray(p, end)); p = end;
  }
  return inserted ? Buffer.concat(parts) : buf;
}

function setDpi(buf, format, dpi) {
  if (!dpi) return buf;
  if (format === "jpg") return jpeg(buf, dpi);
  if (format === "png") return png(buf, dpi);
  return buf;
}
const DPI_FORMATS = ["jpg", "png", "tiff"];

module.exports = { setDpi, DPI_FORMATS, crc32 };
