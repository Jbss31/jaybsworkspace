// Test szybkości podglądu przy wolnych ustawieniach (zgłoszenie użytkownika 2026-11-06: AVIF bezstratny, wysiłek 9 -
// "Computing preview" przy każdym odbiciu trwał bardzo długo). Podgląd ma być w rozmiarze ekranu i bez czekania na rozmiar pliku.
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const sharp = require("sharp");
const { launch } = require("./harness");

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgs-"));
  // "zdjęcie" 3000×2000
  const W = 3000, Hh = 2000, raw = Buffer.alloc(W * Hh * 3);
  for (let i = 0; i < W * Hh; i++) { const x = i % W, y = (i / W) | 0; raw[i * 3] = (x / 9 + ((i * 7919) % 31)) & 255; raw[i * 3 + 1] = (y / 8 + Math.sin(x / 50) * 60 + 70) & 255; raw[i * 3 + 2] = (x ^ y) & 255; }
  const photo = path.join(dir, "zdjecie.jpg"); await sharp(raw, { raw: { width: W, height: Hh, channels: 3 } }).jpeg({ quality: 90 }).toFile(photo);
  const H = await launch({ w: 1280, h: 800 });
  const { page, fr, st } = H;
  // ustawienia użytkownika: AVIF bezstratny, wysiłek 9
  await fr.selectOption("#panel select", "avif");
  await fr.check("#panel label.chk:has-text('Lossless') input");
  await fr.$eval("#panel .s:last-of-type input[type=range]", i => { i.value = 9; i.dispatchEvent(new Event("input")); i.dispatchEvent(new Event("change")); });
  check("AVIF wysiłek 9: ostrzeżenie (3–4× dłużej, ≤ 2% mniejszy)", /Effort 9 takes 3–4× longer than 6/.test(await fr.textContent("#panel")), await fr.textContent("#panel"));
  check("AVIF bezstratny: podpowiedź z przyciskiem 'Użyj bezstratnego WebP'", !!(await fr.$("#panel .hint button:has-text('Use lossless WebP')")));
  const ready = () => fr.waitForFunction(() => document.getElementById("cmp").classList.contains("has") && document.getElementById("pbusy").hidden, null, { timeout: 60000 });
  let t0 = Date.now(); st.pick = [photo]; await fr.click("#bAdd"); await ready(); const tAdd = Date.now() - t0;
  check("dodanie zdjęcia -> podgląd widoczny < 5 s (bez czekania na AVIF wysiłek 9)", tAdd < 5000, tAdd);
  check("podpowiedź: bezstratnie z JPG daje większy plik", /Lossless from a JPG/.test(await fr.textContent("#panel")));
  check("stopka: pełne wymiary 3000×2000, 'wygląda identycznie'", /AVIF · 3000×2000/.test(await fr.textContent("#fA")) && /lossless – looks identical/.test(await fr.textContent("#fA")), await fr.textContent("#fA"));
  // rozmiar w tle: najpierw "…", potem "≈"
  await fr.waitForFunction(() => /≈ [\d.,]+ (kB|MB)/.test(document.getElementById("fA").textContent), null, { timeout: 60000 });
  check("rozmiar pliku oszacowany w tle (≈)", true);
  // odbicie: podgląd odświeża się szybko, rozmiar nie jest liczony od nowa (z pamięci)
  await fr.click("[data-tab=edit]");
  const times = [];
  for (let n = 0; n < 4; n++) {
    t0 = Date.now(); await fr.click("#panel .seg button:has-text('mirror')");
    // czekamy na podgląd dla DOKŁADNIE bieżących ustawień (nie na stary stan)
    await fr.waitForFunction(() => pv.last && pv.key === pvKey(sel()) && document.getElementById("pbusy").hidden, null, { timeout: 60000 });
    times.push(Date.now() - t0);
  }
  check("odbicie x4: każde odświeżenie podglądu < 2,5 s", times.every(t => t < 2500), times);
  check("po odbiciu rozmiar od razu znany (≈, bez liczenia od nowa)", /≈ [\d.,]+ (kB|MB)/.test(await fr.textContent("#fA")), await fr.textContent("#fA"));
  // dopasowanie: zoom poniżej 100% (pełny wynik 3000 px w oknie ~770 px), bez zamawiania fragmentu
  await fr.click("#zFit"); await page.waitForTimeout(500);
  const pf = parseInt(await fr.textContent("#zoomv"));
  check("Dopasuj: zoom poniżej 50% pełnego wyniku (obraz 3000×2000 w małym oknie)", pf >= 5 && pf < 50, pf);
  check("Dopasuj: brak fragmentu pełnej rozdzielczości", await fr.$$eval("#cmp img.det", a => a.every(i => i.hidden)));
  // zoom 100%: fragment w pełnej rozdzielczości
  await fr.click("#z100"); await page.waitForTimeout(100);
  check("100% = rzeczywiste piksele pełnego wyniku", (await fr.textContent("#zoomv")) === "100%");
  await fr.waitForFunction(() => [...document.querySelectorAll("#cmp img.det")].some(i => !i.hidden && i.complete && i.naturalWidth > 0), null, { timeout: 30000 });
  const det = await fr.$eval("#cmp img.det:not([hidden])", i => [i.naturalWidth, i.naturalHeight]);
  check("fragment w pełnej rozdzielczości nałożony na podgląd", det[0] > 300 && det[1] > 200, det);
  // jakość stratna: szybki podgląd nadal szybki
  await fr.click("[data-tab=format]"); await fr.uncheck("#panel label.chk:has-text('Lossless') input");
  t0 = Date.now(); await fr.waitForFunction(() => pv.last && pv.key === pvKey(sel()) && document.getElementById("pbusy").hidden, null, { timeout: 60000 }); const tLossy = Date.now() - t0;
  check("AVIF stratny wysiłek 9: podgląd < 5 s", tLossy < 5000, tLossy);
  // przycisk: przełączenie na WebP bezstratny
  await fr.click("[data-tab=format]"); await fr.check("#panel label.chk:has-text('Lossless') input");
  await fr.click("#panel .hint button:has-text('Use lossless WebP')");
  check("przycisk przełącza na WebP bezstratny", await fr.evaluate(() => S.format === "webp" && S.webp.lossless === true));
  await fr.waitForFunction(() => /^WebP/.test(document.getElementById("fA").textContent) && !/…/.test(document.getElementById("fA").textContent), null, { timeout: 60000 });
  check("WebP bezstratny: rozmiar policzony", /WebP · 3000×2000 · ≈? ?[\d.,]+ (kB|MB)/.test(await fr.textContent("#fA")), await fr.textContent("#fA"));
  console.log(`  (dodanie: ${tAdd} ms, odbicia: ${times.join("/")} ms, AVIF stratny: ${tLossy} ms - 1 wątek)`);
  check("brak błędów w konsoli", H.errors.length === 0, H.errors);
  console.log(`t_speed: ${ok} OK, ${bad} błędów`);
  await H.close(); fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
