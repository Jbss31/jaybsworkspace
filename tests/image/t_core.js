// Testy rdzenia Image Convertera w Node (bez Electrona): formaty, nazwy plików, proces roboczy z prawdziwym sharp.
// Uruchomienie: bash tests/image/run.sh  (wymaga: node, sharp w node_modules albo w NODE_PATH)
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const sharp = require("sharp");
const F = require(path.join(ROOT, "image/core/formats"));
const { outputPath } = require(path.join(ROOT, "image/core/outname"));
const { createImageEngine } = require(path.join(ROOT, "image/engine"));
const { makeSamples } = require("./samples");

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra) : "")); } };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimg-"));
  const S = await makeSamples(sharp, dir);

  // --- formats.sanitize ---
  const s0 = F.sanitize({ format: "bmp", jpg: { quality: 500 }, background: "red", webp: { effort: -3 } });
  check("sanitize: format 'później' -> domyślny", s0.format === F.DEFAULTS.format, s0.format);
  check("sanitize: jakość przycięta do 100", s0.jpg.quality === 100);
  check("sanitize: zły kolor tła -> domyślny", s0.background === "#ffffff");
  check("sanitize: effort przycięty do 0", s0.webp.effort === 0);
  check("sanitize: śmieci -> komplet domyślnych", JSON.stringify(F.sanitize("x")) === JSON.stringify(F.sanitize({})));
  for (const f of F.OUT_ORDER.filter(k => !F.OUT[k].later)) check("sharpOutput " + f, Array.isArray(F.sharpOutput(F.sanitize({ format: f }))));

  // --- outname ---
  const ex = new Set(["/a/zdj.webp", "/a/zdj (2).webp"]);
  check("nazwa: wolna", outputPath("/a/x.png", "webp", null, p => ex.has(p)) === "/a/x.webp");
  check("nazwa: kolizja -> (3)", outputPath("/a/zdj.png", "webp", null, p => ex.has(p)) === "/a/zdj (3).webp");
  check("nazwa: ten sam plik co źródło -> (2)", outputPath("/a/q.png", "png", null, () => false) === "/a/q (2).png");
  check("nazwa: inny folder", outputPath("/a/q.png", "png", "/out", () => false) === "/out/q.png");
  check("nazwa: rezerwacja w trakcie zapisu", outputPath("/a/q.png", "jpg", null, () => false, new Set(["/a/q.jpg"])) === "/a/q (2).jpg");

  // --- silnik z prawdziwym procesem roboczym ---
  const events = [];
  const eng = createImageEngine({
    fork: () => cp.fork(path.join(ROOT, "image/worker.js"), [], { serialization: "advanced", env: Object.assign({}, process.env) }),
    pickFiles: async () => [], pickDir: async () => null, reveal: () => {}, emit: e => events.push(e)
  });
  const caps = await eng.caps();
  check("caps: sharp działa", caps.ok && /^\d/.test(caps.sharp), caps);
  const pr = await eng.probe([S.png, S.gif, S.svg, S.exif, S.broken, S.bmp, S.txt]);
  check("probe: pomija pliki nie-obrazy (.txt)", pr.length === 6, pr.length);
  const by = Object.fromEntries(pr.map(r => [path.basename(r.path), r]));
  check("probe PNG z alfą", by["alpha.png"].ok && by["alpha.png"].hasAlpha && by["alpha.png"].width === 320);
  check("probe GIF animowany: 6 klatek, wysokość klatki", by["anim.gif"].pages === 6 && by["anim.gif"].height === 60, by["anim.gif"]);
  check("probe SVG", by["logo.svg"].ok && by["logo.svg"].label === "SVG");
  check("probe EXIF obrót 6 -> wymiary zamienione", by["exif6.jpg"].width === 100 && by["exif6.jpg"].height === 200, by["exif6.jpg"]);
  check("probe uszkodzony -> czytelny błąd", !by["broken.png"].ok && /Not a supported image/.test(by["broken.png"].error), by["broken.png"]);
  check("probe BMP -> etap e", !by["old.bmp"].ok && /stage e/.test(by["old.bmp"].error));

  // podgląd
  const pv = await eng.preview(S.png, { format: "jpg", background: "#ff0000" });
  check("podgląd PNG->JPG: dane obu wersji", pv.ok && pv.before.data.length > 0 && pv.after.data.length > 0);
  check("podgląd: rozmiar 'po' = długość danych JPG", pv.after.size === pv.after.data.length, [pv.after.size, pv.after.data.length]);
  check("podgląd: ostrzeżenie o tle", pv.warnings.some(w => /background colour #ff0000/.test(w)), pv.warnings);
  const px = await sharp(pv.after.data).raw().toBuffer({ resolveWithObject: true });
  check("podgląd: przezroczysty róg wypełniony na czerwono", px.data[0] > 240 && px.data[1] < 20 && px.data[2] < 20, [...px.data.slice(0, 3)]);
  const pt = await eng.preview(S.png, { format: "tiff" });
  check("podgląd TIFF pokazany jako PNG", pt.ok && pt.after.mime === "image/png" && pt.after.asPng && pt.after.size > 0);
  const pe = await eng.preview(S.exif, { format: "png" });
  check("podgląd EXIF: wynik obrócony 100×200", pe.ok && pe.after.width === 100 && pe.after.height === 200, [pe.after && pe.after.width, pe.after && pe.after.height]);
  const pb = await eng.preview(S.broken, { format: "png" });
  check("podgląd uszkodzonego -> ok:false", pb && pb.ok === false && pb.error, pb);
  const pg = await eng.preview(S.gif, { format: "webp" });
  check("podgląd GIF->WebP zachowuje animację", pg.ok && pg.after.pages === 6, pg.after && pg.after.pages);
  const pa = await eng.preview(S.gif, { format: "avif" });
  check("podgląd GIF->AVIF: 1 klatka + ostrzeżenie", pa.ok && pa.after.pages === 1 && pa.warnings.some(w => /first frame/.test(w)), pa.warnings);
  const pn = await eng.preview(S.gif, { format: "gif", keepAnimation: false });
  check("animacja wyłączona: 1 klatka", pn.ok && pn.after.pages === 1);

  // jakość wpływa na rozmiar
  const q20 = await eng.preview(S.photo, { format: "jpg", jpg: { quality: 20 } }), q95 = await eng.preview(S.photo, { format: "jpg", jpg: { quality: 95 } });
  check("JPG: jakość 20 < jakość 95", q20.after.size < q95.after.size, [q20.after.size, q95.after.size]);
  const pl = await eng.preview(S.png, { format: "png", png: { palette: true, colours: 16 } }), pf = await eng.preview(S.png, { format: "png" });
  check("PNG: paleta 16 kolorów mniejsza", pl.after.size < pf.after.size, [pl.after.size, pf.after.size]);
  const wl = await eng.preview(S.png, { format: "webp", webp: { lossless: true } });
  const wraw = await sharp(wl.after.data).ensureAlpha().raw().toBuffer(), sraw = await sharp(S.png).ensureAlpha().raw().toBuffer();
  check("WebP bezstratny = identyczne piksele", Buffer.compare(wraw, sraw) === 0);

  // konwersja do pliku
  const r1 = await eng.start({ id: "j1", input: S.png, settings: { format: "webp" } });
  check("konwersja: plik obok źródła", r1.ok && r1.out === path.join(dir, "alpha.webp") && fs.existsSync(r1.out), r1);
  const r2 = await eng.start({ id: "j2", input: S.png, settings: { format: "webp" } });
  check("konwersja ponowna: (2), pierwszy nie nadpisany", r2.ok && r2.out === path.join(dir, "alpha (2).webp"), r2.out);
  const r3 = await eng.start({ id: "j3", input: S.png, settings: { format: "png" } });
  check("PNG->PNG: źródło nietknięte, wynik (2)", r3.ok && r3.out === path.join(dir, "alpha (2).png") && fs.statSync(S.png).size === by["alpha.png"].size, r3.out);
  const od = path.join(dir, "out"); fs.mkdirSync(od);
  const r4 = await eng.start({ id: "j4", input: S.gif, outDir: od, settings: { format: "gif" } });
  check("konwersja do wybranego folderu, animacja zostaje", r4.ok && path.dirname(r4.out) === od && (await sharp(r4.out).metadata()).pages === 6, r4);
  const r5 = await eng.start({ id: "j5", input: S.broken, settings: { format: "png" } });
  check("konwersja uszkodzonego: błąd, brak pliku", !r5.ok && !fs.existsSync(path.join(dir, "broken (2).png")), r5);
  check("brak plików tymczasowych .part", !fs.readdirSync(dir).some(f => f.endsWith(".part")));
  const r6 = await eng.start({ id: "j6", input: S.png, outDir: path.join(dir, "nie-ma"), settings: {} });
  check("nieistniejący folder -> błąd", !r6.ok && /does not exist/.test(r6.error));
  check("zdarzenia postępu wysłane", events.filter(e => e.phase === "convert").length >= 5);
  const r7 = await eng.start({ id: "j7", input: S.exif, settings: { format: "jpg" } });
  check("JPG: EXIF usunięty, obraz obrócony", r7.ok && !(await sharp(r7.out).metadata()).exif && (await sharp(r7.out).metadata()).width === 100);
  check("reveal tylko dla plików modułu", eng.reveal(r1.out) === true && eng.reveal(S.png) === false);

  // awaria procesu roboczego -> czytelny błąd i automatyczny restart
  eng.dispose();
  const after = await eng.caps();
  check("po zatrzymaniu procesu roboczego silnik startuje ponownie", after.ok);
  eng.dispose();

  console.log(`t_core: ${ok} OK, ${bad} błędów`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
