// Etap f: wyszukiwarka, filtry, tagi (także wielu sampli naraz), ulubione, cofanie, zapis.
// Sample z nazwami niosącymi BPM i tonację (analiza bierze je z nazwy), w podfolderach (tagi z nazw folderów).
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path");
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-slf-")), LIB = path.join(ROOT, "Biblioteka");
const PLIKI = { "Pack Trap/Loops/Dark Loop 140 BPM Am.wav": 2000, "Pack Trap/Loops/Bright Loop 150 BPM Cmaj.wav": 2500, "Pack Trap/Drums/Kicks/Kick Hard.wav": 300,
  "Pack Trap/Drums/Snares/Snare Crack.wav": 250, "Pack Trap/Melodic/Keys Loop 70 BPM Em.wav": 4000, "Lofi Stuff/Loops/Dusty Loop 85 BPM Dm.wav": 3000,
  "Lofi Stuff/One Shots/Vinyl Hit.wav": 500, "Lofi Stuff/Vox/Vocal Loop 90 BPM F#m.wav": 3500 };
for (const [p, ms] of Object.entries(PLIKI)) H.wav(path.join(LIB, ...p.split("/")), ms);
const prof = H.MODE === "electron" ? fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-el-")) : null, slDir = H.MODE === "electron" ? null : fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-sl-"));

(async () => {
  const c = H.checker("t_filtry");
  let s = await H.launch({ lang: "en", profile: prof, slDir }), sl = s.sl;
  await sl.evaluate(async p => SL.lib.add(p), [LIB]); await H.idle(s);
  await sl.waitForFunction(() => SL.ana.total === 8 && SL.ana.done === 8 && !SL.ana.busy, null, { timeout: 60000, polling: 200 });
  await sl.evaluate(() => SL.player.setAuto(false));
  const widok = () => sl.evaluate(() => SL.list.view.map(x => x.name).sort());
  const ile = () => sl.evaluate(() => ({ n: SL.list.view.length, cnt: document.getElementById("nCount").textContent, fN: document.getElementById("fN").textContent }));
  const fset = async (o, now = true) => { await sl.evaluate(([o, n]) => SL.filter.set(o, n), [o, now]); await s.page.waitForTimeout(now ? 60 : 250); };

  // 1. wyszukiwarka (prawdziwe pisanie): słowa, wykluczanie, folder
  await sl.click("#q"); await s.page.keyboard.type("loop"); await s.page.waitForTimeout(350);
  let v = await ile(); c.ok(v.n === 5 && v.cnt === "5 / 8" && v.fN === " (1)", "szukanie „loop”: 5 z 8, licznik „5 / 8”, filtrów: 1", v);
  await s.page.keyboard.type(" -dusty"); await s.page.waitForTimeout(350);
  c.ok((await ile()).n === 4, "„loop -dusty”: 4 (wykluczenie)");
  await sl.fill("#q", "melodic"); await s.page.waitForTimeout(350);
  c.ok((await widok()).join() === "Keys Loop 70 BPM Em", "szukanie po nazwie folderu („melodic”)");
  await sl.locator("#q").press("Escape"); await s.page.waitForTimeout(200);
  c.ok((await ile()).n === 8 && await sl.evaluate(() => document.getElementById("q").value) === "", "Esc w wyszukiwarce czyści szukanie");
  await sl.locator("#vp").focus(); await s.page.keyboard.press("Control+f");
  c.ok(await sl.evaluate(() => document.activeElement.id) === "q", "Ctrl+F przenosi do wyszukiwarki");

  // 2. typ, BPM (+ połowa / podwójne), tonacja (+ zgodne), długość - prawdziwe kliknięcia i pisanie
  await sl.click('#fKind [data-kind="2"]'); c.ok((await ile()).n === 5, "„Pętle”: 5");
  await sl.click('#fKind [data-kind="1"]'); v = await widok(); c.ok(v.join() === "Kick Hard,Snare Crack,Vinyl Hit", "„One-shoty”: kick, snare, vinyl hit", v);
  await sl.click('#fKind [data-kind="0"]');
  await sl.fill("#fBpm0", "135"); await sl.fill("#fBpm1", "155"); await s.page.waitForTimeout(300);
  v = await widok(); c.ok(v.join() === "Bright Loop 150 BPM Cmaj,Dark Loop 140 BPM Am", "BPM 135–155: 140 i 150", v);
  await sl.click("#fHalf"); v = await widok(); c.ok(v.length === 3 && v.includes("Keys Loop 70 BPM Em"), "z „połowa / podwójne tempo”: także 70 BPM", v);
  await sl.click("#fHalf"); await sl.fill("#fBpm0", ""); await sl.fill("#fBpm1", ""); await s.page.waitForTimeout(300);
  await sl.selectOption("#fKey", "21"); v = await widok(); c.ok(v.join() === "Dark Loop 140 BPM Am", "tonacja Am: 1", v);
  await sl.click("#fKeyC"); v = await widok();
  c.ok(v.join() === "Bright Loop 150 BPM Cmaj,Dark Loop 140 BPM Am,Dusty Loop 85 BPM Dm,Keys Loop 70 BPM Em", "Am + zgodne (C, Dm, Em): 4", v);
  c.ok(await sl.evaluate(() => [...document.getElementById("fKey").options].find(o => o.value === "21").textContent.includes("8A")), "kod Camelot przy tonacji (Am = 8A)");
  await sl.selectOption("#fKey", "-1"); c.ok(await sl.evaluate(() => document.getElementById("fKeyC").disabled), "bez tonacji: „zgodne” nieaktywne");
  await sl.fill("#fLen0", "2"); await sl.fill("#fLen1", "3"); await s.page.waitForTimeout(300);
  v = await widok(); c.ok(v.length === 3 && v.every(n => /Dark|Bright|Dusty/.test(n)), "długość 2–3 s: 3", v);
  // daty: dziś = wszystko; logika „ostatnie 7 dni” na sztucznych datach
  await sl.fill("#fLen0", ""); await sl.fill("#fLen1", ""); await s.page.waitForTimeout(300);
  await sl.selectOption("#fAdd", "1"); await sl.selectOption("#fBt", "7"); c.ok((await ile()).n === 8, "dodane dziś / na PC w ostatnich 7 dniach: wszystkie 8");
  v = await sl.evaluate(() => { const n = Date.now(); return [SL.filter.test({ name: "a", dir: "", ext: "", add: n, bt: n - 3 * 864e5, tags: [] }), SL.filter.test({ name: "a", dir: "", ext: "", add: n, bt: n - 10 * 864e5, tags: [] })]; });
  c.ok(v[0] === true && v[1] === false, "„na PC w ostatnich 7 dniach”: 3 dni tak, 10 dni nie", v);
  // łączenie + wyczyszczenie
  await sl.click('#fKind [data-kind="2"]'); await fset({ q: "trap" });
  v = await ile(); c.ok(v.n === 3 && v.fN === " (4)", "kilka filtrów naraz: pętle + szukanie „trap” + 2 daty = 3, filtrów: 4", v);
  c.ok(await sl.evaluate(() => JSON.parse(localStorage.getItem("jaybs_sl_filters")).q === "trap"), "filtry zapamiętane");
  await sl.click("#bClear"); v = await ile(); c.ok(v.n === 8 && v.fN === "" && v.cnt === "8", "✕ czyści wszystkie filtry", v);
  await fset({ q: "nic takiego nie ma" }, true);
  c.ok(await sl.evaluate(() => !document.getElementById("empty").hidden && /NO SAMPLES MATCH/.test(document.getElementById("emptyT").textContent)), "brak wyników: „No samples match” z podpowiedzią");
  await sl.click("#bClear");

  // 3. tagi dla kilku sampli naraz: zaznaczenie, T, wpisanie, Enter
  await sl.click('#hdr [data-sort="name"]').catch(() => { });
  const idx = n => sl.evaluate(n => SL.list.view.findIndex(x => x.name.startsWith(n)), n);
  await sl.locator(`#win .row[data-i="${await idx("Dark")}"]`).click();
  await sl.locator(`#win .row[data-i="${await idx("Bright")}"]`).click({ modifiers: ["Control"] });
  await sl.locator(`#win .row[data-i="${await idx("Dusty")}"]`).click({ modifiers: ["Control"] });
  await s.page.keyboard.press("t"); await s.page.waitForTimeout(150);
  v = await sl.evaluate(() => ({ open: !document.getElementById("tagDlg").hidden, hd: document.getElementById("tagHd").textContent, f: document.activeElement.id }));
  c.ok(v.open && /Edit 3 selected samples/.test(v.hd) && v.f === "tagIn", "T otwiera „Tagi” dla 3 zaznaczonych", v);
  await s.page.keyboard.type("Dark, TRAP ,  dark"); await s.page.keyboard.press("Enter"); await s.page.waitForTimeout(200);
  v = await sl.evaluate(() => ({ t: SL.list.selected().map(x => x.tags.join("+")), cur: [...document.querySelectorAll("#tagCur .chip")].map(e => e.textContent) }));
  c.ok(v.t.every(x => x === "dark+trap") && v.cur.join("|") === "dark3/3✕|trap3/3✕", "tagi „dark”, „trap” dodane do 3 (małe litery, bez powtórzeń)", v);
  await sl.locator("#tagCur .chip >> nth=0 >> button.x").click(); await s.page.waitForTimeout(150);
  v = await sl.evaluate(() => SL.list.selected().map(x => x.tags.join("+")));
  c.ok(v.every(x => x === "trap"), "✕ w oknie usuwa tag ze wszystkich zaznaczonych", v);
  await s.page.keyboard.press("Escape"); c.ok(await sl.evaluate(() => document.getElementById("tagDlg").hidden), "Esc zamyka okno");
  // tagi z nazw folderów dla wszystkich
  await sl.locator("#vp").focus(); await s.page.keyboard.press("Control+a"); await sl.click("#bTags"); await sl.click("#tagFold"); await s.page.waitForTimeout(200); await sl.click("#tagX");
  v = await sl.evaluate(() => Object.fromEntries(SL.samples.map(x => [x.name, x.tags.join("+")])));
  c.ok(v["Kick Hard"] === "pack trap+drums+kicks" && v["Vinyl Hit"] === "lofi stuff" && v["Dark Loop 140 BPM Am"] === "trap+pack trap" && v["Keys Loop 70 BPM Em"] === "pack trap+melodic", "tagi z nazw folderów (bez „Loops”, „One Shots” i folderu głównego)", v);
  // tagi w panelu: liczby, klik = filtr, dwa = oba naraz
  v = await sl.evaluate(() => [...document.querySelectorAll("#tagChips .chip")].map(e => e.textContent));
  c.ok(v[0] === "pack trap5" && v.includes("drums2") && v.includes("trap3"), "tagi w panelu z liczbami (najczęstsze pierwsze)", v);
  await sl.click('#tagChips [data-tag="drums"]'); c.ok((await ile()).n === 2, "klik w tag „drums” = 2 sample");
  await sl.click('#tagChips [data-tag="kicks"]'); v = await widok(); c.ok(v.join() === "Kick Hard", "dwa tagi = oba naraz („drums” i „kicks”)", v);
  await sl.click("#bClear");
  await fset({ q: "trap" }); c.ok((await ile()).n === 6, "szukanie znajduje też po tagach i folderach („trap”: 5 z folderu Pack Trap + 1 z tagiem)"); await sl.click("#bClear");
  // 4. cofanie / ponawianie (Ctrl+Z / Ctrl+Y)
  await sl.locator("#vp").focus(); await s.page.keyboard.press("Control+z"); await s.page.waitForTimeout(150);
  v = await sl.evaluate(() => SL.samples.find(x => x.name === "Kick Hard").tags.join("+"));
  c.ok(v === "", "Ctrl+Z cofa tagi z nazw folderów", v);
  await s.page.keyboard.press("Control+y"); await s.page.waitForTimeout(150);
  c.ok(await sl.evaluate(() => SL.samples.find(x => x.name === "Kick Hard").tags.join("+")) === "pack trap+drums+kicks", "Ctrl+Y ponawia");

  // 5. ulubione: ★ w wierszu, F dla zaznaczonych, filtr, sortowanie
  await sl.locator(`#win .row[data-i="${await idx("Vinyl")}"] .st`).click(); await s.page.waitForTimeout(100);
  v = await sl.evaluate(() => ({ f: SL.samples.filter(x => x.fav).map(x => x.name), play: SL.player.state }));
  c.ok(v.f.join() === "Vinyl Hit", "klik w ☆ dodaje do ulubionych (bez odsłuchu)", v);
  await sl.locator(`#win .row[data-i="${await idx("Kick")}"]`).click(); await sl.locator(`#win .row[data-i="${await idx("Snare")}"]`).click({ modifiers: ["Control"] });
  await s.page.keyboard.press("f"); await s.page.waitForTimeout(100);
  await sl.click("#fFav"); v = await widok(); c.ok(v.join() === "Kick Hard,Snare Crack,Vinyl Hit", "F dla 2 zaznaczonych + filtr „tylko ulubione”: 3", v);
  await sl.click("#fFav");
  await sl.click('#hdr [data-sort="fav"]'); v = await sl.evaluate(() => SL.list.view.slice(0, 3).every(x => x.fav)); c.ok(v, "sortowanie po ★: ulubione na górze");
  await sl.click('#hdr [data-sort="name"]');
  await H.shot(s.page, "filtry_tagi.png");
  // 6. upuszczenie przeciąganych sampli na tag w panelu
  v = await sl.evaluate(() => {
    SL.dragging = true; SL.lib.dragged = SL.samples.filter(x => /Vocal|Keys/.test(x.name));
    const chip = document.querySelector('#tagChips [data-tag="trap"]'), dt = new DataTransfer(); dt.items.add(new File(["x"], "a.wav"));
    chip.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt })); chip.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    SL.dragging = false; return SL.samples.filter(x => /Vocal|Keys/.test(x.name)).map(x => x.tags.includes("trap"));
  });
  c.ok(v.length === 2 && v.every(Boolean), "upuszczenie przeciąganych sampli na tag „trap” = otagowane", v);
  await s.page.waitForTimeout(2600);   // zapis
  const err1 = s.errors.slice(); await s.close();

  // 7. ponowne uruchomienie: tagi i ulubione z pliku biblioteki, filtry zapamiętane
  s = await H.launch({ lang: "en", profile: prof, slDir }); sl = s.sl;
  await sl.waitForFunction(() => SL.samples.length === 8, null, { timeout: 30000 });
  v = await sl.evaluate(() => ({ fav: SL.samples.filter(x => x.fav).length, kick: SL.samples.find(x => x.name === "Kick Hard").tags.join("+"), vocal: SL.samples.find(x => x.name.startsWith("Vocal")).tags.join("+"), chips: document.querySelectorAll("#tagChips .chip").length }));
  c.ok(v.fav === 3 && v.kick === "pack trap+drums+kicks" && v.vocal === "lofi stuff+vox+trap" && v.chips >= 8, "po ponownym uruchomieniu: tagi, ulubione, panel tagów", v);
  // 8. PL
  await s.page.evaluate(() => JI18N.hub("pl")); await s.page.waitForTimeout(400);
  v = await sl.evaluate(() => ({ seg: [...document.querySelectorAll("#fKind button")].map(b => b.textContent).join(), fav: document.getElementById("fFav").textContent, tags: document.getElementById("bTags").textContent.trim(), any: document.querySelector("#fAdd option").textContent, ph: document.getElementById("fBpm0").placeholder }));
  c.ok(v.seg === "Wszystkie,Pętle,One-shoty" && /Tylko ulubione/.test(v.fav) && v.tags === "Edytuj…" && v.any === "kiedykolwiek" && v.ph === "od", "PL: filtry i przyciski", v);
  await sl.locator('#win .row[data-i="0"]').click(); await s.page.keyboard.press("t"); await s.page.waitForTimeout(150);
  v = await sl.evaluate(() => ({ hd: document.getElementById("tagHd").textContent, fold: document.getElementById("tagFold").textContent.trim() }));
  c.ok(/^Edytuj: /.test(v.hd) && v.fold === "Dodaj nazwy folderów jako tagi", "PL: okno tagów", v);
  await H.shot(s.page, "filtry_pl.png");
  await s.page.keyboard.press("Escape");
  const err2 = s.errors.slice(); await s.close();
  try { fs.rmSync(ROOT, { recursive: true, force: true }); for (const d of [prof, slDir]) if (d) fs.rmSync(d, { recursive: true, force: true }); } catch { }
  c.done([...err1, ...err2]);
})().catch(e => { console.error(e); try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { } process.exit(2); });
