// Testy własnych kodeków (etap e): BMP (odczyt/zapis), ICO (odczyt/zapis wielu rozmiarów), PSD (spłaszczony obraz).
// Jeśli jest ImageMagick ("convert"), dodatkowo porównanie z jego plikami wzorcowymi (BMP 1/4/8/16/24/32 bit, RLE8, PSD RGB/CMYK/16 bit).
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const sharp = require("sharp");
const BMP = require(path.join(ROOT, "image/core/codecs/bmp"));
const ICO = require(path.join(ROOT, "image/core/codecs/ico"));
const PSD = require(path.join(ROOT, "image/core/codecs/psd"));
const { createImageEngine } = require(path.join(ROOT, "image/engine"));

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };
const rgba = async (input, o) => (await sharp(input, o).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
const maxDiff = (a, b, alphaOnly) => { let m = 0; for (let i = 0; i < a.length; i++) if (!alphaOnly || i % 4 === 3) m = Math.max(m, Math.abs(a[i] - b[i])); return m; };

// minimalny zapis PSD (RGB 8 bit + przezroczystość, bez kompresji) - do testu bez ImageMagick
function writePSD(raw, w, h) {
  const head = Buffer.alloc(26); head.write("8BPS", 0, "latin1"); head.writeUInt16BE(1, 4); head.writeUInt16BE(4, 12); head.writeUInt32BE(h, 14); head.writeUInt32BE(w, 18); head.writeUInt16BE(8, 22); head.writeUInt16BE(3, 24);
  const cm = Buffer.alloc(4), res = Buffer.alloc(4);
  const li = Buffer.alloc(2); li.writeInt16BE(-1, 0);   // ujemna liczba warstw = 1. dodatkowy kanał to przezroczystość wyniku
  const liLen = Buffer.alloc(4); liLen.writeUInt32BE(2, 0);
  const lm = Buffer.alloc(4); lm.writeUInt32BE(6, 0);
  const comp = Buffer.alloc(2);
  const planes = [0, 1, 2, 3].map(c => { const p = Buffer.alloc(w * h); for (let i = 0; i < w * h; i++) p[i] = raw[i * 4 + c]; return p; });
  return Buffer.concat([head, cm, res, lm, liLen, li, comp, ...planes]);
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgc-"));
  const f = n => path.join(dir, n);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="37" height="23"><rect width="37" height="23" fill="#204080"/><rect width="18" height="11" fill="#f00"/><rect x="18" width="19" height="11" fill="#0f0"/><rect y="11" width="18" height="12" fill="#00f"/><circle cx="28" cy="17" r="5" fill="#ff0" fill-opacity="0.5"/></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(f("src.png"));
  const src = await rgba(f("src.png"));
  // --- czyste kodeki (bez silnika) ---
  const opaque = await sharp(f("src.png")).flatten({ background: "#fff" }).raw().toBuffer({ resolveWithObject: true });
  const bmp = BMP.encode(opaque.data, opaque.info.width, opaque.info.height, opaque.info.channels);
  fs.writeFileSync(f("own.bmp"), bmp);
  const back = BMP.decode(bmp);
  const op4 = await rgba(opaque.data, { raw: opaque.info });
  check("BMP: zapis i odczyt 24 bit bez strat", back.width === 37 && back.height === 23 && maxDiff(back.data, op4.data) === 0);
  check("BMP: probe", JSON.stringify(BMP.probe(bmp)) === JSON.stringify({ width: 37, height: 23, bpp: 24, hasAlpha: false }));
  const pngs = []; for (const n of [16, 32, 256]) pngs.push({ size: n, png: await sharp(f("src.png")).resize(n, n, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer() });
  const ico = ICO.encode(pngs); fs.writeFileSync(f("own.ico"), ico);
  check("ICO: zapis 3 rozmiarów, odczyt listy", JSON.stringify(ICO.probe(ico).sizes) === "[16,32,256]");
  check("ICO: odczyt bierze największy (PNG 256)", !!ICO.decode(ico).png);
  fs.writeFileSync(f("own.psd"), writePSD(src.data, 37, 23));
  const pd = PSD.decode(fs.readFileSync(f("own.psd")));
  check("PSD: RGB + przezroczystość odczytane bez strat", pd.hasAlpha && pd.channels === 4 && maxDiff(pd.data, src.data) === 0);
  let e1 = null; try { PSD.decode(Buffer.from("8BPS\x00\x01" + "\0".repeat(6) + "\x00\x03\x00\x00\x00\x10\x00\x00\x00\x10\x00\x20\x00\x03", "latin1")); } catch (e) { e1 = e.message; }
  check("PSD 32 bit: czytelny błąd", /32-bit/.test(e1 || ""), e1);
  let e2 = null; try { BMP.decode(Buffer.from("BMxxxx")); } catch (e) { e2 = e.message; } check("BMP uszkodzony: błąd", !!e2);

  // --- porównanie z ImageMagick (jeśli jest) ---
  let im = false; try { cp.execFileSync("convert", ["-version"], { stdio: "ignore" }); im = true; } catch {}
  if (im) {
    const variants = [["m24.bmp", ["-alpha", "off", "-type", "truecolor", "BMP3:"]], ["m8.bmp", ["-alpha", "off", "-colors", "16", "-type", "palette", "BMP3:"]], ["m4.bmp", ["-alpha", "off", "-colors", "16", "-type", "palette", "-depth", "4", "BMP3:"]],
      ["m1.bmp", ["-alpha", "off", "-colors", "2", "-type", "bilevel", "BMP3:"]], ["mrle.bmp", ["-alpha", "off", "-colors", "200", "-type", "palette", "-compress", "RLE", "BMP3:"]], ["m32.bmp", ["BMP:"]],
      ["m16.bmp", ["-alpha", "off", "-define", "bmp:subtype=RGB565", "BMP:"]], ["mrle.psd", ["-alpha", "off", "-compress", "RLE", ""]], ["mraw.psd", ["-compress", "none", ""]], ["mcmyk.psd", ["-alpha", "off", "-colorspace", "CMYK", "-compress", "RLE", ""]], ["mg16.psd", ["-alpha", "off", "-colorspace", "gray", "-depth", "16", "-compress", "RLE", ""]],
      ["mico.ico", ["-define", "icon:auto-resize=64,48,32,16", ""]]];
    for (const [name, a] of variants) {
      const prefix = a[a.length - 1];
      cp.execFileSync("convert", [f("src.png"), ...a.slice(0, -1), prefix + f(name)], { stdio: "ignore" });
      const ref = cp.execFileSync("convert", [f(name) + "[0]", "-alpha", "on", "-depth", "8", "rgba:-"]);
      const buf = fs.readFileSync(f(name));
      let d = name.endsWith(".bmp") ? BMP.decode(buf) : name.endsWith(".psd") ? PSD.decode(buf) : ICO.decode(buf);
      if (d.png) { const r = await rgba(d.png); d = { data: r.data, width: r.info.width, height: r.info.height, channels: 4 }; }
      const mine = (await rgba(d.data, { raw: { width: d.width, height: d.height, channels: d.channels } })).data;
      const diff = mine.length === ref.length ? maxDiff(mine, ref) : 999;
      check("ImageMagick " + name + ": te same piksele (różnica ≤ 1)", diff <= 1, [diff, d.width, d.height]);
    }
  } else console.log("  (brak ImageMagick - porównanie z plikami wzorcowymi pominięte)");

  // --- przez silnik: probe, podgląd, miniatura, konwersja w obie strony ---
  const eng = createImageEngine({ fork: () => cp.fork(path.join(ROOT, "image/worker.js"), [], { serialization: "advanced" }), pickFiles: async () => [], pickDir: async () => null, pickFolder: async () => [], reveal: () => {}, emit: () => {} });
  fs.copyFileSync(f("src.png"), f("udaje.bmp"));           // PNG z rozszerzeniem .bmp - decyduje zawartość
  fs.writeFileSync(f("smieci.psd"), "8BPS to nie jest psd");
  const pr = await eng.probe([f("own.bmp"), f("own.ico"), f("own.psd"), f("udaje.bmp"), f("smieci.psd")]);
  check("probe BMP", pr[0].ok && pr[0].label === "BMP" && pr[0].width === 37, pr[0]);
  check("probe ICO z listą rozmiarów", pr[1].ok && pr[1].label === "ICO (16–256)" && pr[1].width === 256, pr[1]);
  check("probe PSD", pr[2].ok && pr[2].label === "PSD" && pr[2].height === 23, pr[2]);
  check("PNG z rozszerzeniem .bmp rozpoznany po zawartości", pr[3].ok && pr[3].format === "png", pr[3]);
  check("uszkodzony PSD: czytelny błąd", !pr[4].ok && /Not a supported image/.test(pr[4].error), pr[4]);
  for (const [n, file] of [["BMP", "own.bmp"], ["ICO", "own.ico"], ["PSD", "own.psd"]]) {
    const pv = await eng.preview(f(file), { format: "webp" }, 1024);
    check("podgląd " + n + " -> WebP", pv.ok && pv.before.data.length > 0 && pv.after.data.length > 0, pv.error);
    const th = await eng.thumb(f(file)); check("miniatura " + n, (await sharp(th).metadata()).format === "webp");
  }
  const out = path.join(dir, "out"); fs.mkdirSync(out);
  let k = 0; const conv = async (file, st) => { const r = await eng.start({ id: "c" + (++k), input: f(file), outDir: out, settings: st }); if (!r.ok) throw new Error(JSON.stringify(r)); return r; };
  let r = await conv("own.psd", { format: "png" });
  check("PSD -> PNG: piksele i przezroczystość jak w źródle", maxDiff((await rgba(r.out)).data, src.data) === 0);
  r = await conv("src.png", { format: "bmp", background: "#ffffff" });
  const bm = BMP.decode(fs.readFileSync(r.out));
  check("PNG -> BMP: 24 bit, przezroczystość na białym tle", bm.bpp === 24 && maxDiff(bm.data, op4.data) <= 1 && r.warnings.some(w => /Transparency replaced/.test(w)), r.warnings);
  r = await conv("own.bmp", { format: "jpg" });
  check("BMP -> JPG", (await sharp(r.out).metadata()).width === 37);
  r = await conv("src.png", { format: "ico", ico: { sizes: [16, 32, 48, 256] } });
  const ie = ICO.entries(fs.readFileSync(r.out));
  check("PNG -> ICO: 4 rozmiary w jednym pliku, kwadratowe", JSON.stringify(ie.map(e => [e.w, e.h])) === "[[16,16],[32,32],[48,48],[256,256]]", ie);
  const p256 = fs.readFileSync(r.out).subarray(ie[3].off, ie[3].off + ie[3].size), m256 = await sharp(p256).metadata();
  check("ICO 256: przezroczyste pasy (obraz 37×23 w kwadracie)", m256.hasAlpha && (await sharp(p256).raw().toBuffer())[3] === 0);
  if (im) { const id = cp.execFileSync("identify", [r.out]).toString(); check("ICO czytelne dla ImageMagick (4 obrazki)", id.trim().split("\n").length === 4, id); }
  r = await conv("own.ico", { format: "png" });
  check("ICO -> PNG: największy rozmiar 256×256", (await sharp(r.out).metadata()).width === 256);
  const e = await eng.estimate(f("src.png"), { format: "ico" });
  const rr = await conv("src.png", { format: "ico" });
  check("rozmiar ICO dokładny = plik", e.exact && e.size === fs.statSync(rr.out).size, [e.size, fs.statSync(rr.out).size]);
  eng.dispose();
  console.log(`t_codecs: ${ok} OK, ${bad} błędów`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
