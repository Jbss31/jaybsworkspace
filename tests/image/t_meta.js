// Testy metadanych (etap e): orientacja EXIF 1..8 we wszystkich formatach (obraz nie może być obrócony drugi raz),
// zachowanie/usunięcie EXIF, osobne usunięcie GPS, XMP, profile kolorów (sRGB / dołącz sRGB / zostaw oryginalny), DPI razem z EXIF.
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const sharp = require("sharp");
const X = require(path.join(ROOT, "image/core/exif"));
const { createImageEngine } = require(path.join(ROOT, "image/engine"));

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };

// obraz 6×4 bloków po 8 px w różnych kolorach - każdy obrót i odbicie daje inny układ
const BW = 6, BH = 4, B = 8;
const colour = (x, y) => [x * 40 + 20, y * 60 + 30, (x * 3 + y * 5) % 8 * 30];
function blocks() {
  const d = Buffer.alloc(BW * B * BH * B * 3);
  for (let y = 0; y < BH * B; y++) for (let x = 0; x < BW * B; x++) d.set(colour(x / B | 0, y / B | 0), (y * BW * B + x) * 3);
  return sharp(d, { raw: { width: BW * B, height: BH * B, channels: 3 } });
}
// kolory środków bloków obrazu, który "widzi" przeglądarka: dekodowanie + obrót wg znacznika orientacji
async function seen(input) {
  const r = await sharp(input).autoOrient().removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = r.info.width, h = r.info.height, cols = [];
  for (let by = 0; by < h / B; by++) for (let bx = 0; bx < w / B; bx++) { const i = ((by * B + 4) * w + bx * B + 4) * 3; cols.push([r.data[i], r.data[i + 1], r.data[i + 2]]); }
  return { w, h, cols };
}
const same = (a, b, tol) => a.w === b.w && a.h === b.h && a.cols.every((c, i) => c.every((v, k) => Math.abs(v - b.cols[i][k]) <= tol));

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgm-"));
  const f = n => path.join(dir, n);
  const exif = { IFD0: { Make: "TestCam", Model: "X1", Artist: "Jan Kowalski" }, IFD2: { DateTimeOriginal: "2024:05:01 10:00:00" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "50/1 3/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "19/1 56/1 0/1" } };
  for (let o = 1; o <= 8; o++) await blocks().jpeg({ quality: 100, chromaSubsampling: "4:4:4" }).withExif(exif).withMetadata({ orientation: o }).toFile(f("o" + o + ".jpg"));
  const eng = createImageEngine({ fork: () => cp.fork(path.join(ROOT, "image/worker.js"), [], { serialization: "advanced" }), pickFiles: async () => [], pickDir: async () => null, pickFolder: async () => [], reveal: () => {}, emit: () => {} });
  const out = f("out"); fs.mkdirSync(out);
  let k = 0;
  const conv = async (file, st) => { const r = await eng.start({ id: "m" + (++k), input: file, outDir: out, settings: st }); if (!r.ok) throw new Error(JSON.stringify(r)); return r; };

  // --- orientacja: wynik wygląda jak źródło po obrocie wg EXIF + obrót/odbicia użytkownika, w każdym formacie, z EXIF i bez ---
  const FMTS = [["png", {}, 0], ["webp", { webp: { lossless: true } }, 0], ["tiff", {}, 0], ["avif", { avif: { lossless: true } }, 2], ["jpg", { jpg: { quality: 100, chroma: "4:4:4" } }, 12]];
  const cases = [{ autoRotate: true, rotate: 0 }, { autoRotate: true, rotate: 90, flipH: true }, { autoRotate: false, rotate: 0 }, { autoRotate: false, rotate: 270, flipV: true }];
  const fails = [];
  for (const o of [1, 3, 5, 6, 8]) {
    for (const ed of cases) {
      // oczekiwany obraz: (EXIF, jeśli autoRotate) -> obrót użytkownika -> odbicia, każdy krok osobno
      let ref = ed.autoRotate ? await sharp(f("o" + o + ".jpg")).autoOrient().png().toBuffer() : await sharp(f("o" + o + ".jpg")).png().toBuffer();
      if (ed.rotate) ref = await sharp(ref).rotate(ed.rotate).png().toBuffer();
      if (ed.flipH) ref = await sharp(ref).flop().png().toBuffer();
      if (ed.flipV) ref = await sharp(ref).flip().png().toBuffer();
      const want = await seen(ref);
      for (const [fmt, extra, tol] of FMTS) for (const keep of [false, true]) {
        const r = await conv(f("o" + o + ".jpg"), Object.assign({ format: fmt, edit: ed, meta: { keep } }, extra));
        const got = await seen(r.out);
        if (!same(got, want, tol)) fails.push([o, fmt, keep, ed, got.w, got.h]);
      }
    }
  }
  check("orientacja 1/3/5/6/8 × 4 ustawienia × 5 formatów × EXIF tak/nie: obraz nie jest obracany drugi raz", fails.length === 0, fails.slice(0, 4));

  // --- metadane ---
  const meta = async (st) => { const r = await conv(f("o6.jpg"), st); const m = await sharp(r.out).metadata(); return { r, m, buf: fs.readFileSync(r.out) }; };
  let x = await meta({ format: "jpg" });
  check("domyślnie: EXIF usunięty", !x.m.exif && !x.buf.includes("TestCam"));
  x = await meta({ format: "jpg", meta: { keep: true } });
  check("zachowaj EXIF (JPG): aparat i autor zostają", !!x.m.exif && x.buf.includes("TestCam") && x.buf.includes("Jan Kowalski"));
  check("zachowaj EXIF (JPG): orientacja = 1", x.m.orientation === 1, x.m.orientation);
  check("zachowaj EXIF, usuń GPS (domyślnie): brak lokalizacji", !X.hasGps(x.m.exif));
  check("GPS wyczyszczony także w bajtach pliku", !x.buf.includes(Buffer.from([50, 0, 0, 0, 1, 0, 0, 0])) && !x.buf.includes(Buffer.from([0, 0, 0, 50, 0, 0, 0, 1])));
  x = await meta({ format: "jpg", meta: { keep: true, removeGps: false } });
  check("zachowaj EXIF z GPS", X.hasGps(x.m.exif) && x.m.orientation === 1);
  for (const fmt of ["png", "webp", "avif"]) {
    x = await meta({ format: fmt, meta: { keep: true } });
    check(fmt + ": EXIF zachowany, GPS usunięty, orientacja 1", !!x.m.exif && x.buf.includes("TestCam") && !X.hasGps(x.m.exif) && (x.m.orientation || 1) === 1, [!!x.m.exif, X.hasGps(x.m.exif), x.m.orientation]);
  }
  x = await meta({ format: "png", meta: { keep: true }, edit: { dpi: 300 } });
  check("PNG: EXIF + DPI razem, plik poprawny", x.m.density === 300 && !!x.m.exif && !X.hasGps(x.m.exif));
  let im = false; try { cp.execFileSync("identify", ["-version"], { stdio: "ignore" }); im = true; } catch {}
  if (im) { const e = cp.spawnSync("identify", ["-regard-warnings", x.r.out]); check("PNG po poprawce: sumy kontrolne w porządku (ImageMagick bez ostrzeżeń)", e.status === 0, String(e.stderr)); }
  x = await meta({ format: "gif", meta: { keep: true } });
  check("GIF: ostrzeżenie, że metadane nie są zapisywane", x.r.warnings.some(w => /GIF does not store metadata/.test(w)), x.r.warnings);
  x = await meta({ format: "tiff" });
  check("TIFF: orientacja 1 (obraz obrócony, bez podwójnego obrotu)", x.m.orientation === 1 && x.m.width === 32, [x.m.orientation, x.m.width]);

  // XMP: zostaje tylko z GPS (może zawierać lokalizację); znacznik orientacji w XMP poprawiony
  const xmp = `<?xpacket begin=""?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:tiff="http://ns.adobe.com/tiff/1.0/" xmlns:exif="http://ns.adobe.com/exif/1.0/" tiff:Orientation="6" exif:GPSLatitude="50,3.0N"/></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
  await sharp(f("o6.jpg")).keepExif().withXmp(xmp).jpeg({ quality: 100 }).toFile(f("xmp.jpg"));
  const sx = await sharp(f("xmp.jpg")).metadata();
  if (sx.xmp) {
    let r = await conv(f("xmp.jpg"), { format: "jpg", meta: { keep: true } });
    check("XMP usunięty razem z GPS", !(await sharp(r.out).metadata()).xmp);
    r = await conv(f("xmp.jpg"), { format: "jpg", meta: { keep: true, removeGps: false } });
    const m2 = await sharp(r.out).metadata();
    check("XMP zachowany z GPS, orientacja w XMP = 1", !!m2.xmp && /tiff:Orientation="1"/.test(m2.xmp.toString()), m2.xmp && m2.xmp.toString().slice(0, 200));
  } else console.log("  (sharp nie zapisał XMP w pliku testowym - test XMP pominięty)");

  // --- profile kolorów ---
  await blocks().jpeg({ quality: 100 }).withIccProfile("p3").toFile(f("p3.jpg"));
  const pr = await eng.probe([f("p3.jpg"), f("o6.jpg")]);
  check("probe: nazwa profilu i GPS w opisie pliku", /P3/.test(pr[0].iccName) && pr[1].gps === true && pr[0].gps === false, [pr[0].iccName, pr[1].gps]);
  const px = async file => (await sharp(file, { ignoreIcc: true }).raw().toBuffer({ resolveWithObject: true }));   // liczby pikseli bez przeliczania profilu
  const raw0 = await px(f("p3.jpg"));   // liczby pikseli w P3 (bez przeliczenia)
  let r = await conv(f("p3.jpg"), { format: "png" });
  let m = await sharp(r.out).metadata();
  check("sRGB (domyślnie): bez profilu, kolory przeliczone", !m.icc && !(await px(r.out)).data.equals(raw0.data));
  r = await conv(f("p3.jpg"), { format: "png", meta: { icc: "srgb-embed" } });
  m = await sharp(r.out).metadata();
  check("dołącz sRGB: profil sRGB w pliku", X.iccName(m.icc) === "sRGB", X.iccName(m.icc));
  r = await conv(f("p3.jpg"), { format: "png", meta: { icc: "keep" } });
  m = await sharp(r.out).metadata();
  const kept = (await px(r.out)).data; let d = 0; for (let i = 0; i < kept.length; i++) d = Math.max(d, Math.abs(kept[i] - raw0.data[i]));
  check("zostaw profil: oryginalny P3 i te same liczby pikseli", /P3/.test(X.iccName(m.icc)) && d <= 1, [X.iccName(m.icc), d]);
  r = await conv(f("p3.jpg"), { format: "bmp", meta: { icc: "keep" } });
  check("BMP + zostaw profil: ostrzeżenie i przeliczenie do sRGB", r.warnings.some(w => /does not store a colour profile/.test(w)), r.warnings);
  r = await conv(f("o6.jpg"), { format: "webp", meta: { icc: "keep" } });   // źródło bez profilu
  check("zostaw profil, gdy źródło go nie ma: sRGB", X.iccName((await sharp(r.out).metadata()).icc) === "sRGB");

  // --- sama poprawka bajtów: uszkodzone dane nie psują pliku ---
  const junk = Buffer.from("Exif\0\0II*\0\xff\xff\xff\xff garbage", "latin1");
  check("poprawka odporna na uszkodzony EXIF", (() => { try { X.patch(Buffer.concat([Buffer.from([0xFF, 0xD8, 0xFF, 0xE1, 0, 30]), junk]), "jpg", { orientation: true, removeGps: true }); return true; } catch (e) { return false; } })());
  check("hasGps/iccName na pustych danych", X.hasGps(null) === false && X.iccName(Buffer.alloc(10)) === "");

  eng.dispose();
  console.log(`t_meta: ${ok} OK, ${bad} błędów`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
