// Test zakładek ROZMIAR i EDYCJA (etap d) w Chromium z prawdziwym silnikiem: presety, własne presety, tryby rozmiaru,
// obrót/odbicie/kadr/DPI, podgląd w tej samej geometrii, limit YouTube 2 MB, konwersja z ustawieniami, PL.
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const sharp = require("sharp");
const { launch } = require("./harness");
const { makeSamples } = require("./samples");

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimge-"));
  const S = await makeSamples(sharp, dir);
  // duże "zdjęcie" z szumem 3000×2000 (JPG wysokiej jakości ma > 2 MB po konwersji do PNG)
  const W = 3000, H = 2000, raw = Buffer.alloc(W * H * 3); for (let i = 0; i < raw.length; i++) raw[i] = (i * 2654435761 >>> 24) & 255;
  await sharp(raw, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 98 }).toFile(path.join(dir, "noise.jpg"));
  const H1 = await launch({ w: 1280, h: 860 });
  const { page, fr, st } = H1;
  st.pick = [S.photo, S.exif, path.join(dir, "noise.jpg")]; await fr.click("#bAdd");
  const pv = () => fr.waitForFunction(() => document.getElementById("cmp").classList.contains("has") && document.getElementById("pbusy").hidden && !/…/.test(document.getElementById("fA").textContent), null, { timeout: 30000 }).then(() => page.waitForTimeout(150));
  const fA = () => fr.textContent("#fA");
  const settled = async re => { try { await fr.waitForFunction(r => new RegExp(r).test(document.getElementById("fA").textContent) && document.getElementById("pbusy").hidden && !/…/.test(document.getElementById("fA").textContent), re, { timeout: 30000 }); } catch (e) { console.log("  stan przy błędzie:", re, "|", await fr.textContent("#fA"), "|", await fr.evaluate(() => JSON.stringify({ size: S.size, edit: S.edit, pbusy: !document.getElementById("pbusy").hidden }))); throw e; } await page.waitForTimeout(150); };
  await pv();

  // --- ROZMIAR ---
  await fr.click("[data-tab=size]");
  check("ROZMIAR: domyślnie 'Oryginalny', 14 gotowych presetów", (await fr.$eval("#panel .seg button.on", b => b.textContent)) === "Original" && (await fr.$$eval("#panel select:first-of-type option", o => o.length)) >= 15);
  await fr.selectOption("#panel select >> nth=0", "cover3000");
  await settled("^WebP · 800×800");
  check("okładka 3000×3000 z obrazu 1200×800: kwadrat 800×800 bez powiększania + ostrzeżenie", /not enlarged/.test(await fr.textContent("#pwarn")), await fr.textContent("#pwarn"));
  check("linia wyniku: 1200×800 → 800×800", /Selected file: 1200×800 → 800×800/.test(await fr.textContent("#resline")), await fr.textContent("#resline"));
  await fr.selectOption("#panel select >> nth=0", "igpt");
  await settled("^WebP · 1080×1350");
  check("Instagram 4:5: wynik 1080×1350, linia wyniku zgodna", /→ 1080×1350/.test(await fr.textContent("#resline")));
  check("podgląd: 'przed' w tej samej geometrii (stopka)", /same size and crop/.test(await fr.textContent("#fB")));
  const imgs = await fr.$$eval("#cmp img:not(.det)", a => a.map(i => [i.naturalWidth, i.naturalHeight]));
  check("podgląd: oba obrazy w tym samym rozmiarze ekranowym o proporcjach 4:5", imgs.length >= 2 && imgs.filter(d => d[0]).every(d => d[0] === imgs[0][0] && d[1] === imgs[0][1] && Math.abs(d[0] / d[1] - 0.8) < 0.01), imgs);
  // tryby
  const seg = async n => { await fr.click(`#panel .seg button:has-text("${n}")`); await page.waitForTimeout(100); };
  await seg("Percent"); await settled("^WebP · 600×400");
  check("Procent: domyślnie 50% -> 600×400, preset odznaczony", (await fr.$eval("#panel select", s => s.value)) === "");
  await seg("Long edge"); await fr.fill("#panel input[type=number]", "500"); await fr.press("#panel input[type=number]", "Enter");
  await settled("^WebP · 500×333");
  check("Dłuższy bok 500 -> 500×333", true);
  await seg("Pixels");
  await fr.fill("#panel input[type=number] >> nth=0", "400"); await fr.press("#panel input[type=number] >> nth=0", "Enter");
  await fr.fill("#panel input[type=number] >> nth=1", "0"); await fr.press("#panel input[type=number] >> nth=1", "Enter");
  await settled("^WebP · 400×267");
  check("Piksele: tylko szerokość 400 -> 400×267, wybór dopasowania nieaktywny", await fr.$eval("#panel select >> nth=1", s => s.disabled));
  await fr.fill("#panel input[type=number] >> nth=1", "400"); await fr.press("#panel input[type=number] >> nth=1", "Enter");
  await settled("^WebP · 400×400");   // tryb "wypełnij" został z presetu Instagram
  check("Wypełnij 400×400 (tryb z poprzedniego presetu)", (await fr.$eval("#panel select >> nth=1", s => s.value)) === "fill");
  await fr.selectOption("#panel select >> nth=1", "fit"); await settled("^WebP · 400×267");
  check("Zmieść w 400×400: 400×267", true);
  await fr.selectOption("#panel select >> nth=1", "pad"); await settled("^WebP · 400×400");
  check("Dopełnij: informacja o przezroczystych pasach", /transparent/.test(await fr.textContent("#panel")));
  await fr.uncheck("#panel label.chk:has-text('Keep proportions') input"); await settled("^WebP · 400×400");
  check("Bez proporcji: dopasowanie nieaktywne", await fr.$eval("#panel select >> nth=1", s => s.disabled));
  // własny preset
  await fr.fill("#panel input[type=text]", "Mój kwadrat 400");
  await fr.click("#panel button:has-text('Save')");
  check("własny preset zapisany i wybrany (★)", (await fr.$eval("#panel select >> nth=0", s => s.selectedOptions[0].textContent)) === "★ Mój kwadrat 400");
  check("własny preset w localStorage", await fr.evaluate(() => JSON.parse(localStorage.jaybs_img_sizepresets)[0].size.width === 400));
  await fr.selectOption("#panel select >> nth=0", "web"); await page.waitForTimeout(200);
  await fr.selectOption("#panel select >> nth=0", { label: "★ Mój kwadrat 400" }); await settled("^WebP · 400×400");
  check("wczytanie własnego presetu przywraca ustawienia (bez proporcji)", !(await fr.$eval("#panel label.chk:has-text('Keep proportions') input", i => i.checked)));
  await fr.click("#panel button:has-text('Delete')");
  check("usunięcie własnego presetu", (await fr.evaluate(() => JSON.parse(localStorage.jaybs_img_sizepresets).length)) === 0 && /deleted/.test(await fr.textContent("#sum")));
  // YouTube: limit 2 MB na dużym pliku zapisanym jako PNG
  await fr.click("#qlist .row:nth-child(3)"); await pv();
  await fr.selectOption("#panel select >> nth=0", "yt");
  await fr.click("[data-tab=format]"); await fr.selectOption("#panel select", "png");
  await settled("^PNG · 1280×720");
  check("YouTube + PNG z szumem: ostrzeżenie o limicie 2 MB", /Too big for “YouTube thumbnail/.test(await fr.textContent("#pwarn")), await fr.textContent("#pwarn"));
  await fr.selectOption("#panel select", "jpg"); await settled("^JPG · 1280×720");
  check("YouTube + JPG: bez ostrzeżenia o limicie", (await fr.$eval("#pwarn", e => e.hidden || !/Too big/.test(e.textContent))), await fr.textContent("#pwarn"));

  // --- EDYCJA ---
  await fr.click("#qlist .row:nth-child(1)"); await pv();
  await fr.click("[data-tab=size]"); await seg("Original");
  await fr.click("[data-tab=edit]");
  await fr.click("#panel .seg button:has-text('90° ↻')"); await settled("^JPG · 800×1200");
  check("obrót 90°: 800×1200", true);
  await fr.click("#panel .seg button:has-text('mirror')");
  check("przycisk odbicia wciśnięty", await fr.$eval("#panel .seg button:has-text('mirror')", b => b.classList.contains("on")));
  await fr.selectOption("#panel select >> nth=0", "ratio"); await fr.selectOption("#panel select >> nth=1", "16:9");
  await settled("^JPG · 800×450");
  check("kadr 16:9 po obrocie: 800×450", true);
  await fr.selectOption("#panel select >> nth=1", "custom");
  check("własne proporcje: dwa pola liczbowe", (await fr.$$("#panel input[type=number]")).length === 2);
  await fr.selectOption("#panel select >> nth=0", "margins");
  await fr.fill("#panel .marg input >> nth=0", "25"); await fr.press("#panel .marg input >> nth=0", "Enter");
  await settled("^JPG · 800×900");
  check("marginesy: góra 25% -> 800×900", true);
  await fr.selectOption("#panel select >> nth=0", "trim"); await settled("^JPG");
  check("przytnij brzegi: suwak tolerancji", !!(await fr.$("#panel input[type=range]")));
  await fr.selectOption("#panel select >> nth=0", "none");
  await fr.selectOption("#panel select >> nth=-1", "300"); await page.waitForTimeout(300);
  check("DPI 300: rozmiar wydruku w cm", /Print size at 300 DPI: 6\.8 × 10\.2 cm/.test(await fr.textContent("#panel")), await fr.textContent("#panel"));
  // EXIF wyłączony na zdjęciu z obrotem
  await fr.click("#qlist .row:nth-child(2)"); await pv();
  await fr.click("#panel .seg button:has-text('0°')"); await fr.click("#panel .seg button:has-text('mirror')");
  await settled("^JPG · 100×200");
  await fr.uncheck("#panel label.chk:has-text('Auto-rotate') input"); await settled("^JPG · 200×100");
  check("wyłączony obrót wg EXIF: zdjęcie 'na boku' 200×100", true);
  await fr.check("#panel label.chk:has-text('Auto-rotate') input");

  // --- konwersja z ustawieniami: kadr 1:1 + 300 DPI + rozmiar 256 ---
  await fr.selectOption("#panel select >> nth=0", "ratio"); await fr.selectOption("#panel select >> nth=1", "1:1");
  await fr.click("[data-tab=size]"); await seg("Pixels");
  await fr.fill("#panel input[type=number] >> nth=0", "256"); await fr.press("#panel input[type=number] >> nth=0", "Enter");
  await fr.fill("#panel input[type=number] >> nth=1", "256"); await fr.press("#panel input[type=number] >> nth=1", "Enter");
  await fr.check("#panel label.chk:has-text('Keep proportions') input");
  await fr.uncheck("#panel label.chk:has-text('Don') input");
  const out = path.join(dir, "out"); fs.mkdirSync(out); st.dir = out;
  await fr.click("[data-tab=out]"); await fr.click("#panel button:has-text('Choose')");
  await fr.click("#bGo"); await fr.waitForSelector("#report", { timeout: 60000 });
  const files = fs.readdirSync(out).sort();
  const metas = await Promise.all(files.map(f => sharp(path.join(out, f)).metadata()));
  check("konwersja: 3 pliki JPG 256×256, 300 DPI, bez EXIF", files.length === 3 && metas.every(m => m.width === 256 && m.height === 256 && Math.round(m.density) === 300 && !m.exif), metas.map(m => [m.width, m.height, m.density, !!m.exif]));
  await fr.press("#report button.pri", "Escape");
  check("ustawienia ROZMIAR/EDYCJA zapamiętane", await fr.evaluate(() => { const s = JSON.parse(localStorage.jaybs_img_settings).s; return s.size.width === 256 && s.edit.dpi === 300 && s.edit.crop === "ratio" && s.edit.flipH === false; }));

  // --- PL ---
  await page.evaluate(() => JI18N.setLang("pl", { broadcast: true })); await page.waitForTimeout(300);
  await fr.click("[data-tab=size]");
  check("PL: ROZMIAR po polsku", /Zachowaj proporcje/.test(await fr.textContent("#panel")) && /Piksele/.test(await fr.textContent("#panel")));
  await page.screenshot({ path: path.join(process.env.SHOTS || dir, "size_pl.png") });
  await fr.click("[data-tab=edit]");
  check("PL: EDYCJA po polsku", /Obracaj wg EXIF/.test(await fr.textContent("#panel")) && /Rozmiar wydruku/.test(await fr.textContent("#panel")) === false || /Kadr/.test(await fr.textContent("#panel")));
  await page.screenshot({ path: path.join(process.env.SHOTS || dir, "edit_pl.png") });

  check("brak błędów w konsoli", H1.errors.length === 0, H1.errors);
  console.log(`t_edit: ${ok} OK, ${bad} błędów`);
  await H1.close();
  if (!process.env.KEEP) fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
