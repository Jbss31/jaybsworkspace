// Image Converter - poprawki metadanych w GOTOWYM pliku (po zakodowaniu przez sharp), bez zmiany długości danych.
// Powód: sharp przy zachowaniu EXIF zostawia stary znacznik orientacji (np. 6 = "obróć o 90°"), choć obraz już obróciliśmy,
// a GPS da się usunąć tylko razem z całym EXIF. Tu: Orientation = 1 i opcjonalnie wyczyszczenie lokalizacji GPS.
// Bloki EXIF (struktura TIFF): JPEG APP1 / WebP chunk "EXIF" / AVIF - po "Exif\0\0"; PNG - chunk eXIf (trzeba poprawić CRC); TIFF - cały plik.
// Do tego: odczyt z bloku EXIF źródła, czy ma GPS, i nazwa profilu kolorów ICC (do opisu w zakładce METADANE).
"use strict";
const { crc32 } = require("./dpi");

const SIG = ["Exif\0\0II*\0", "Exif\0\0MM\0*"].map(s => Buffer.from(s, "latin1"));
const TYPE_SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8, 13: 4 };

// czytnik/zapisywacz struktury TIFF zaczynającej się w buf[base] (przesunięcia liczone od base)
function tiffAt(buf, base, end) {
  if (base < 0 || base + 8 > end || end > buf.length) return null;
  const le = buf[base] === 0x49 && buf[base + 1] === 0x49, be = buf[base] === 0x4D && buf[base + 1] === 0x4D;
  if (!le && !be) return null;
  const u16 = o => le ? buf.readUInt16LE(base + o) : buf.readUInt16BE(base + o);
  const u32 = o => le ? buf.readUInt32LE(base + o) : buf.readUInt32BE(base + o);
  const w16 = (o, v) => le ? buf.writeUInt16LE(v, base + o) : buf.writeUInt16BE(v, base + o);
  const w32 = (o, v) => le ? buf.writeUInt32LE(v, base + o) : buf.writeUInt32BE(v, base + o);
  const zero = (o, n) => buf.fill(0, base + o, base + o + n);
  if (u16(2) !== 42) return null;
  const len = end - base;
  const ifd = o => {
    if (!(o >= 8 && o + 2 <= len)) return null;
    const n = u16(o);
    if (n > 1000 || o + 2 + n * 12 + 4 > len) return null;
    const list = [];
    for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; list.push({ at: e, tag: u16(e), type: u16(e + 2), count: u32(e + 4), value: u32(e + 8) }); }
    return { at: o, n, list, next: u32(o + 2 + n * 12) };
  };
  return { u16, u32, w16, w32, zero, ifd, len, ifd0: u32(4) };
}

// miejsca bloków EXIF w pliku danego formatu: [{base, end, png: {at, len}}]
function blocks(buf, format) {
  const out = [];
  if (format === "png") {
    for (let p = 8; p + 12 <= buf.length;) {
      const len = buf.readUInt32BE(p), type = buf.toString("latin1", p + 4, p + 8);
      if (p + 12 + len > buf.length) break;
      if (type === "eXIf") out.push({ base: p + 8, end: p + 8 + len, png: { at: p, len } });
      if (type === "IEND") break;
      p += 12 + len;
    }
    return out;
  }
  if (format === "tiff") return [{ base: 0, end: buf.length }];
  // JPEG, WebP, AVIF: podpis "Exif\0\0" + nagłówek TIFF
  for (const s of SIG) {
    let i = buf.indexOf(s, 0);
    while (i >= 0) {
      let end = -1;
      if (format === "jpeg" && i >= 4 && buf[i - 4] === 0xFF && buf[i - 3] === 0xE1) end = i - 2 + buf.readUInt16BE(i - 2);
      else if (format === "webp" && i >= 8 && buf.toString("latin1", i - 8, i - 4) === "EXIF") end = i + buf.readUInt32LE(i - 4);
      else if (format === "avif" || format === "heif") end = buf.length;
      if (end > i) { out.push({ base: i + 6, end: Math.min(end, buf.length) }); break; }
      i = buf.indexOf(s, i + 1);
    }
  }
  return out;
}

// wyczyszczenie katalogu GPS: dane wartości (poza wpisami) i wpisy zerowane, liczba wpisów = 0
function clearIfd(t, off) {
  const d = t.ifd(off);
  if (!d || !d.n) return false;
  for (const e of d.list) {
    const sz = (TYPE_SIZE[e.type] || 1) * e.count;
    if (sz > 4 && e.value >= 8 && e.value + sz <= t.len) t.zero(e.value, sz);
  }
  t.zero(d.at + 2, d.n * 12);
  t.w16(d.at, 0); t.w32(d.at + 2, 0);
  return true;
}

// poprawka jednego bloku: orientacja -> 1, GPS -> pusty katalog. Zwraca, co zmieniono.
function patchBlock(buf, b, o) {
  const t = tiffAt(buf, b.base, b.end), res = { orientation: false, gps: false, dpi: false };
  if (!t) return res;
  const seen = new Set();
  const walk = (off, depth) => {
    if (depth > 3 || seen.has(off)) return;
    seen.add(off);
    const d = t.ifd(off);
    if (!d) return;
    for (const e of d.list) {
      if (e.tag === 0x0112 && e.type === 3 && o.orientation) { if (t.u16(e.at + 8) !== 1) { t.w16(e.at + 8, 1); res.orientation = true; } }
      else if (e.tag === 0x8825 && o.removeGps) { if (clearIfd(t, e.value)) res.gps = true; }
      else if ((e.tag === 0x011A || e.tag === 0x011B) && e.type === 5 && o.dpi && e.value + 8 <= t.len) { t.w32(e.value, Math.round(o.dpi)); t.w32(e.value + 4, 1); res.dpi = true; }
      else if (e.tag === 0x0128 && e.type === 3 && o.dpi) t.w16(e.at + 8, 2);   // jednostka: cale
      else if (e.tag === 0x8769 && depth === 0) walk(e.value, depth + 1);   // podkatalog EXIF
    }
    if (depth === 0 && d.next) walk(d.next, 1);   // IFD1 (miniatura)
  };
  walk(t.ifd0, 0);
  if (b.png && (res.orientation || res.gps || res.dpi))
    buf.writeUInt32BE(crc32(buf.subarray(b.png.at + 4, b.png.at + 8 + b.png.len)) >>> 0, b.png.at + 8 + b.png.len);
  return res;
}

// XMP (tekst): tiff:Orientation -> 1 (ta sama długość)
function patchXmp(buf) {
  let n = 0;
  for (const re of [/tiff:Orientation="[2-8]"/g, /<tiff:Orientation>[2-8]</g]) {
    const s = buf.toString("latin1");
    let m;
    while ((m = re.exec(s))) { const i = m.index + m[0].search(/[2-8]/); buf[i] = 0x31; n++; }
  }
  return n;
}

// poprawka gotowego pliku (buf zmieniany w miejscu). o: {orientation: true, removeGps: bool, dpi: liczba (rozdzielczość w EXIF, gdy jest)}
function patch(buf, format, o) {
  const res = { orientation: false, gps: false, blocks: 0 };
  const fmt = format === "jpg" ? "jpeg" : format;
  for (const b of blocks(buf, fmt)) { const r = patchBlock(buf, b, o); res.blocks++; res.orientation = res.orientation || r.orientation; res.gps = res.gps || r.gps; }
  if (o.orientation && fmt !== "tiff") res.xmp = patchXmp(buf);
  return res;
}

// czy blok EXIF źródła (z sharp metadata().exif, zaczyna się od "Exif\0\0") ma wypełniony katalog GPS
function hasGps(exif) {
  if (!exif || exif.length < 14) return false;
  const base = exif.toString("latin1", 0, 6) === "Exif\0\0" ? 6 : 0;
  const t = tiffAt(exif, base, exif.length);
  if (!t) return false;
  const d = t.ifd(t.ifd0);
  if (!d) return false;
  const g = d.list.find(e => e.tag === 0x8825);
  if (!g) return false;
  const gd = t.ifd(g.value);
  return !!(gd && gd.list.some(e => e.tag >= 1 && e.tag <= 4));   // szerokość/długość geograficzna
}

// nazwa profilu ICC (znacznik 'desc': typ 'desc' albo 'mluc')
function iccName(icc) {
  try {
    if (!icc || icc.length < 132) return "";
    const n = icc.readUInt32BE(128);
    for (let i = 0; i < n && 132 + i * 12 + 12 <= icc.length; i++) {
      const p = 132 + i * 12;
      if (icc.toString("latin1", p, p + 4) !== "desc") continue;
      const off = icc.readUInt32BE(p + 4), type = icc.toString("latin1", off, off + 4);
      if (type === "desc") { const len = icc.readUInt32BE(off + 8); return icc.toString("latin1", off + 12, off + 12 + len).replace(/\0.*$/s, "").trim(); }
      if (type === "mluc") {
        const rec = off + 16, len = icc.readUInt32BE(rec + 4), at = off + icc.readUInt32BE(rec + 8);
        let s = ""; for (let k = 0; k + 1 < len; k += 2) s += String.fromCharCode(icc.readUInt16BE(at + k));
        return s.replace(/\0.*$/s, "").trim();
      }
    }
  } catch {}
  return "";
}

const { EXIF_FORMATS, ICC_FORMATS } = require("./formats");
module.exports = { blocks, tiffAt, patch, patchXmp, hasGps, iccName, EXIF_FORMATS, ICC_FORMATS };
