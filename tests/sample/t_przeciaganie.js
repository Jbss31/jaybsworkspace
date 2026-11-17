// Etap d: przeciąganie sampli do innych programów (FL Studio, Eksplorator) i „Pokaż w folderze”.
// Test przeciąga prawdziwą myszą wiersz listy; w programie zapisuje wywołanie startDrag (pliki, ikona) zamiast prawdziwego przeciągania
// między programami - samo upuszczenie w FL Studio sprawdza użytkownik. Też: kilka zaznaczonych naraz, klik w zaznaczenie bez przeciągania,
// plik usunięty z dysku, przeciąganie z listy nie pokazuje nakładki „upuść foldery”, pliki zostają na miejscu, PL.
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path");
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-sld-")), DIR = path.join(ROOT, "Do FL");
for (let i = 1; i <= 6; i++) H.wav(path.join(DIR, `Kick ${i}.wav`), 100);
H.wav(path.join(DIR, "Polskie ąęś Łódź.wav"), 100);
const wszystkie = () => fs.readdirSync(DIR).sort().join("|");
const przed = wszystkie();

(async () => {
  const c = H.checker("t_przeciaganie");
  const s = await H.launch({ lang: "en" }), sl = s.sl;
  const hook = await H.hookOut(s);
  c.ok(hook, "test przechwytuje przeciąganie i „Pokaż w folderze” (bez otwierania okien)");
  await sl.evaluate(async p => SL.lib.add(p), [DIR]); await H.idle(s);
  await sl.evaluate(() => SL.player.setAuto(false));   // bez odsłuchu przy klikaniu w tym teście
  const full = n => path.join(DIR, n);
  const rowBox = async k => { const b = await sl.locator(`#win .row[data-i="${k}"]`).boundingBox(); return { x: b.x + 60, y: b.y + b.height / 2 }; };   // boundingBox w ramce = już względem okna
  const przeciagnij = async k => { const p = await rowBox(k); await s.page.mouse.move(p.x, p.y); await s.page.mouse.down(); for (let i = 1; i <= 6; i++) await s.page.mouse.move(p.x + i * 8, p.y + i * 6); await s.page.mouse.up(); await s.page.waitForTimeout(400); };
  let dr = () => H.drags(s);

  // 1. jeden sampel: prawdziwe przeciągnięcie myszą
  await przeciagnij(2);
  let d = await dr(), nm = await sl.evaluate(() => SL.list.view.map(x => x.name + "." + x.ext.toLowerCase()));
  c.ok(d.length === 1 && d[0].files.length === 1 && d[0].files[0] === full(nm[2]), "przeciągnięcie wiersza = ten plik (pełna ścieżka)", { d, oczekiwany: full(nm[2]) });
  c.ok(d[0] && !d[0].empty && d[0].size.width === 32, "ikona pod kursorem (32×32)", d[0]);
  let st = await sl.evaluate(() => ({ st: document.getElementById("status").textContent, sel: SL.list.sel.size, cur: SL.list.cur, dragging: SL.dragging }));
  c.ok(/Dragging the sample/.test(st.st) && st.sel === 1 && st.cur === 2, "przeciągany sampel zostaje zaznaczony, pasek stanu podpowiada", st);
  c.ok(st.dragging === false, "po upuszczeniu moduł wie, że przeciąganie się skończyło");

  // 2. kilka zaznaczonych: przeciągnięcie jednego z nich zabiera wszystkie (w kolejności listy), zaznaczenie zostaje
  await sl.locator('#win .row[data-i="0"]').click(); await sl.locator('#win .row[data-i="3"]').click({ modifiers: ["Shift"] });
  await przeciagnij(1);
  d = await dr();
  c.ok(d.length === 2 && d[1].files.join("|") === nm.slice(0, 4).map(full).join("|"), "4 zaznaczone sample przeciągnięte razem, w kolejności listy", d[1]);
  c.ok(await sl.evaluate(() => SL.list.sel.size) === 4, "po przeciągnięciu zaznaczenie zostaje (4)");
  c.ok(/Dragging 4 samples/.test(await sl.evaluate(() => document.getElementById("status").textContent)), "pasek stanu: liczba przeciąganych sampli");
  // klik (bez przeciągania) w sampel z zaznaczenia = tylko ten jeden
  await sl.locator('#win .row[data-i="2"]').click();
  st = await sl.evaluate(() => ({ n: SL.list.sel.size, cur: SL.list.cur }));
  c.ok(st.n === 1 && st.cur === 2, "klik bez przeciągania w zaznaczoną grupę zaznacza jeden sampel", st);
  // polskie litery w nazwie pliku
  const kp = nm.findIndex(x => /Łódź/.test(x)); await przeciagnij(kp);
  d = await dr(); c.ok(d.length === 3 && d[2].files[0] === full("Polskie ąęś Łódź.wav"), "plik z polskimi literami w nazwie", d[2]);

  // 3. własne przeciąganie nie pokazuje nakładki „upuść foldery” i nie dodaje niczego do biblioteki
  const nak = await sl.evaluate(() => {
    SL.dragging = true;
    const dt = new DataTransfer(); dt.items.add(new File(["x"], "Kick 1.wav"));
    const w = document.getElementById("work"); w.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: dt }));
    const on = document.getElementById("drop").classList.contains("on"); SL.dragging = false; return on;
  });
  c.ok(!nak, "przeciąganie sampli nad własnym oknem nie pokazuje „Upuść tutaj foldery”");

  // 4. „Pokaż w folderze”: przycisk i Ctrl+E
  await sl.locator('#win .row[data-i="5"]').click(); await sl.click("#bReveal"); await s.page.waitForTimeout(200);
  await sl.locator("#vp").focus(); await s.page.keyboard.press("Control+e"); await s.page.waitForTimeout(200);
  let rv = await H.reveals(s);
  c.ok(rv.length === 2 && rv.every(p => p === full(nm[5])), "„Pokaż w folderze” (przycisk i Ctrl+E) pokazuje ten plik", rv);

  // 5. plik usunięty z dysku: komunikat, nic nie jest przeciągane
  fs.unlinkSync(full(nm[6]));
  await przeciagnij(6);
  d = await dr(); st = await sl.evaluate(() => ({ st: document.getElementById("status").textContent, dragging: SL.dragging }));
  c.ok(d.length === 3 && /no longer on disk/.test(st.st) && !st.dragging, "usunięty plik: komunikat zamiast przeciągania", st);
  await sl.click("#bReveal"); await s.page.waitForTimeout(200);
  rv = await H.reveals(s); c.ok(rv.length === 2 && /no longer on disk/.test(await sl.evaluate(() => document.getElementById("status").textContent)), "usunięty plik: „Pokaż w folderze” z komunikatem");

  // 6. pliki zostają na miejscu (przeciąganie niczego nie przenosi)
  c.ok(wszystkie() === przed.split("|").filter(x => x !== nm[6]).join("|"), "pliki w folderze bez zmian (poza usuniętym przez test)", wszystkie());

  // 7. skróty i PL
  await sl.click("#bKeys"); await s.page.waitForTimeout(200);
  const k = await sl.evaluate(() => document.getElementById("jkeys-ovl").textContent);
  c.ok(/Show the sample in Explorer/.test(k) && /into FL Studio/.test(k), "okno skrótów: Ctrl+E i przeciąganie", k.slice(0, 120));
  await s.page.keyboard.press("Escape");
  await s.page.evaluate(() => JI18N.hub("pl")); await s.page.waitForTimeout(400);
  st = await sl.evaluate(() => ({ b: document.getElementById("bReveal").textContent.trim(), t: document.getElementById("bReveal").title }));
  c.ok(st.b === "Pokaż w folderze" && /Eksploratorze/.test(st.t), "PL: „Pokaż w folderze”", st);
  await sl.locator('#win .row[data-i="0"]').click(); await przeciagnij(0);
  c.ok(/Przeciągasz sampel/.test(await sl.evaluate(() => document.getElementById("status").textContent)), "PL: podpowiedź przy przeciąganiu");
  await H.shot(s.page, "przeciaganie_pl.png");

  const errs = s.errors.slice(); await s.close();
  try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { }
  c.done(errs);
})().catch(e => { console.error(e); try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { } process.exit(2); });
