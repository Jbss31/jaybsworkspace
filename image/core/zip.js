// Image Converter - zapis archiwum ZIP z gotowych plików (bez kompresji: obrazy są już skompresowane, więc ZIP i tak
// prawie by ich nie zmniejszył, a zapis jest natychmiastowy). Nazwy w UTF-8 (polskie znaki), podfoldery dozwolone.
// Limit klasycznego ZIP: 4 GB i 65535 plików - powyżej czytelny błąd (wtedy zapis do folderu).
"use strict";
const fs = require("fs");

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crcUpdate(crc, buf) { let c = crc ^ 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function dosTime(d) { return [((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, (((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF]; }
const LIMIT = 0xFFFFFFFF;

// entries: [{file: ścieżka na dysku, name: nazwa w archiwum (z "/" dla podfolderów)}]; out - plik .zip (tworzony "wx": nie nadpisuje,
// chyba że overwrite); isCancelled() - przerwanie. Wynik: {size, count}
async function writeZip(out, entries, opts) {
  opts = opts || {};
  if (entries.length > 65535) throw new Error("Too many files for one ZIP (over 65 535).");
  const fd = await fs.promises.open(out, opts.overwrite ? "w" : "wx");
  const cd = [];
  let off = 0;
  const put = async b => { await fd.write(b, 0, b.length); off += b.length; };
  try {
    const names = new Set();
    for (const e of entries) {
      if (opts.isCancelled && opts.isCancelled()) throw new Error("Cancelled");
      let name = String(e.name).replace(/\\/g, "/").replace(/^\/+/, "");
      for (let n = 2; names.has(name.toLowerCase()); n++) name = String(e.name).replace(/(\.[^./]*)?$/, m => " (" + n + ")" + m);
      names.add(name.toLowerCase());
      const st = await fs.promises.stat(e.file);
      if (st.size >= LIMIT || off + st.size + 1024 >= LIMIT) throw new Error("The ZIP would be bigger than 4 GB – save to a folder instead.");
      const nb = Buffer.from(name, "utf8"), [t, d] = dosTime(st.mtime);
      // CRC liczona przy czytaniu; nagłówek lokalny poprawiamy po zapisaniu danych (bez deskryptora danych)
      const h = Buffer.alloc(30);
      h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(0, 8);
      h.writeUInt16LE(t, 10); h.writeUInt16LE(d, 12); h.writeUInt16LE(nb.length, 26);
      const at = off;
      await put(h); await put(nb);
      let crc = 0, size = 0;
      const rs = fs.createReadStream(e.file, { highWaterMark: 1 << 20 });
      for await (const chunk of rs) { crc = crcUpdate(crc, chunk); size += chunk.length; await put(chunk); }
      const fix = Buffer.alloc(12); fix.writeUInt32LE(crc, 0); fix.writeUInt32LE(size, 4); fix.writeUInt32LE(size, 8);
      await fd.write(fix, 0, 12, at + 14);
      cd.push({ nb, t, d, crc, size, at });
    }
    const cdStart = off;
    for (const e of cd) {
      const c = Buffer.alloc(46);
      c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(0, 10);
      c.writeUInt16LE(e.t, 12); c.writeUInt16LE(e.d, 14); c.writeUInt32LE(e.crc, 16); c.writeUInt32LE(e.size, 20); c.writeUInt32LE(e.size, 24);
      c.writeUInt16LE(e.nb.length, 28); c.writeUInt32LE(e.at, 42);
      await put(c); await put(e.nb);
    }
    if (off >= LIMIT) throw new Error("The ZIP would be bigger than 4 GB – save to a folder instead.");
    const r = Buffer.alloc(22);
    r.writeUInt32LE(0x06054b50, 0); r.writeUInt16LE(cd.length, 8); r.writeUInt16LE(cd.length, 10);
    r.writeUInt32LE(off - cdStart, 12); r.writeUInt32LE(cdStart, 16);
    await put(r);
    await fd.close();
    return { size: off, count: cd.length };
  } catch (e) {
    await fd.close().catch(() => {});
    await fs.promises.rm(out, { force: true }).catch(() => {});
    throw e;
  }
}

module.exports = { writeZip, crcUpdate };
