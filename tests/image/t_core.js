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
  const s0 = F.sanitize({ format: "heic", jpg: { quality: 500 }, background: "red", webp: { effort: -3 } });
  check("sanitize: nieznany format -> domyślny", s0.format === F.DEFAULTS.format, s0.format);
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
  check("probe uszkodzony BMP -> czytelny błąd", !by["old.bmp"].ok && /Not a supported image/.test(by["old.bmp"].error), by["old.bmp"]);

  // podgląd
  const pv = await eng.preview(S.png, { format: "jpg", background: "#ff0000" });
  check("podgląd PNG->JPG: dane obu wersji", pv.ok && pv.before.data.length > 0 && pv.after.data.length > 0);
  const e1 = await eng.estimate(S.png, { format: "jpg", background: "#ff0000" });
  check("rozmiar (szybki format): dokładny", e1.ok && e1.exact && e1.size > 0, e1);
  check("podgląd: ostrzeżenie o tle", pv.warnings.some(w => /background colour #ff0000/.test(w)), pv.warnings);
  const px = await sharp(pv.after.data).raw().toBuffer({ resolveWithObject: true });
  check("podgląd: przezroczysty róg wypełniony na czerwono", px.data[0] > 240 && px.data[1] < 20 && px.data[2] < 20, [...px.data.slice(0, 3)]);
  const pt = await eng.preview(S.png, { format: "tiff" });
  check("podgląd TIFF pokazany jako PNG", pt.ok && pt.after.mime === "image/png" && pt.after.asPng);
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
  const q20 = await eng.estimate(S.photo, { format: "jpg", jpg: { quality: 20 } }), q95 = await eng.estimate(S.photo, { format: "jpg", jpg: { quality: 95 } });
  check("JPG: jakość 20 < jakość 95", q20.size < q95.size, [q20.size, q95.size]);
  const pl = await eng.estimate(S.png, { format: "png", png: { palette: true, colours: 16 } }), pf = await eng.estimate(S.png, { format: "png" });
  check("PNG: paleta 16 kolorów mniejsza", pl.size < pf.size, [pl.size, pf.size]);
  const wl = await eng.preview(S.png, { format: "webp", webp: { lossless: true } });
  check("WebP bezstratny: podgląd bez kodowania (wygląda identycznie)", wl.lossless === true);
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

  // --- etap c: przeszukiwanie folderów, miniatury, zasady nadpisywania, podfoldery, partie ---
  const { scan } = require(path.join(ROOT, "image/engine"));
  const { decide, safeRel } = require(path.join(ROOT, "image/core/outname"));
  const tree = path.join(dir, "Zdjęcia"); fs.mkdirSync(path.join(tree, "2024", "lato"), { recursive: true }); fs.mkdirSync(path.join(tree, ".ukryty"));
  fs.copyFileSync(S.png, path.join(tree, "a10.png")); fs.copyFileSync(S.png, path.join(tree, "a2.png")); fs.writeFileSync(path.join(tree, "opis.txt"), "x");
  fs.copyFileSync(S.photo, path.join(tree, "2024", "b.jpg")); fs.copyFileSync(S.gif, path.join(tree, "2024", "lato", "c.gif")); fs.copyFileSync(S.png, path.join(tree, ".ukryty", "d.png"));
  const sc1 = await scan([tree], { recursive: false });
  check("scan bez podfolderów: 2 obrazy, kolejność naturalna a2 < a10", JSON.stringify(sc1.files.map(f => path.basename(f.path))) === '["a2.png","a10.png"]' && sc1.skipped === 1, sc1);
  const sc2 = await scan([tree, S.png, S.txt, path.join(dir, "brak.png")], { recursive: true });
  check("scan z podfolderami: 4 z drzewa + 1 plik, ukryty folder pominięty", sc2.files.length === 5 && !sc2.files.some(f => /ukryty/.test(f.path)), sc2.files.map(f => f.path));
  check("scan: rel = podfolder od dodanego folderu", JSON.stringify(sc2.files.map(f => f.rel)) === JSON.stringify(["Zdjęcia", "Zdjęcia", path.join("Zdjęcia", "2024"), path.join("Zdjęcia", "2024", "lato"), ""]), sc2.files.map(f => f.rel));
  check("scan: pominięte (txt, brak pliku)", sc2.skipped === 3, sc2.skipped);
  check("safeRel odrzuca '..' i dyski", safeRel("../x") === "" && safeRel("C:/x") === "" && safeRel("a/b") === path.join("a", "b"));
  const ex2 = p => p === "/o/a.webp";
  check("decide skip", decide("/i/a.png", "webp", "/o", "skip", ex2).action === "skip");
  check("decide overwrite", JSON.stringify(decide("/i/a.png", "webp", "/o", "overwrite", ex2)) === JSON.stringify({ out: "/o/a.webp", action: "replace" }));
  check("decide overwrite nigdy źródła", decide("/o/a.webp", "webp", "/o", "overwrite", ex2).out === "/o/a (2).webp");
  check("decide overwrite pliku z tej samej partii -> numer", decide("/i/a.jpg", "webp", "/o", "overwrite", ex2, new Set(["/o/a.webp"])).out === "/o/a (2).webp");
  const th = await eng.thumb(S.photo), thm = await sharp(th).metadata();
  check("miniatura: WebP ≤ 96 px", thm.format === "webp" && Math.max(thm.width, thm.height) === 96, thm);
  const tg = await eng.thumb(S.gif); check("miniatura GIF: 1 klatka", (await sharp(tg).metadata()).pages === undefined || (await sharp(tg).metadata()).pages === 1);
  let tb = null; try { await eng.thumb(S.broken); } catch (e) { tb = e.message; } check("miniatura uszkodzonego: błąd", !!tb);
  // partia z podfolderami i zasadami
  const o2 = path.join(dir, "o2"); fs.mkdirSync(o2);
  const jobs = sc2.files.map((f, k) => eng.start({ id: "t" + k, batch: "B1", input: f.path, rel: f.rel, keepTree: true, outDir: o2, exists: "number", settings: { format: "webp" } }));
  const rs = await Promise.all(jobs);
  check("partia równolegle: 5 plików OK", rs.every(r => r.ok), rs.map(r => r.error));
  check("podfoldery zachowane", fs.existsSync(path.join(o2, "Zdjęcia", "2024", "lato", "c.webp")) && fs.existsSync(path.join(o2, "Zdjęcia", "a2.webp")) && fs.existsSync(path.join(o2, "alpha.webp")));
  const r8 = await eng.start({ id: "s1", batch: "B2", input: path.join(tree, "a2.png"), rel: "Zdjęcia", keepTree: true, outDir: o2, exists: "skip", settings: { format: "webp" } });
  check("pomiń istniejący", r8.ok && r8.skipped && r8.out === path.join(o2, "Zdjęcia", "a2.webp"), r8);
  const before = fs.statSync(path.join(o2, "Zdjęcia", "a2.webp")).size;
  const r9 = await eng.start({ id: "s2", batch: "B3", input: path.join(tree, "a2.png"), rel: "Zdjęcia", keepTree: true, outDir: o2, exists: "overwrite", settings: { format: "webp", webp: { lossless: true } } });
  check("nadpisz istniejący (ta sama nazwa, nowa zawartość)", r9.ok && r9.replaced && r9.out === path.join(o2, "Zdjęcia", "a2.webp") && fs.statSync(r9.out).size !== before, r9);
  const r10 = await eng.start({ id: "s3", batch: "B4", input: path.join(tree, "a2.png"), outDir: o2, keepTree: false, exists: "number", settings: { format: "webp" } });
  check("bez zachowania podfolderów: prosto do folderu", r10.ok && path.dirname(r10.out) === o2, r10.out);
  const r11 = await eng.start({ id: "s4", batch: "B5", input: S.png, rel: "../../uciekam", keepTree: true, outDir: o2, settings: { format: "png" } });
  check("rel z '..' nie wychodzi poza folder", r11.ok && path.dirname(r11.out) === o2, r11.out);
  // dwa źródła o tej samej nazwie w jednej partii, tryb nadpisywania -> drugi dostaje numer, nic nie ginie
  fs.copyFileSync(S.photo, path.join(dir, "alpha.jpg"));
  const o3 = path.join(dir, "o3"); fs.mkdirSync(o3);
  const pair = await Promise.all([S.png, path.join(dir, "alpha.jpg")].map((p, k) => eng.start({ id: "p" + k, batch: "B6", input: p, outDir: o3, exists: "overwrite", settings: { format: "webp" } })));
  check("ta sama nazwa w partii + nadpisywanie: 2 różne pliki", pair.every(r => r.ok) && fs.readdirSync(o3).length === 2, fs.readdirSync(o3));

  // awaria procesu roboczego -> czytelny błąd i automatyczny restart
  eng.dispose();
  const after = await eng.caps();
  check("po zatrzymaniu procesu roboczego silnik startuje ponownie", after.ok);
  eng.dispose();

  console.log(`t_core: ${ok} OK, ${bad} błędów`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
