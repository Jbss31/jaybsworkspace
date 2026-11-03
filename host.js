// Logika zapisu plików dla modułu Beat Renamer (zastępuje funkcje hosta z dawnego .exe).
// Brak zależności zewnętrznych: własny, strumieniowy zapis ZIP (bez kompresji - audio i tak jest skompresowane).
"use strict";
const fs = require("fs");
const path = require("path");

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crcUpdate(crc, buf) { let c = crc ^ 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function dosTime(d) { return [((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF, (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF]; }
const writeAll = (ws, buf) => new Promise((res, rej) => { ws.write(buf, e => e ? rej(e) : res()); });
const endStream = ws => new Promise((res, rej) => { ws.once("error", rej); ws.end(res); });
const cancelled = () => new Error("Cancelled");
function safeName(n) {
  const b = path.basename(String(n).replace(/\\/g, "/"));
  if (!b || b === "." || b === ".." || /[\u0000-\u001f<>:"/\\|?*]/.test(b.replace(/[“”„]/g, ""))) throw new Error("Niedozwolona nazwa pliku: " + n);
  return b;
}

function createHost({ openDirDialog, saveZipDialog }) {
  let dir = null, file = null, zip = null;
  const api = {
    async chooseFolder() { const d = await openDirDialog(); if (!d) throw cancelled(); dir = d; return d; },
    async fileStart(name) {
      if (!dir) throw new Error("Najpierw wybierz folder.");
      const p = path.join(dir, safeName(name));
      if (fs.existsSync(p)) throw new Error("Plik już istnieje w folderze: " + path.basename(p));
      file = fs.createWriteStream(p, { flags: "wx" });
      await new Promise((res, rej) => { file.once("open", res); file.once("error", rej); });
    },
    async fileChunk(b64) { if (!file) throw new Error("Brak otwartego pliku."); await writeAll(file, Buffer.from(b64, "base64")); },
    async fileEnd() { if (file) { const f = file; file = null; await endStream(f); } },

    async chooseZip() { const p = await saveZipDialog(); if (!p) throw cancelled(); zip = { path: p }; return p; },
    async zipStart() {
      if (!zip) throw new Error("Najpierw wybierz plik ZIP.");
      zip.ws = fs.createWriteStream(zip.path); zip.off = 0; zip.entries = []; zip.cur = null; zip.names = new Set();
      await new Promise((res, rej) => { zip.ws.once("open", res); zip.ws.once("error", rej); });
    },
    async zipAdd(name) {
      if (!zip || !zip.ws) throw new Error("ZIP nie jest otwarty.");
      await closeEntry();
      const n = safeName(name), nb = Buffer.from(n, "utf8");
      if (zip.names.has(n.toLowerCase())) throw new Error("Duplikat nazwy w ZIP: " + n);
      zip.names.add(n.toLowerCase());
      const [t, d] = dosTime(new Date());
      const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0808, 6); h.writeUInt16LE(0, 8);
      h.writeUInt16LE(t, 10); h.writeUInt16LE(d, 12); h.writeUInt32LE(0, 14); h.writeUInt32LE(0, 18); h.writeUInt32LE(0, 22); h.writeUInt16LE(nb.length, 26); h.writeUInt16LE(0, 28);
      zip.cur = { nb, t, d, crc: 0, size: 0, off: zip.off };
      await writeAll(zip.ws, h); await writeAll(zip.ws, nb); zip.off += 30 + nb.length;
    },
    async zipChunk(b64) {
      if (!zip || !zip.cur) throw new Error("Brak otwartego wpisu ZIP.");
      const buf = Buffer.from(b64, "base64");
      zip.cur.crc = crcUpdate(zip.cur.crc, buf); zip.cur.size += buf.length;
      if (zip.cur.size > 0xFFFFFFFE || zip.off > 0xFFFFFFFE) throw new Error("ZIP przekracza 4 GB - zapisz do folderu.");
      await writeAll(zip.ws, buf); zip.off += buf.length;
    },
    async zipFinish() {
      if (!zip || !zip.ws) throw new Error("ZIP nie jest otwarty.");
      await closeEntry();
      const cdStart = zip.off; let cdSize = 0;
      for (const e of zip.entries) {
        const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0808, 8); c.writeUInt16LE(0, 10);
        c.writeUInt16LE(e.t, 12); c.writeUInt16LE(e.d, 14); c.writeUInt32LE(e.crc, 16); c.writeUInt32LE(e.size, 20); c.writeUInt32LE(e.size, 24);
        c.writeUInt16LE(e.nb.length, 28); c.writeUInt16LE(0, 30); c.writeUInt16LE(0, 32); c.writeUInt16LE(0, 34); c.writeUInt16LE(0, 36); c.writeUInt32LE(0, 38); c.writeUInt32LE(e.off, 42);
        await writeAll(zip.ws, c); await writeAll(zip.ws, e.nb); cdSize += 46 + e.nb.length;
      }
      const r = Buffer.alloc(22); r.writeUInt32LE(0x06054b50, 0); r.writeUInt16LE(0, 4); r.writeUInt16LE(0, 6); r.writeUInt16LE(zip.entries.length, 8); r.writeUInt16LE(zip.entries.length, 10);
      r.writeUInt32LE(cdSize, 12); r.writeUInt32LE(cdStart, 16); r.writeUInt16LE(0, 20);
      await writeAll(zip.ws, r); const ws = zip.ws; zip = null; await endStream(ws);
    }
  };
  async function closeEntry() {
    if (!zip || !zip.cur) return;
    const e = zip.cur; zip.cur = null;
    const dd = Buffer.alloc(16); dd.writeUInt32LE(0x08074b50, 0); dd.writeUInt32LE(e.crc, 4); dd.writeUInt32LE(e.size, 8); dd.writeUInt32LE(e.size, 12);
    await writeAll(zip.ws, dd); zip.off += 16; zip.entries.push(e);
  }
  return api;
}
module.exports = { createHost, crcUpdate };
