// Testy geometrii Image Convertera (etap d) w Node z prawdziwym sharp: obrót wg EXIF, obrót, odbicia, kadr, zmiana rozmiaru,
// "nie powiększaj", animacje, SVG, DPI, podgląd w tej samej geometrii. Sprawdzane na pikselach (kolory w rogach).
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const sharp = require("sharp");
const F = require(path.join(ROOT, "image/core/formats"));
const G = require(path.join(ROOT, "image/core/geometry"));
const P = require(path.join(ROOT, "image/core/pipeline"));
const { createImageEngine } = require(path.join(ROOT, "image/engine"));

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };
// kolor piksela -> nazwa (R, G, B, Y, W, K)
const name = ([r, g, b]) => r > 200 && g > 200 && b > 200 ? "W" : r > 200 && g > 200 ? "Y" : r > 200 ? "R" : g > 200 ? "G" : b > 200 ? "B" : r < 40 && g < 40 && b < 40 ? "K" : "?";
async function corners(file, opt) {
  const { data, info } = await sharp(file, opt).flatten({ background: "#000" }).raw().toBuffer({ resolveWithObject: true });
  const at = (x, y) => name([...data.slice((y * info.width + x) * info.channels, (y * info.width + x) * info.channels + 3)]);
  const w = info.width - 2, h = (info.pageHeight || info.height) - 2;
  return { c: at(1, 1) + at(w, 1) + at(1, h) + at(w, h), w: info.width, h: info.pageHeight || info.height };
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgg-"));
  const f = n => path.join(dir, n);
  // 300×200: lewa-górna ćwiartka R, prawa-górna G, lewa-dolna B, prawa-dolna Y
  const quad = (w, h) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w / 2}" height="${h / 2}" fill="#f00"/><rect x="${w / 2}" width="${w / 2}" height="${h / 2}" fill="#0f0"/><rect y="${h / 2}" width="${w / 2}" height="${h / 2}" fill="#00f"/><rect x="${w / 2}" y="${h / 2}" width="${w / 2}" height="${h / 2}" fill="#ff0"/></svg>`);
  await sharp(quad(300, 200)).png().toFile(f("q.png"));
  // ten sam obraz zapisany "na boku" z EXIF 6 (wyświetlany prawidłowo dopiero po obrocie)
  await sharp(f("q.png")).rotate(270).jpeg({ quality: 95 }).withMetadata({ orientation: 6 }).toFile(f("q6.jpg"));
  // biała ramka 40 px wokół ćwiartek (do "przytnij brzegi")
  await sharp(f("q.png")).extend({ top: 40, bottom: 40, left: 40, right: 40, background: "#fff" }).png().toFile(f("frame.png"));
  // przezroczyste PNG 100×100 (koło)
  await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="#f00"/></svg>')).png().toFile(f("dot.png"));
  // animacja 3 klatki 60×40 z ćwiartkami
  // klatki różnią się szarą kropką na środku (identyczne klatki koder GIF skleja w jedną)
  const fr = []; for (let k = 0; k < 3; k++) fr.push(await sharp(quad(60, 40)).composite([{ input: { create: { width: 4, height: 4, channels: 3, background: { r: 60 + 60 * k, g: 60 + 60 * k, b: 60 + 60 * k } } }, left: 28, top: 18 }]).png().toBuffer());
  await sharp(fr, { join: { animated: true } }).gif({ delay: 100 }).toFile(f("anim.gif"));
  fs.writeFileSync(f("logo.svg"), quad(200, 120));

  const eng = createImageEngine({ fork: () => cp.fork(path.join(ROOT, "image/worker.js"), [], { serialization: "advanced" }), pickFiles: async () => [], pickDir: async () => null, pickFolder: async () => [], reveal: () => {}, emit: () => {} });
  let n = 0;
  const conv = async (src, s) => { const r = await eng.start({ id: "g" + (++n), input: f(src), outDir: dir, settings: Object.assign({ format: "png" }, s) }); if (!r.ok) throw new Error(JSON.stringify(r)); return r; };
  const C = async (src, s, opt) => { const r = await conv(src, s); const k = await corners(r.out, opt); k.r = r; return k; };

  // --- obroty i odbicia ---
  check("bez zmian: RGBY 300×200", (await C("q.png", {})).c === "RGBY");
  let k = await C("q.png", { edit: { rotate: 90 } });
  check("obrót 90° w prawo: BRYG, 200×300", k.c === "BRYG" && k.w === 200 && k.h === 300, k);
  check("obrót 180°: YBGR", (await C("q.png", { edit: { rotate: 180 } })).c === "YBGR");
  check("obrót 270°: GYRB", (await C("q.png", { edit: { rotate: 270 } })).c === "GYRB");
  check("odbicie lewo-prawo: GRYB", (await C("q.png", { edit: { flipH: true } })).c === "GRYB");
  check("odbicie góra-dół: BYRG", (await C("q.png", { edit: { flipV: true } })).c === "BYRG");
  k = await C("q.png", { edit: { rotate: 90, flipH: true } });
  check("obrót 90° + odbicie lewo-prawo (najpierw obrót): RBGY", k.c === "RBGY", k.c);
  check("obrót 90° + odbicie góra-dół: YGBR", (await C("q.png", { edit: { rotate: 90, flipV: true } })).c === "YGBR");
  k = await C("q6.jpg", {});
  check("EXIF 6 z obrotem automatycznym: RGBY 300×200", k.c === "RGBY" && k.w === 300, k);
  k = await C("q6.jpg", { edit: { autoRotate: false } });
  check("EXIF 6 bez obrotu automatycznego: obraz 'na boku' 200×300", k.w === 200 && k.h === 300 && k.c === "GYRB", k);
  check("EXIF 6 + obrót 90° + odbicie: RBGY", (await C("q6.jpg", { edit: { rotate: 90, flipH: true } })).c === "RBGY");

  // --- kadr ---
  k = await C("q.png", { edit: { crop: "ratio", ratioW: 1, ratioH: 1 } });
  check("kadr 1:1 środek: 200×200, wszystkie 4 kolory", k.w === 200 && k.h === 200 && k.c === "RGBY", k);
  k = await C("q.png", { edit: { crop: "ratio", ratioW: 1, ratioH: 2, cropAnchor: "left" } });
  check("kadr 1:2 do lewej: 100×200 tylko lewa połowa (RRBB)", k.w === 100 && k.h === 200 && k.c === "RRBB", k);
  k = await C("q.png", { edit: { crop: "ratio", ratioW: 3, ratioH: 1, cropAnchor: "bottom" } });
  check("kadr 3:1 do dołu: 300×100 tylko dół (BYBY)", k.w === 300 && k.h === 100 && k.c === "BYBY", k);
  k = await C("q.png", { edit: { crop: "margins", ml: 50, mt: 50 } });
  check("marginesy 50% z lewej i z góry: 150×100 sam żółty", k.w === 150 && k.h === 100 && k.c === "YYYY", k);
  k = await C("q.png", { edit: { rotate: 90, crop: "margins", mt: 50 } });
  check("kadr liczony po obrocie (90° + górne 50%): dolna połowa obróconego obrazu (YGYG)", k.w === 200 && k.h === 150 && k.c === "YGYG", k);
  k = await C("q.png", { edit: { crop: "margins", ml: 60, mr: 60 } });
  check("zbyt duże marginesy: bez kadru + ostrzeżenie", k.w === 300 && k.r.warnings.some(w => /too big/.test(w)), k.r.warnings);
  k = await C("frame.png", { edit: { crop: "trim" } });
  check("przytnij brzegi: biała ramka usunięta (300×200)", Math.abs(k.w - 300) <= 2 && Math.abs(k.h - 200) <= 2 && k.c === "RGBY", k);
  k = await C("frame.png", { edit: { crop: "trim" }, size: { mode: "percent", percent: 50 } });
  check("przytnij brzegi + 50%: 150×100", Math.abs(k.w - 150) <= 1 && Math.abs(k.h - 100) <= 1, k);

  // --- zmiana rozmiaru ---
  const dims = async s => { const r = await conv("q.png", { size: s }); return [r.width, r.height, r]; };
  check("procent 50: 150×100", (await dims({ mode: "percent", percent: 50 })).slice(0, 2).join() === "150,100");
  check("dłuższy bok 120: 120×80", (await dims({ mode: "long", long: 120 })).slice(0, 2).join() === "120,80");
  check("px 100×100 zmieść: 100×67", (await dims({ mode: "px", width: 100, height: 100, fit: "fit" })).slice(0, 2).join() === "100,67");
  check("px 100×100 wypełnij: 100×100", (await dims({ mode: "px", width: 100, height: 100, fit: "fill" })).slice(0, 2).join() === "100,100");
  check("px 100×100 bez proporcji (rozciągnij): 100×100", (await dims({ mode: "px", width: 100, height: 100, lock: false })).slice(0, 2).join() === "100,100");
  check("px tylko szerokość 150: 150×100", (await dims({ mode: "px", width: 150, height: 0 })).slice(0, 2).join() === "150,100");
  check("px tylko wysokość 50: 75×50", (await dims({ mode: "px", width: 0, height: 50 })).slice(0, 2).join() === "75,50");
  k = await C("q.png", { size: { mode: "px", width: 300, height: 100, fit: "fill", anchor: "top" } });
  check("wypełnij 300×100 kotwica góra: RRGG? (góra obrazu)", k.c === "RGRG", k.c);
  k = await C("q.png", { size: { mode: "px", width: 300, height: 300, fit: "pad", noEnlarge: false } });
  check("dopełnij 300×300 PNG: przezroczyste pasy (rogi czarne po spłaszczeniu)", k.w === 300 && k.h === 300 && k.c === "KKKK", k);
  k = await C("q.png", { format: "jpg", background: "#ffffff", size: { mode: "px", width: 300, height: 300, fit: "pad", noEnlarge: false } });
  check("dopełnij 300×300 JPG: pasy w kolorze tła (białe)", k.c === "WWWW", k.c);
  let [w1, h1, r1] = await dims({ mode: "px", width: 600, height: 600, fit: "fill", noEnlarge: true });
  check("nie powiększaj: 600×600 wypełnij z obrazu 300×200 -> kwadrat 200×200 + ostrzeżenie", w1 === 200 && h1 === 200 && r1.warnings.some(w => /not enlarged/.test(w)), [w1, h1, r1.warnings]);
  [w1, h1, r1] = await dims({ mode: "px", width: 600, height: 600, fit: "pad", noEnlarge: true });
  check("nie powiększaj + dopełnij 600×600: kwadrat 300×300 z całym obrazem", w1 === 300 && h1 === 300, [w1, h1]);
  [w1, h1, r1] = await dims({ mode: "px", width: 900, height: 300, lock: false, noEnlarge: true });
  check("nie powiększaj + bez proporcji 900×300: proporcje celu 3:1 bez powiększania = 300×100", w1 === 300 && h1 === 100, [w1, h1]);
  [w1, h1, r1] = await dims({ mode: "px", width: 600, height: 600, fit: "fill", noEnlarge: false });
  check("powiększanie dozwolone: 600×600", w1 === 600 && h1 === 600 && !r1.warnings.some(w => /enlarged/.test(w)));
  [w1, h1] = await dims({ mode: "px", width: 120, height: 120, fit: "fill", anchor: "attention" });
  check("wypełnij z inteligentnym kadrem: 120×120", w1 === 120 && h1 === 120);
  // przewidywane wymiary (plan) = rzeczywiste
  const info = await P.probe(sharp, f("q.png"));
  for (const s of [{ mode: "px", width: 900, height: 900, fit: "fill", noEnlarge: true }, { mode: "px", width: 999, height: 500, fit: "pad", noEnlarge: true }, { mode: "percent", percent: 33 }, { mode: "long", long: 250 }, { mode: "px", width: 77, height: 77, fit: "fit" }, { mode: "px", width: 77, height: 33, fit: "fill" }, { mode: "px", width: 0, height: 61 }]) {
    const S = F.sanitize({ size: Object.assign({ noEnlarge: false }, s), edit: { rotate: 90, crop: "ratio", ratioW: 4, ratioH: 5 } });
    const p = G.plan(info, S); const r = await conv("q.png", S);
    check("plan = wynik dla " + JSON.stringify(s), p.outW === r.width && p.outH === r.height, [p.outW, p.outH, r.width, r.height]);
  }

  // --- animacje ---
  k = await C("anim.gif", { format: "gif", size: { mode: "percent", percent: 50 } }, { animated: true });
  check("animacja + zmiana rozmiaru: 3 klatki 30×20", (await sharp(k.r.out).metadata()).pages === 3 && k.w === 30, k);
  k = await C("anim.gif", { format: "gif", edit: { rotate: 180, flipH: true } });
  check("animacja + obrót 180° + odbicie: klatki zostają, piksele BYRG", (await sharp(k.r.out).metadata()).pages === 3 && k.c === "BYRG", k.c);
  k = await C("anim.gif", { format: "webp", edit: { rotate: 90 } });
  check("animacja + obrót 90°: 1 klatka + ostrzeżenie", ((await sharp(k.r.out).metadata()).pages || 1) === 1 && k.r.warnings.some(w => /90°/.test(w)) && k.c === "BRYG", [k.r.warnings, k.c]);
  k = await C("anim.gif", { format: "gif", edit: { crop: "ratio", ratioW: 1, ratioH: 1 } });
  check("animacja + kadr 1:1: 3 klatki 40×40", (await sharp(k.r.out).metadata()).pages === 3 && k.w === 40, k);

  // --- SVG: rasteryzacja w docelowej rozdzielczości ---
  const sinfo = await P.probe(sharp, f("logo.svg"));
  check("SVG: powiększenie rasteryzacji przy 2000 px", G.svgScale(sinfo, F.sanitize({ size: { mode: "px", width: 2000, height: 0 } })) === 10);
  k = await C("logo.svg", { size: { mode: "px", width: 2000, height: 0, noEnlarge: true } });
  check("SVG 200×120 -> 2000×1200 mimo 'nie powiększaj' (wektor)", k.w === 2000 && k.h === 1200 && k.c === "RGBY" && !k.r.warnings.some(w => /enlarged/.test(w)), [k.w, k.h, k.r.warnings]);

  // --- DPI ---
  for (const fm of ["jpg", "png", "tiff"]) {
    const r = await conv("q6.jpg", { format: fm, edit: { dpi: 300 } }); const m = await sharp(r.out).metadata();
    check("DPI 300 w " + fm.toUpperCase() + " i bez EXIF", Math.round(m.density) === 300 && !m.exif, [m.density, !!m.exif]);
  }
  const rw = await conv("q.png", { format: "webp", edit: { dpi: 300 } });
  check("DPI w WebP: ostrzeżenie", rw.warnings.some(w => /does not store DPI/.test(w)));

  // --- podgląd: obraz "przed" w tej samej geometrii ---
  const pv = await eng.preview(f("q.png"), { format: "jpg", edit: { crop: "ratio", ratioW: 1, ratioH: 1 }, size: { mode: "px", width: 100, height: 100, fit: "fill" } });
  const bm = await sharp(Buffer.from(pv.before.data)).metadata();
  check("podgląd: 'przed' w tej samej geometrii (100×100 PNG), stopka z oryginałem 300×200", pv.ok && pv.geometry && bm.width === 100 && bm.height === 100 && pv.before.width === 300, [bm.width, pv.before.width]);
  const pv0 = await eng.preview(f("q.png"), { format: "jpg" });
  check("podgląd bez zmian geometrii: 'przed' = oryginalny plik", !pv0.geometry && Buffer.from(pv0.before.data).equals(fs.readFileSync(f("q.png"))));
  const pvd = await eng.preview(f("q.png"), { format: "jpg", edit: { dpi: 300 } });
  const ed = await eng.estimate(f("q.png"), { format: "jpg", edit: { dpi: 300 } }), cd = await conv("q.png", { format: "jpg", edit: { dpi: 300 } });
  check("rozmiar z DPI (dokładny) = rozmiar zapisanego pliku", ed.exact && ed.size === fs.statSync(cd.out).size, [ed.size, fs.statSync(cd.out).size]);

  // --- szybki podgląd i szacowanie rozmiaru (wolne ustawienia) ---
  const big = f("big.jpg");
  { const W = 2400, H = 1800, raw = Buffer.alloc(W * H * 3); for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; raw[i * 3] = (x / 7 + ((i * 7919) % 29)) & 255; raw[i * 3 + 1] = (y / 6 + Math.sin(x / 40) * 50 + 60) & 255; raw[i * 3 + 2] = 180; }
    await sharp(raw, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 90 }).toFile(big); }
  const slow = { format: "avif", avif: { quality: 50, effort: 9 } };
  let t0 = Date.now(); const pq = await eng.preview(big, slow, 1024); const pms = Date.now() - t0;
  check("podgląd AVIF wysiłek 9: obraz w rozmiarze ekranu (≤ 1024), pełne wymiary znane", pq.ok && Math.max(pq.after.width, pq.after.height) === 1024 && pq.after.fullW === 2400 && pq.after.fullH === 1800 && pq.scale < 0.5, [pq.after.width, pq.after.fullW, pq.scale]);
  check("podgląd AVIF wysiłek 9: szybko (< 8 s na 1 wątku)", pms < 8000, pms);
  t0 = Date.now(); const es1 = await eng.estimate(big, slow); const ems = Date.now() - t0;
  check("rozmiar AVIF wysiłek 9: szacunek z próbek (≈) w rozsądnym czasie", es1.ok && !es1.exact && ems < 15000, [es1.exact, ems]);
  const realSlow = await eng.start({ id: "slow1", input: big, outDir: dir, settings: { format: "avif", avif: { quality: 50, effort: 6 } } });
  const es2 = await eng.estimate(big, { format: "avif", avif: { quality: 50, effort: 6 } });
  const err = Math.abs(es2.size - realSlow.size) / realSlow.size;
  check("szacunek AVIF wysiłek 6 vs prawdziwy plik: błąd < 25%", err < 0.25, [es2.exact, es2.size, realSlow.size, Math.round(err * 100) + "%"]);
  // zdjęcie z gładkim tłem i szczegółowym środkiem (jak ptak użytkownika): stara metoda myliła się o -51%
  { const W = 1600, H = 1000, raw = Buffer.alloc(W * H * 3);
    for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0, cx = x - 800, cy = y - 500, inner = cx * cx / 160000 + cy * cy / 40000 < 1;
      const v = inner ? ((i * 2654435761) >>> 24) : 90 + (x >> 6); raw[i * 3] = v; raw[i * 3 + 1] = inner ? (v * 7) & 255 : 110 + (y >> 6); raw[i * 3 + 2] = inner ? (v * 13) & 255 : 70; }
    const bird = f("bird.jpg"); await sharp(raw, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 92 }).toFile(bird);
    for (const st of [{ format: "avif", avif: { quality: 50, effort: 7 } }, { format: "avif", avif: { lossless: true, effort: 7 } }]) {
      const e = await eng.estimate(bird, st), r = await eng.start({ id: "bird" + st.avif.effort + st.avif.lossless, input: bird, outDir: dir, settings: st });
      const er = Math.abs(e.size - r.size) / r.size;
      check("szacunek przy gładkim tle + szczegółach (" + (st.avif.lossless ? "bezstratny" : "q50") + " e7): błąd < 12%", !e.exact && er < 0.12, [e.size, r.size, Math.round(er * 100) + "%"]);
    } }
  console.log(`  (podgląd AVIF e9: ${pms} ms, szacunek: ${ems} ms, błąd szacunku e6: ${Math.round(err * 100)}%)`);
  const ll = await eng.preview(big, { format: "avif", avif: { lossless: true, effort: 9 } }, 1024);
  check("podgląd AVIF bezstratny: bez kodowania", ll.ok && ll.lossless);
  const rg = await eng.region(big, slow, { x: 1000, y: 800, w: 300, h: 200 });
  const rgm = await sharp(Buffer.from(rg.after)).metadata();
  check("fragment w pełnej rozdzielczości: 300×200 AVIF z miejsca 1000,800", rg.ok && rg.rect.x === 1000 && rgm.width === 300 && rgm.height === 200 && rg.mime === "image/avif", [rg.rect, rgm.width, rgm.format]);

  eng.dispose();
  console.log(`t_geom: ${ok} OK, ${bad} błędów`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
