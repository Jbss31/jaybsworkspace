// Etap g: „Wyślij do…” - zaznaczone sample do Audio Convertera. Moduł wysyła numery sampli, hub ustala ścieżki przez silnik biblioteki
// (tylko istniejące pliki z biblioteki). Menu (klik, Esc, klik obok, strzałki), skrót Ctrl+Shift+C, plik usunięty z dysku, limit, PL.
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path");
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-slw-")), DIR = path.join(ROOT, "Do konwersji");
for (const n of ["A kick.wav", "B snare.wav", "C hat.wav", "D perc.wav"]) H.wav(path.join(DIR, n), 300);

(async () => {
  const c = H.checker("t_wyslij");
  const s = await H.launch({ lang: "en" }), sl = s.sl;
  await sl.evaluate(async p => SL.lib.add(p), [DIR]); await H.idle(s);
  await sl.evaluate(() => SL.player.setAuto(false));
  const conv = async () => { const f = await H.waitFrame(s.page, "converter"); await f.waitForFunction(() => typeof items !== "undefined", null, { timeout: 15000 }); return f; };
  const naKonwerterze = async n => { const f = await conv(); await f.waitForFunction(n => items.length >= n, n, { timeout: 15000 }).catch(() => { }); return f.evaluate(() => items.map(i => i.path)); };

  // 1. menu: klik otwiera, Esc zamyka, klik obok zamyka
  await sl.click("#bSend");
  let m = await sl.evaluate(() => ({ open: !document.getElementById("sendMenu").hidden, items: [...document.querySelectorAll("#sendMenu button b")].map(b => b.textContent), f: document.activeElement.dataset.to, exp: document.getElementById("bSend").getAttribute("aria-expanded") }));
  c.ok(m.open && m.items.join() === "Audio Converter" && m.f === "converter" && m.exp === "true", "menu „Send to…”: Audio Converter, fokus na pozycji", m);
  await s.page.keyboard.press("Escape"); c.ok(await sl.evaluate(() => document.getElementById("sendMenu").hidden && document.activeElement.id === "bSend"), "Esc zamyka menu");
  await sl.click("#bSend"); await sl.click("#title"); c.ok(await sl.evaluate(() => document.getElementById("sendMenu").hidden), "klik obok zamyka menu");
  // bez zaznaczenia: komunikat
  await sl.click("#bSend"); await sl.click('#sendMenu [data-to="converter"]');
  c.ok(/Select samples first/.test(await sl.evaluate(() => document.getElementById("status").textContent)) && await s.page.evaluate(() => document.body.dataset.view) === "sample", "nic nie zaznaczone: komunikat, zostajemy w Sample Library");

  // 2. dwa zaznaczone -> Audio Converter (pełne ścieżki z biblioteki)
  await sl.locator('#win .row[data-i="0"]').click(); await sl.locator('#win .row[data-i="2"]').click({ modifiers: ["Control"] });
  await sl.click("#bSend"); await sl.click('#sendMenu [data-to="converter"]');
  await s.page.waitForFunction(() => document.body.dataset.view === "converter", null, { timeout: 10000 }).catch(() => { });
  let p = await naKonwerterze(2);
  c.ok(await s.page.evaluate(() => document.body.dataset.view) === "converter", "hub przełącza na Audio Converter");
  c.ok(p.length === 2 && p[0] === path.join(DIR, "A kick.wav") && p[1] === path.join(DIR, "C hat.wav"), "Audio Converter dostał 2 zaznaczone pliki (pełne ścieżki)", p);
  c.ok(/Sent to Audio Converter: 2 samples/.test(await sl.evaluate(() => document.getElementById("status").textContent)), "pasek stanu Sample Library: wysłano 2");
  const sum = await (await conv()).evaluate(() => document.getElementById("sum").textContent);
  c.ok(/^From Sample Library: 2 file\(s\)\.$/.test(sum) && !/Beat Renamer/.test(sum), "Audio Converter pisze „From Sample Library: 2 file(s).” (nie „Beat Renamer”)", sum);
  await H.shot(s.page, "wyslij_konwerter.png");

  // 3. skrót Ctrl+Shift+C; plik usunięty z dysku jest pomijany (silnik zwraca tylko istniejące)
  await s.page.evaluate(() => show("sample")); await s.page.waitForTimeout(300);
  fs.unlinkSync(path.join(DIR, "D perc.wav"));
  await sl.locator('#win .row[data-i="1"]').click(); await sl.locator('#win .row[data-i="3"]').click({ modifiers: ["Shift"] });
  await s.page.keyboard.press("Control+Shift+C");
  p = await naKonwerterze(3);
  c.ok(p.length === 3 && p.includes(path.join(DIR, "B snare.wav")) && !p.some(x => /D perc/.test(x)), "Ctrl+Shift+C: wysłane; usunięty z dysku plik pominięty", p);

  // 4. inny moduł nie może wysłać numerów sampli (hub: tylko Sample Library); Sample Library nie może wysłać do niedozwolonego modułu
  await s.page.evaluate(() => show("sample")); await s.page.waitForTimeout(300);
  const przed = (await naKonwerterze(0)).length;
  await sl.evaluate(() => parent.postMessage({ type: "jaybs-send", to: "visualizer", purpose: "audio", files: [{ id: 1 }] }, "*")); await s.page.waitForTimeout(400);
  c.ok(await s.page.evaluate(() => document.body.dataset.view) === "sample", "wysłanie do modułu spoza listy SEND jest ignorowane");
  c.ok((await naKonwerterze(0)).length === przed, "konwerter bez zmian");

  // 5. okno skrótów i PL
  await sl.click("#bKeys"); await s.page.waitForTimeout(200);
  c.ok(/Send the selected samples to Audio Converter/.test(await sl.evaluate(() => document.getElementById("jkeys-ovl").textContent)), "okno skrótów: Ctrl+Shift+C");
  await s.page.keyboard.press("Escape");
  await s.page.evaluate(() => JI18N.hub("pl")); await s.page.waitForTimeout(400);
  await sl.click("#bSend");
  m = await sl.evaluate(() => ({ b: document.getElementById("bSend").textContent.trim(), tip: document.querySelector("#sendMenu small").textContent }));
  c.ok(m.b === "Wyślij do…" && /Zamień na inny format/.test(m.tip), "PL: „Wyślij do…” i opis", m);
  await s.page.keyboard.press("Escape"); await sl.locator('#win .row[data-i="0"]').click(); await s.page.keyboard.press("Control+Shift+C");
  await s.page.waitForTimeout(800);
  const sumPl = await (await conv()).evaluate(() => document.getElementById("sum").textContent);
  c.ok(/^Z Sample Library: 1 plik\(ów\)\.$/.test(sumPl), "PL: Audio Converter pisze „Z Sample Library: 1 plik(ów).”", sumPl);
  await s.page.evaluate(() => show("sample")); await s.page.waitForTimeout(300); await sl.click("#bSend");
  await H.shot(s.page, "wyslij_pl.png");
  await s.page.keyboard.press("Escape");
  const errs = s.errors.slice();
  await s.close();
  try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { }
  c.done(errs);
})().catch(e => { console.error(e); try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { } process.exit(2); });
