// Test kolejki Image Convertera (etap c) w Chromium z prawdziwym silnikiem: foldery, miniatury, równoległość,
// zasady nadpisywania, podfoldery, anulowanie, ponawianie, raport, wydajność przy setkach plików.
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const sharp = require("sharp");
const { launch } = require("./harness");
const { makeSamples } = require("./samples");

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)).map(x => path.join(e.name, x)) : [e.name]).sort();

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgq-"));
  const S = await makeSamples(sharp, dir);
  // drzewo: Zdjęcia/{a.png, b.jpg, 2024/{c.gif, lato/d.png}, notatka.txt}
  const tree = path.join(dir, "Zdjęcia"); fs.mkdirSync(path.join(tree, "2024", "lato"), { recursive: true });
  fs.copyFileSync(S.png, path.join(tree, "a.png")); fs.copyFileSync(S.photo, path.join(tree, "b.jpg"));
  fs.copyFileSync(S.gif, path.join(tree, "2024", "c.gif")); fs.copyFileSync(S.png, path.join(tree, "2024", "lato", "d.png"));
  fs.writeFileSync(path.join(tree, "notatka.txt"), "x");
  const out = path.join(dir, "wynik"); fs.mkdirSync(out);

  const H = await launch({ w: 1280, h: 800 });
  const { page, fr, st } = H;
  const rows = () => fr.$$eval("#qlist .row", r => r.map(x => ({ n: x.querySelector(".n").textContent, c: x.className, m: x.querySelector(".m").textContent })));
  const waitDone = () => fr.waitForSelector("#report", { timeout: 120000 });
  const closeRep = async () => { await fr.press("#report button.pri", "Escape"); };

  // 1) folder bez podfolderów
  await fr.uncheck("#cRec");
  st.pick = [tree]; await fr.evaluate(() => { document.getElementById("bDir").click(); });
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length >= 2 && !document.getElementById("bDir").disabled, null, { timeout: 10000 });
  let r1 = await rows();
  check("folder bez podfolderów: 2 obrazy (txt pominięty)", r1.length === 2 && r1[0].n === "a.png", r1.map(r => r.n));
  check("komunikat: pominięty plik nie-obraz", /Skipped 1 file/.test(await fr.textContent("#sum")), await fr.textContent("#sum"));
  // 2) ten sam folder z podfolderami: dochodzą 2 nowe, 2 są już w kolejce
  await fr.check("#cRec");
  await fr.evaluate(() => document.getElementById("bDir").click());
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 4 && !document.getElementById("bDir").disabled, null, { timeout: 10000 });
  check("z podfolderami: razem 4, duplikaty pominięte", /2 file\(s\) already in the queue/.test(await fr.textContent("#sum")), await fr.textContent("#sum"));
  check("ustawienie 'Podfoldery' zapamiętane", await fr.evaluate(() => JSON.parse(localStorage.jaybs_img_settings).out.recursive === true));
  // miniatury
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row .t img").length === 4 && [...document.querySelectorAll("#qlist .row .t img")].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 15000 });
  check("miniatury dla wszystkich 4 plików", true);
  check("tytuł wiersza z podfolderem", (await fr.getAttribute("#qlist .row:nth-child(4) .n", "title")).startsWith(path.join("Zdjęcia", "2024", "lato")));

  // 3) ZAPIS: folder, podfoldery, 3 naraz
  await fr.click("[data-tab=out]");
  st.dir = out; await fr.click("#panel button"); await fr.waitForFunction(o => document.getElementById("dirv").textContent === o, out);
  check("'Zachowaj podfoldery' aktywne po wyborze folderu", !(await fr.$eval("#panel input[type=checkbox]", i => i.disabled)) && await fr.$eval("#panel input[type=checkbox]", i => i.checked));
  await fr.$eval("#panel input[type=range]", i => { i.value = 3; i.dispatchEvent(new Event("input")); i.dispatchEvent(new Event("change")); });
  check("plików naraz = 3 (zapamiętane)", await fr.evaluate(() => JSON.parse(localStorage.jaybs_img_settings).out.threads) === 3);
  await fr.click("#bGo"); await waitDone();
  const t1 = walk(out);
  check("podfoldery odtworzone w folderze wyjściowym", JSON.stringify(t1) === JSON.stringify([path.join("Zdjęcia", "2024", "c.webp"), path.join("Zdjęcia", "2024", "lato", "d.webp"), path.join("Zdjęcia", "a.webp"), path.join("Zdjęcia", "b.webp")].sort()), t1);
  const rep1 = await fr.textContent("#report");
  check("raport: 4 przekonwertowane, 0 błędów, czas, folder", /Converted4/.test(rep1) && /Errors0/.test(rep1) && /Time[\d.]+ s/.test(rep1) && rep1.includes(out), rep1);
  check("raport: przycisk 'Pokaż w folderze', brak 'Ponów'", !!(await fr.$("#report .btns button:has-text('Show in folder')")) && !(await fr.$("#report .btns button:has-text('Retry')")));
  await fr.click("#report .btns button:has-text('Show in folder')"); await page.waitForTimeout(200);
  check("'Pokaż w folderze' otwiera plik z raportu", st.revealed.length === 1);
  await closeRep();
  check("Konwertuj nieaktywny, 'Usuń gotowe' aktywny", await fr.$eval("#bGo", b => b.disabled) && !(await fr.$eval("#bClean", b => b.disabled)));

  // 4) pomiń istniejące: usuń gotowe, dodaj ponownie, tryb "skip"
  await fr.click("#bClean");
  check("'Usuń gotowe' czyści kolejkę", (await rows()).length === 0);
  await fr.selectOption("#panel select", "skip");
  await fr.evaluate(() => document.getElementById("bDir").click()); await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 4 && !document.getElementById("bGo").disabled, null, { timeout: 10000 });
  const m0 = fs.statSync(path.join(out, "Zdjęcia", "a.webp")).mtimeMs;
  await fr.click("#bGo"); await waitDone();
  check("tryb 'pomiń': raport 4 pominięte", /Skipped \(already existed\)4/.test(await fr.textContent("#report")), await fr.textContent("#report"));
  check("tryb 'pomiń': plik nietknięty", fs.statSync(path.join(out, "Zdjęcia", "a.webp")).mtimeMs === m0);
  check("wiersz: 'pominięto – plik już istnieje'", (await rows()).every(r => /skipped/.test(r.m) && /skip/.test(r.c)));
  await closeRep();
  // 5) nadpisz
  await fr.click("#bClean"); await fr.selectOption("#panel select", "overwrite");
  check("tryb nadpisywania: ostrzeżenie w zakładce", /older files with the same name/.test(await fr.textContent("#panel")));
  await fr.evaluate(() => document.getElementById("bDir").click()); await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 4 && !document.getElementById("bGo").disabled, null, { timeout: 10000 });
  await fr.click("[data-tab=format]"); await fr.click("#panel input[type=checkbox]:near(:text('Lossless'))").catch(() => {});
  await fr.click("[data-tab=out]");
  await fr.click("#bGo"); await waitDone(); await closeRep();
  check("tryb 'nadpisz': te same nazwy, nowe pliki, brak (2)", JSON.stringify(walk(out)) === JSON.stringify(t1) && fs.statSync(path.join(out, "Zdjęcia", "a.webp")).mtimeMs > m0);
  check("wiersz: 'gotowe (nadpisano)'", (await rows()).every(r => /overwritten/.test(r.m)), (await rows()).map(r => r.m));
  // 6) numer (domyślnie) - kolejna partia dostaje (2)
  await fr.click("#bClean"); await fr.selectOption("#panel select", "number");
  await fr.evaluate(() => document.getElementById("bDir").click()); await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 4 && !document.getElementById("bGo").disabled, null, { timeout: 10000 });
  await fr.click("#bGo"); await waitDone(); await closeRep();
  check("tryb 'numer': a (2).webp obok a.webp", fs.existsSync(path.join(out, "Zdjęcia", "a (2).webp")) && fs.existsSync(path.join(out, "Zdjęcia", "2024", "lato", "d (2).webp")));
  await fr.click("#bClear");

  // 7) anulowanie i ponawianie: 40 zdjęć 2400×1600, 2 naraz, AVIF (wolny) - anuluj po 2 gotowych
  const big = path.join(dir, "duze"); fs.mkdirSync(big);
  const bigSrc = path.join(dir, "big.jpg"); await sharp(S.photo).resize(2400, 1600).jpeg({ quality: 92 }).toFile(bigSrc);
  for (let i = 0; i < 40; i++) fs.copyFileSync(bigSrc, path.join(big, `p${String(i).padStart(2, "0")}.jpg`));
  st.dir = null; await fr.click("#panel button:has-text('Next to source')");
  await fr.$eval("#panel input[type=range]", i => { i.value = 2; i.dispatchEvent(new Event("input")); i.dispatchEvent(new Event("change")); });
  await fr.click("[data-tab=format]"); await fr.selectOption("#panel select", "avif");
  st.pick = [big]; await fr.evaluate(() => document.getElementById("bDir").click());
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 40 && !document.getElementById("bGo").disabled, null, { timeout: 20000 });
  await fr.click("#bGo");
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row.done").length >= 2, null, { timeout: 60000 });
  const runningNow = await fr.evaluate(() => document.querySelectorAll("#qlist .row.run").length);
  check("równolegle: 2 pliki w trakcie naraz", runningNow === 2, runningNow);
  // interfejs nie zamarza w trakcie konwersji: czas odpowiedzi ramki
  const t0 = Date.now(); await fr.evaluate(() => 1); const lag = Date.now() - t0;
  check("interfejs odpowiada w trakcie konwersji (< 200 ms)", lag < 200, lag);
  await fr.click("#bStop"); await waitDone();
  const rep2 = await fr.textContent("#report");
  const cancelled = await fr.evaluate(() => document.querySelectorAll("#qlist .row.cancel").length);
  check("anulowanie: większość plików anulowana, raport pokazuje 'Anulowane'", cancelled >= 30 && /Cancelled/.test(rep2), [cancelled, rep2]);
  check("anulowanie: brak plików .part", !fs.readdirSync(big).some(f => f.endsWith(".part")));
  const madeAfterCancel = fs.readdirSync(big).filter(f => f.endsWith(".avif")).length;
  check("anulowanie: anulowane pliki nie zostały zapisane", madeAfterCancel === 40 - cancelled, [madeAfterCancel, cancelled]);
  check("raport: przycisk 'Ponów błędy'", !!(await fr.$("#report .btns button:has-text('Retry')")));
  // ponów: szybki format, żeby test nie trwał długo
  await closeRep(); await fr.selectOption("#panel select", "jpg");
  await fr.click("#bRetry"); await waitDone();
  check("ponowienie: wszystkie gotowe", await fr.evaluate(() => document.querySelectorAll("#qlist .row.done").length) === 40);
  check("ponowienie: 40 wyników na dysku", fs.readdirSync(big).filter(f => /\.(avif|jpg)$/.test(f) && !/^p\d\d\.jpg$/.test(f)).length === 40);
  await closeRep(); await fr.click("#bClear");

  // 8) wydajność: 600 plików
  const many = path.join(dir, "many"); fs.mkdirSync(many);
  for (let i = 0; i < 600; i++) fs.copyFileSync(S.png, path.join(many, `m${i}.png`));
  st.pick = [many]; const ta = Date.now(); await fr.evaluate(() => document.getElementById("bDir").click());
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 600 && !document.querySelector("#qlist .row:not(.err) .i")?.textContent.includes("reading") && !document.getElementById("bGo").disabled, null, { timeout: 60000 });
  const addMs = Date.now() - ta;
  check("600 plików dodanych i odczytanych < 15 s", addMs < 15000, addMs);
  const thumbs = await fr.evaluate(() => document.querySelectorAll("#qlist .row .t img").length);
  check("miniatury tylko dla widocznych wierszy (leniwie)", thumbs > 0 && thumbs < 100, thumbs);
  await fr.click("[data-tab=out]"); await fr.$eval("#panel input[type=range]", i => { i.value = 6; i.dispatchEvent(new Event("input")); i.dispatchEvent(new Event("change")); });
  await fr.click("[data-tab=format]"); await fr.selectOption("#panel select", "webp");
  const tc = Date.now(); await fr.click("#bGo"); await waitDone(); const convMs = Date.now() - tc;
  check("600 plików przekonwertowanych", /Converted600/.test(await fr.textContent("#report")));
  console.log(`  (600 plików: dodanie ${addMs} ms, konwersja ${convMs} ms na tej maszynie)`);
  await closeRep();
  // klawiatura w kolejce
  await fr.click("#qlist .row:nth-child(3)"); await fr.press("#qlist .row:nth-child(3)", "ArrowDown");
  check("strzałka w dół zaznacza następny", (await fr.$eval("#qlist .row.sel .n", e => e.textContent)) === "m3.png");
  await fr.press("#qlist .row.sel", "Delete");
  check("Delete usuwa z kolejki", (await rows()).length === 599 && (await fr.$eval("#qlist .row.sel .n", e => e.textContent)) === "m4.png");

  // 9) PL: raport po polsku
  await page.evaluate(() => JI18N.setLang("pl", { broadcast: true })); await page.waitForTimeout(200);
  check("PL: przyciski kolejki", (await fr.textContent("#bRetry")) === "↻ Ponów błędy" && (await fr.textContent("#bClean")) === "Usuń gotowe");
  check("PL: stopka kolejki", /Razem/.test(await fr.textContent("#qfoot")));
  await page.screenshot({ path: path.join(process.env.SHOTS || dir, "queue_pl.png") });

  check("brak błędów w konsoli", H.errors.length === 0, H.errors);
  console.log(`t_queue: ${ok} OK, ${bad} błędów`);
  await H.close();
  if (!process.env.KEEP) fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
