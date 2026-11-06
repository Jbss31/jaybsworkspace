// Testy znaku wodnego (etap e): tekst i obraz, 9 położeń + kafelki, wielkość względna, krycie, animacja,
// podgląd (przed bez znaku, po ze znakiem), fragment 100%, brak pliku logo, interfejs i tłumaczenia.
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const sharp = require("sharp");
const { createImageEngine } = require(path.join(ROOT, "image/engine"));
const { launch } = require("./harness");

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };

// prostokąt pikseli różniących się od jednolitego tła (r,g,b) - gdzie jest znak wodny
async function diffBox(input, bg, frame, crop) {
  let img = sharp(input, frame !== undefined ? { page: frame } : {}).removeAlpha();
  if (crop) img = img.extract(crop);
  const r = await img.raw().toBuffer({ resolveWithObject: true });
  const W = r.info.width, H = r.info.height, c = r.info.channels;
  let x0 = W, y0 = H, x1 = -1, y1 = -1, n = 0;
  const q = [0, 0, 0, 0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * c;
    if (Math.abs(r.data[i] - bg[0]) + Math.abs(r.data[i + 1] - bg[1]) + Math.abs(r.data[i + 2] - bg[2]) > 40) {
      n++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); q[(y < H / 2 ? 0 : 2) + (x < W / 2 ? 0 : 1)]++;
    }
  }
  return { W, H, n, x0, y0, x1, y1, cx: (x0 + x1) / 2 / W, cy: (y0 + y1) / 2 / H, w: x1 - x0 + 1, h: y1 - y0 + 1, q };
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgw-"));
  const f = n => path.join(dir, n);
  const BG = [40, 60, 90];
  await sharp({ create: { width: 800, height: 600, channels: 3, background: { r: BG[0], g: BG[1], b: BG[2] } } }).png().toFile(f("a.png"));
  await sharp({ create: { width: 3200, height: 2400, channels: 3, background: { r: BG[0], g: BG[1], b: BG[2] } } }).png().toFile(f("big.png"));
  await sharp({ create: { width: 100, height: 50, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } } }).png().toFile(f("logo.png"));
  // klatki różnią się kropką w prawym dolnym rogu (identyczne klatki koder GIF by połączył)
  const frames = await Promise.all([0, 1, 2].map(i => sharp({ create: { width: 200, height: 150, channels: 3, background: { r: BG[0], g: BG[1], b: BG[2] } } })
    .composite([{ input: { create: { width: 6, height: 6, channels: 3, background: ["#f00", "#0f0", "#00f"][i] } }, left: 190, top: 140 }]).raw().toBuffer()));
  await sharp(Buffer.concat(frames), { raw: { width: 200, height: 450, channels: 3, pageHeight: 150 } }).gif().toFile(f("anim.gif"));
  const eng = createImageEngine({ fork: () => cp.fork(path.join(ROOT, "image/worker.js"), [], { serialization: "advanced" }), pickFiles: async () => [], pickDir: async () => null, pickFolder: async () => [], reveal: () => {}, emit: () => {} });
  const out = f("out"); fs.mkdirSync(out);
  let k = 0;
  const conv = async (input, st) => { const r = await eng.start({ id: "w" + (++k), input, outDir: out, settings: Object.assign({ format: "png" }, st) }); if (!r.ok) throw new Error(JSON.stringify(r)); return r; };
  const text = o => ({ mark: Object.assign({ type: "text", text: "© Jaybs 2026", colour: "#ffffff", opacity: 1, size: 6, margin: 3, shadow: false }, o) });

  // położenia
  const POS = { "top-left": [0, 0], top: [1, 0], "top-right": [2, 0], left: [0, 1], centre: [1, 1], right: [2, 1], "bottom-left": [0, 2], bottom: [1, 2], "bottom-right": [2, 2] };
  const wrong = [];
  for (const [p, [gx, gy]] of Object.entries(POS)) {
    const b = await diffBox((await conv(f("a.png"), text({ position: p }))).out, BG);
    if (b.n < 100 || Math.floor(b.cx * 3) !== gx || Math.floor(b.cy * 3) !== gy) wrong.push([p, b.cx.toFixed(2), b.cy.toFixed(2), b.n]);
  }
  check("tekst: 9 położeń w dobrym miejscu", wrong.length === 0, wrong);
  let b = await diffBox((await conv(f("a.png"), text({ position: "bottom-right", margin: 3 }))).out, BG);
  check("margines 3% krótszego boku (18 px) od prawej i dołu", Math.abs((800 - 1 - b.x1) - 18) <= 8 && Math.abs((600 - 1 - b.y1) - 18) <= 10, [800 - 1 - b.x1, 600 - 1 - b.y1]);
  check("wysokość liter ~6% krótszego boku", b.h >= 600 * 0.06 * 0.6 && b.h <= 600 * 0.06 * 1.3, b.h);
  const big = await diffBox((await conv(f("big.png"), text({ position: "bottom-right" }))).out, BG);
  check("większy obraz -> znak proporcjonalnie większy (×4)", Math.abs(big.w / b.w - 4) < 0.4 && Math.abs(big.h / b.h - 4) < 0.6, [big.w / b.w, big.h / b.h]);
  b = await diffBox((await conv(f("a.png"), text({ position: "tile", size: 4 }))).out, BG);
  check("kafelki: znak w każdej ćwiartce", b.q.every(n => n > 200), b.q);
  // krycie i kolor (bez wygładzania: duży kwadrat z logo)
  const lr = await conv(f("a.png"), { mark: { type: "image", image: f("logo.png"), imageSize: 25, opacity: 0.5, position: "centre", margin: 0 } });
  b = await diffBox(lr.out, BG);
  check("logo: szerokość 25% obrazu (200 px), proporcje zachowane", Math.abs(b.w - 200) <= 1 && Math.abs(b.h - 100) <= 1, [b.w, b.h]);
  const px = (await sharp(lr.out).raw().toBuffer({ resolveWithObject: true }));
  const ci = (300 * 800 + 400) * px.info.channels;
  const want = [Math.round(255 * 0.5 + BG[0] * 0.5), Math.round(BG[1] * 0.5), Math.round(BG[2] * 0.5)];
  check("logo: krycie 50% (kolor wymieszany z tłem)", [0, 1, 2].every(i => Math.abs(px.data[ci + i] - want[i]) <= 3), [[...px.data.subarray(ci, ci + 3)], want]);
  // JPG: znak nałożony na wynik w docelowym rozmiarze
  let r = await conv(f("a.png"), Object.assign({ format: "jpg", size: { mode: "px", width: 400, height: 300, lock: true } }, text({ position: "bottom-left" })));
  b = await diffBox(r.out, BG);
  check("JPG po zmniejszeniu do 400×300: znak w lewym dolnym rogu, proporcjonalny", b.W === 400 && b.cx < 0.5 && b.cy > 0.8 && b.h <= 300 * 0.06 * 1.4, [b.W, b.cx, b.cy, b.h]);
  // animacja: znak na każdej klatce
  r = await conv(f("anim.gif"), Object.assign({ format: "gif", keepAnimation: true }, text({ position: "top-left", size: 10 })));
  const m = await sharp(r.out).metadata();
  const fb = []; for (let i = 0; i < 3; i++) fb.push(await diffBox(r.out, BG, i, { left: 0, top: 0, width: 150, height: 100 }));
  check("animacja GIF: 3 klatki, znak na każdej w tym samym miejscu", m.pages === 3 && fb.every(x => x.n > 50 && x.cx < 0.6 && x.cy < 0.5 && Math.abs(x.x0 - fb[0].x0) <= 1), fb.map(x => [x.n, x.x0, x.y0]));
  // brak pliku logo -> ostrzeżenie, plik zapisany bez znaku
  r = await conv(f("a.png"), { mark: { type: "image", image: f("nie-ma.png") } });
  check("brak pliku logo: ostrzeżenie, zapis bez znaku", r.warnings.some(w => /watermark image cannot be read/.test(w)) && (await diffBox(r.out, BG)).n === 0, r.warnings);
  r = await conv(f("a.png"), text({ text: "Bardzo długi napis ".repeat(8), size: 10 }));
  check("za długi tekst: ostrzeżenie", r.warnings.some(w => /wider than the picture/.test(w)), r.warnings);
  r = await conv(f("a.png"), text({ type: "none" }));
  check("bez znaku wodnego: obraz bez zmian", (await diffBox(r.out, BG)).n === 0);
  r = await conv(f("a.png"), text({ text: "   " }));
  check("pusty tekst = brak znaku", (await diffBox(r.out, BG)).n === 0);
  r = await conv(f("a.png"), text({ text: "<b>&\"'</b>", position: "centre" }));
  check("znaki specjalne w tekście nie psują SVG", (await diffBox(r.out, BG)).n > 100);

  // podgląd: "przed" bez znaku, "po" ze znakiem (także dla formatu bezstratnego, gdzie "po" zwykle = "przed")
  for (const fmt of ["png", "webp"]) {
    const pv = await eng.preview(f("a.png"), Object.assign({ format: fmt }, text({ position: "centre", size: 10 })), 1024);
    const bb = await diffBox(Buffer.from(pv.before.data), BG), ab = await diffBox(Buffer.from(pv.after.data), BG);
    check("podgląd " + fmt + ": przed bez znaku, po ze znakiem", pv.ok && bb.n === 0 && ab.n > 100 && !pv.lossless, [bb.n, ab.n, pv.lossless]);
  }
  // fragment 100% (zoom) ze znakiem
  const rg = await eng.region(f("a.png"), Object.assign({ format: "png" }, text({ position: "centre", size: 10 })), { x: 300, y: 250, w: 200, h: 100 });
  check("fragment 100%: znak wodny w 'po', nie w 'przed'", rg.ok && (await diffBox(Buffer.from(rg.after), BG)).n > 100 && (await diffBox(Buffer.from(rg.before), BG)).n === 0, rg.ok ? Object.keys(rg) : rg);
  // szacunek rozmiaru uwzględnia znak
  const e0 = await eng.estimate(f("a.png"), { format: "png" }), e1 = await eng.estimate(f("a.png"), Object.assign({ format: "png" }, text({ position: "tile" })));
  check("szacunek rozmiaru ze znakiem wodnym większy", e1.size > e0.size, [e0.size, e1.size]);
  eng.dispose();

  // --- interfejs ---
  const H = await launch();
  const { page, fr, st } = H;
  st.pick = [f("a.png")]; await fr.click("#bAdd");
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 1 && document.getElementById("pbusy").hidden && document.getElementById("cmp").classList.contains("has"), null, { timeout: 15000 });
  await fr.click("[data-tab=mark]");
  await fr.click("#panel .seg button:has-text('text')");
  await fr.fill("#mtext", "© Test");
  await fr.click("#panel .pgrid button >> nth=0");
  await page.waitForTimeout(1500);
  await fr.waitForFunction(() => document.getElementById("pbusy").hidden, null, { timeout: 15000 });
  const saved = await fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_settings")).s.mark);
  check("UI: ustawienia znaku zapisane", saved.type === "text" && saved.text === "© Test" && saved.position === "top-left", saved);
  check("UI: siatka położeń pokazuje wybór", await fr.$eval("#panel .pgrid button >> nth=0", x => x.classList.contains("on")).catch(() => fr.evaluate(() => document.querySelector("#panel .pgrid button").classList.contains("on"))));
  await fr.click("#panel .seg button:has-text('image')");
  st.pick = [f("logo.png")]; await fr.click("#panel button:has-text('Choose…')"); await page.waitForTimeout(400);
  check("UI: wybrane logo", (await fr.textContent("#mimg")) === "logo.png");
  await page.evaluate(() => JI18N.setLang("pl", { broadcast: true })); await page.waitForTimeout(300);
  const pl = await fr.textContent("#panel");
  check("UI PL: zakładka ZNAK WODNY po polsku", /Położenie/.test(pl) && /Krycie/.test(pl) && /Obraz/.test(pl), pl.slice(0, 300));
  await page.screenshot({ path: path.join(process.env.SHOTS || dir, "mark_pl.png") });
  check("UI: brak błędów w konsoli", H.errors.length === 0, H.errors);
  await H.close();

  console.log(`t_mark: ${ok} OK, ${bad} błędów`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
