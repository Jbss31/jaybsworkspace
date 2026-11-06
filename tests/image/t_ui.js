// Test interfejsu Image Convertera (etap b) w Chromium z prawdziwym silnikiem: dodawanie, podgląd, ustawienia, zoom, konwersja, język.
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const sharp = require("sharp");
const { launch } = require("./harness");
const { makeSamples } = require("./samples");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgui-"));
  const S = await makeSamples(sharp, dir);
  const out = path.join(dir, "wynik"); fs.mkdirSync(out);
  const H = await launch({ collect: true });
  const { page, fr, st } = H;
  const eng = await fr.textContent("#eng");
  check("silnik: wersje sharp/libvips w pasku stanu", /sharp \d.*libvips \d/.test(eng), eng);

  // dodawanie plików (okno wyboru = atrapa)
  st.pick = [S.png, S.gif, S.exif, S.photo, S.broken, S.bmp, S.svg, S.txt];
  await fr.click("#bAdd");
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 7 && ![...document.querySelectorAll("#qlist .i")].some(e => /reading/.test(e.textContent)), null, { timeout: 10000 });
  const rows = await fr.$$eval("#qlist .row", r => r.map(x => ({ n: x.querySelector(".n").textContent, i: x.querySelector(".i").textContent, m: (x.querySelector(".m") || {}).textContent || "", err: x.classList.contains("err") })));
  check("lista: 7 obrazów (plik .txt pominięty)", rows.length === 7, rows.map(r => r.n));
  check("lista: info PNG 320×200", /PNG · 320×200/.test(rows[0].i), rows[0].i);
  check("lista: GIF 6 klatek", /6 frames/.test(rows[1].i), rows[1].i);
  check("lista: uszkodzony plik oznaczony błędem", rows[4].err && /Not a supported image/.test(rows[4].m), rows[4]);
  check("lista: uszkodzony BMP oznaczony błędem", rows[5].err && /Not a supported image/.test(rows[5].m), rows[5]);
  check("komunikat o pominiętym pliku", /Skipped 1 file/.test(await fr.textContent("#sum")), await fr.textContent("#sum"));

  // podgląd pierwszego pliku (domyślnie WebP)
  const waitPv = async () => { await fr.waitForFunction(() => document.getElementById("cmp").classList.contains("has") && document.getElementById("pbusy").hidden && !/…/.test(document.getElementById("fA").textContent) && [...document.querySelectorAll("#cmp img:not(.det)")].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 30000 }); await page.waitForTimeout(80); };
  await waitPv();
  check("podgląd: wybrany pierwszy plik", await fr.$eval("#qlist .row.sel .n", e => e.textContent) === "alpha.png");
  const fA1 = await fr.textContent("#fA");
  check("podgląd: stopka 'po' z formatem, wymiarami i rozmiarem", /^WebP · 320×200 · \d+ kB \(−\d+%\)$/.test(fA1), fA1);
  check("podgląd: stopka 'przed'", /^PNG · 320×200 · \d+ kB$/.test(await fr.textContent("#fB")));
  check("szacowany rozmiar w ustawieniach", /Size after conversion:/.test(await fr.textContent("#est")));

  // zmiana formatu na JPG -> ostrzeżenie o tle, typ obrazu 'po'
  await fr.selectOption("#panel select", "jpg");
  await fr.waitForFunction(() => /^JPG/.test(document.getElementById("fA").textContent), null, { timeout: 10000 }); await waitPv();
  check("JPG: ostrzeżenie o tle w miejscu przezroczystości", /Transparency replaced/.test(await fr.textContent("#est")));
  check("JPG: pola Jakość/Chroma/Progressive/mozjpeg", (await fr.$$("#panel input[type=range]")).length === 1 && (await fr.$$("#panel input[type=checkbox]")).length === 3);
  const sizeOf = async () => { const t = await fr.textContent("#fA"); const m = /· (?:≈ )?([\d.,]+) (kB|MB)/.exec(t); return m ? parseFloat(m[1].replace(",", ".")) * (m[2] === "MB" ? 1024 : 1) : NaN; };
  // jakość suwakiem (zdarzenie change) na zdjęciu
  await fr.click("#qlist .row:nth-child(4)"); await waitPv();
  const s85 = await sizeOf();
  await fr.$eval("#panel input[type=range]", i => { i.value = 30; i.dispatchEvent(new Event("input")); i.dispatchEvent(new Event("change")); });
  await fr.waitForFunction(() => document.querySelector("#panel .s span").textContent === "30", null, { timeout: 3000 });
  await page.waitForTimeout(300); await fr.waitForFunction(() => document.getElementById("pbusy").hidden, null, { timeout: 15000 }); await page.waitForTimeout(500); await waitPv();
  const s30 = await sizeOf();
  check("jakość 30 daje mniejszy plik niż 85", s30 < s85, [s30, s85]);
  check("ustawienia zapamiętane w localStorage", await fr.evaluate(() => JSON.parse(localStorage.jaybs_img_settings).s.jpg.quality) === 30);

  // porównanie: tryb obok siebie, zoom
  await fr.click("#pSide");
  check("tryb obok siebie: dwa panele", (await fr.$$(".cmp-pane")).length === 2);
  await fr.click("#pSlider");
  check("tryb suwak: jeden panel z linią", (await fr.$$(".cmp-pane")).length === 1 && !!(await fr.$(".cmp-split")));
  await fr.click("#z100");
  check("100% = rzeczywiste piksele", (await fr.textContent("#zoomv")) === "100%");
  await fr.click("#zIn");
  check("powiększ: 125%", (await fr.textContent("#zoomv")) === "125%");
  const pane = await fr.$(".cmp-pane"), bb = await pane.boundingBox();
  // kółko myszy
  await page.mouse.move(bb.x + bb.width * 0.3, bb.y + bb.height * 0.4); await page.mouse.wheel(0, 200); await page.waitForTimeout(50);
  check("kółko myszy pomniejsza", (await fr.textContent("#zoomv")) === "100%", await fr.textContent("#zoomv"));
  // przeciąganie linii suwaka
  await fr.click("#zFit");
  const sp = await (await fr.$(".cmp-split")).boundingBox();
  await page.mouse.move(sp.x + sp.width / 2, sp.y + sp.height / 2); await page.mouse.down(); await page.mouse.move(bb.x + bb.width * 0.2, sp.y + sp.height / 2, { steps: 4 }); await page.mouse.up();
  const clip = await fr.$eval(".cmp-layer.a", e => e.style.clipPath);
  const sx = +(/inset\(0px 0px 0px (\d+)px\)/.exec(clip) || [])[1];
  check("linia suwaka przeciągnięta w lewo", sx > 0 && Math.abs(sx - bb.width * 0.2) < 12, [clip, bb.width]);
  // przesuwanie obrazu
  await fr.click("#z100");
  const tr0 = await fr.$eval(".cmp-layer.b .cmp-stage", e => e.style.transform);
  await page.mouse.move(bb.x + bb.width * 0.7, bb.y + bb.height * 0.5); await page.mouse.down(); await page.mouse.move(bb.x + bb.width * 0.7 - 80, bb.y + bb.height * 0.5 - 40, { steps: 4 }); await page.mouse.up();
  const tr1 = await fr.$eval(".cmp-layer.b .cmp-stage", e => e.style.transform);
  check("przeciąganie przesuwa obraz", tr0 !== tr1, [tr0, tr1]);
  await page.screenshot({ path: path.join(process.env.SHOTS || dir, "ui_zoom.png") });

  // GIF -> WebP z animacją
  await fr.selectOption("#panel select", "webp");
  await fr.click("#qlist .row:nth-child(2)"); await fr.waitForFunction(() => /^WebP · 80×60/.test(document.getElementById("fA").textContent), null, { timeout: 10000 });
  check("GIF -> WebP: bez ostrzeżenia o animacji", !/first frame/.test(await fr.textContent("#est")));
  await fr.selectOption("#panel select", "avif");
  await fr.waitForFunction(() => /^AVIF/.test(document.getElementById("fA").textContent), null, { timeout: 20000 });
  check("GIF -> AVIF: ostrzeżenie 'tylko pierwsza klatka'", /first frame/.test(await fr.textContent("#est")));
  await fr.selectOption("#panel select", "tiff");
  await fr.waitForFunction(() => /^TIFF/.test(document.getElementById("fA").textContent), null, { timeout: 10000 });
  check("TIFF: podgląd jako PNG", /preview shown as PNG/.test(await fr.textContent("#fA")));
  // EXIF
  await fr.selectOption("#panel select", "png");
  await fr.click("#qlist .row:nth-child(3)"); await fr.waitForFunction(() => /^PNG · 100×200/.test(document.getElementById("fA").textContent), null, { timeout: 10000 });
  check("EXIF: wynik obrócony 100×200", true);
  // uszkodzony plik wybrany -> brak podglądu, bez wyjątku
  await fr.click("#qlist .row:nth-child(5)"); await page.waitForTimeout(300);
  check("wybór pliku z błędem: pusty podgląd", !(await fr.$eval("#cmp", e => e.classList.contains("has"))));

  // folder wyjściowy i konwersja
  await fr.click("[data-tab=out]");
  st.dir = out; await fr.click("#panel button"); await fr.waitForFunction(o => document.getElementById("dirv").textContent === o, out);
  check("folder wyjściowy wybrany", true);
  await fr.click("[data-tab=format]"); await fr.selectOption("#panel select", "webp");
  await fr.click("#bGo");
  await fr.waitForFunction(() => /Finished/.test(document.getElementById("sum").textContent), null, { timeout: 60000 });
  await fr.waitForSelector("#report", { timeout: 5000 });
  const rep = await fr.textContent("#report");
  check("raport: przekonwertowane 5, błędy 2 (nieczytelne pliki)", /REPORT/.test(rep) && /Converted5/.test(rep) && /Errors2/.test(rep) && /broken\.png/.test(rep) && /old\.bmp/.test(rep), rep);
  await fr.press("#report button.pri", "Escape");
  check("raport: Esc zamyka", !(await fr.$("#report")));
  const files = fs.readdirSync(out).sort();
  check("konwersja: 5 plików WebP w folderze wyjściowym", JSON.stringify(files) === JSON.stringify(["alpha.webp", "anim.webp", "exif6.webp", "logo.webp", "photo.webp"]), files);
  check("animacja zachowana w pliku", (await sharp(path.join(out, "anim.webp")).metadata()).pages === 6);
  const sum = await fr.textContent("#sum");
  check("podsumowanie: gotowe 5, błędy 2, zaoszczędzono", /Done: 5, errors: 2\. (Saved|Files are bigger)/.test(sum), sum);
  check("przycisk 📂 i ➦ przy gotowych", (await fr.$$("#qlist .row.done button:has-text('📂')")).length === 5 && (await fr.$$("#qlist .row.done button:has-text('➦')")).length === 5);
  await fr.click("#qlist .row.done button:has-text('📂')"); await page.waitForTimeout(300); check("📂 pokazuje plik w folderze", st.revealed.length === 1 && st.revealed[0].startsWith(out));
  check("źródła nietknięte", fs.statSync(S.png).size > 0 && fs.readdirSync(dir).filter(f => /\.webp$/.test(f)).length === 0);
  // Konwertuj ponownie nic nie robi (wszystko gotowe), pozycje z błędem zostają
  check("Konwertuj nieaktywny gdy wszystko gotowe", await fr.$eval("#bGo", b => b.disabled));

  // język polski
  await page.evaluate(() => JI18N.setLang("pl", { broadcast: true })); await page.waitForTimeout(300);
  await fr.click("#qlist .row:nth-child(1)"); await waitPv();
  const pl = { title: await fr.textContent("#tabs [data-tab=size]"), sum: await fr.textContent("#sum"), fA: await fr.textContent("#fA"), est: await fr.textContent("#est"), row: await fr.textContent("#qlist .row:nth-child(5) .m") };
  check("PL: zakładki", pl.title === "ROZMIAR", pl.title);
  check("PL: pasek silnika po polsku", /wątki: \d/.test(await fr.textContent("#eng")), await fr.textContent("#eng"));
  check("PL: podsumowanie po polsku", /^Zakończono\. Gotowe: 5, błędy: 2\./.test(pl.sum), pl.sum);
  check("PL: stopka podglądu z przecinkiem dziesiętnym lub kB", /kB|MB/.test(pl.fA));
  check("PL: szacunek po polsku", /Rozmiar po konwersji/.test(pl.est), pl.est);
  check("PL: błąd pliku po polsku", /To nie jest obsługiwany obraz/.test(pl.row), pl.row);
  check("PL: wiersz gotowy po polsku", /gotowe/.test(await fr.textContent("#qlist .row.done .m")));
  for (const t of ["out", "size", "mark", "meta", "format"]) await fr.click(`[data-tab=${t}]`);
  await fr.selectOption("#panel select", "png"); await page.waitForTimeout(200);
  for (const f of ["jpg", "gif", "tiff", "avif", "bmp", "ico", "webp"]) { await fr.selectOption("#panel select", f); await page.waitForTimeout(150); }
  const miss = await fr.evaluate(() => [...JI18N.missing]);
  const allowed = /^(Image Converter|IMAGE CONVERTER.*|Preset|FORMAT|WebP|PNG|JPG|AVIF|GIF|TIFF|BMP|ICO|Effort|Chroma|Progressive|4:2:0.*|4:4:4.*|LZW.*|Deflate.*|JPEG.*|Slider|Fit|Smaller file \(mozjpeg\)|Format|Folder|Dithering|Sizes|\d+)$/;
  // teksty już przetłumaczone (wartości ze słownika PL, także wzorce z {0}) nie są brakami
  const plVals = [...fs.readFileSync(path.join(ROOT, "shared/lang/pl.image.js"), "utf8").matchAll(/^\s*"(?:[^"\\]|\\.)*"\s*:\s*"((?:[^"\\]|\\.)*)"/gm)].map(m => new RegExp("^" + JSON.parse('"' + m[1] + '"').replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{\d+\}/g, ".*") + "$"));
  const left = miss.filter(s => !allowed.test(s) && !plVals.some(r => r.test(s.replace(/^⚠\s*/, ""))) && !/^[\d\s.,]+\s*(kB|MB|B)\b/.test(s) && !/^(\/|[A-Za-z]:\\)/.test(s)); // ścieżki plików to dane, nie teksty
  if (process.env.SHOWMISS) console.log(left.join("\n"));
  check("PL: brak nieprzetłumaczonych tekstów", left.length === 0, left);
  await page.screenshot({ path: path.join(process.env.SHOTS || dir, "ui_pl.png") });
  await page.evaluate(() => JI18N.setLang("en", { broadcast: true })); await page.waitForTimeout(200);
  check("EN po powrocie: wiersz 'done'", /done/.test(await fr.textContent("#qlist .row.done .m")));

  check("brak błędów w konsoli", H.errors.length === 0, H.errors);
  console.log(`t_ui: ${ok} OK, ${bad} błędów`);
  await H.close();
  if (!process.env.KEEP) fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
