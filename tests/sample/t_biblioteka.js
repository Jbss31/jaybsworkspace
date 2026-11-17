// Etap b: biblioteka. Dodawanie folderów (okno, upuszczenie), pomijane pliki i foldery, nakładające się foldery, lista, sortowanie,
// zaznaczanie, sprawdzanie folderów (nowe / usunięte pliki), usuwanie folderu z biblioteki, folder niedostępny, zapis po ponownym
// uruchomieniu, uszkodzony plik biblioteki, PL. Na końcu: pliki użytkownika NIETKNIĘTE (rozmiar, data, zawartość).
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path"), crypto = require("crypto");
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-slb-")), A = path.join(ROOT, "Drums"), B = path.join(ROOT, "Melodie"), C = path.join(ROOT, "Vocals");
// Drums: 12 sampli w podfolderach + rzeczy, które mają być pominięte
for (let i = 1; i <= 5; i++) H.wav(path.join(A, "Kicks", `Kick ${i}.wav`), 20 + i * 10);
for (let i = 1; i <= 4; i++) H.wav(path.join(A, "Snares", `Snare ${i}.wav`));
H.wav(path.join(A, "Hats", "Open hat 10.wav")); H.wav(path.join(A, "Hats", "Open hat 2.wav"));
fs.writeFileSync(path.join(A, "Hats", "Łódź perc.mp3"), Buffer.alloc(3000, 1));
fs.writeFileSync(path.join(A, "opis.txt"), "nie audio"); fs.writeFileSync(path.join(A, "okladka.png"), "x");
H.wav(path.join(A, ".ukryty", "ukryty.wav")); H.wav(path.join(A, "$RECYCLE.BIN", "kosz.wav"));
// Melodie: 4 pliki różnych formatów
for (const n of ["Pad.flac", "Keys.aiff", "Pluck.ogg", "Lead.m4a"]) fs.writeFileSync((fs.mkdirSync(B, { recursive: true }), path.join(B, n)), Buffer.alloc(5000, 2));
for (let i = 1; i <= 3; i++) H.wav(path.join(C, `Vox ${i}.wav`));
const pliki = () => { const out = {}; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { const st = fs.statSync(p); out[p] = st.size + ":" + Math.round(st.mtimeMs) + ":" + crypto.createHash("md5").update(fs.readFileSync(p)).digest("hex"); } } }; walk(ROOT); return out; };
const przed = pliki();
const prof = H.MODE === "electron" ? fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-el-")) : null, slDir = H.MODE === "electron" ? null : fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-sl-"));

(async () => {
  const c = H.checker("t_biblioteka");
  let s = await H.launch({ lang: "en", profile: prof, slDir }), sl = s.sl;
  // rows = wiersze naprawdę widoczne na ekranie (lista wirtualna: przy krótkiej liście = liczba sampli w widoku)
  const stan = () => sl.evaluate(() => ({ rows: [...document.querySelectorAll("#win .row")].filter(r => r.getBoundingClientRect().height > 0).length, n: SL.samples.length, view: SL.list.view.length, folders: SL.folders.map(f => f.name + ":" + f.count + ":" + f.state), count: document.getElementById("nCount").textContent, empty: !document.getElementById("empty").hidden, status: document.getElementById("status").textContent }));
  let st = await stan();
  c.ok(st.n === 0 && st.empty && /Add the folders/.test(st.status), "pusta biblioteka: opis i podpowiedź", st);

  // 1. „Dodaj folder…” = anulowane okno: nic się nie dzieje
  await sl.click("#bAdd"); await s.page.waitForTimeout(400);
  c.ok((await stan()).folders.length === 0, "anulowane okno wyboru nic nie dodaje");
  // 2. „Dodaj folder…” z Drums
  await H.pick(s, [A]); await sl.click("#bAdd"); await H.idle(s);
  st = await stan();
  c.ok(st.n === 12 && st.view === 12 && st.count === "12" && st.rows === 12, "Drums: 12 sampli (bez .txt, .png, ukrytych i kosza)", st);
  c.ok(st.folders[0] === "Drums:12:ok", "folder w panelu z liczbą sampli", st.folders);
  const nazwy = await sl.evaluate(() => SL.list.view.map(x => x.name + "|" + x.ext + "|" + x.dir));
  c.ok(nazwy.includes("Łódź perc|MP3|Drums/Hats") && nazwy.includes("Kick 3|WAV|Drums/Kicks"), "nazwa, format i położenie sampla (także polskie litery)", nazwy.slice(0, 5));
  const kol = nazwy.map(x => x.split("|")[0]);
  c.ok(kol.indexOf("Open hat 2") < kol.indexOf("Open hat 10"), "sortowanie po nazwie naturalne (2 przed 10)", kol);
  await H.shot(s.page, "biblioteka_drums.png");

  // 3. upuszczenie folderów (Chromium) / dodanie przez silnik (Electron: upuszczenie prawdziwego folderu sprawdza użytkownik)
  if (s.app) await sl.evaluate(async p => SL.lib.add(p), [B, C]);
  else { await H.dropFolders(s, [B, C]); c.ok(await sl.evaluate(() => window.__dropOverlay), "nad modułem pokazuje się „Upuść foldery…”"); }
  await H.idle(s); st = await stan();
  c.ok(st.n === 19 && st.folders.length === 3, "upuszczone Melodie i Vocals: razem 19 sampli w 3 folderach", st);
  c.ok(!(await sl.evaluate(() => document.getElementById("drop").classList.contains("on"))), "nakładka znika po upuszczeniu");
  // 4. foldery nakładające się
  await sl.evaluate(async p => SL.lib.add(p), [A, path.join(A, "Kicks"), path.join(A, "opis.txt"), path.join(ROOT, "nie-ma")]);
  st = await stan();
  c.ok(st.folders.length === 3 && /Already in the library/.test(st.status) && /part of/.test(st.status) && /Not a folder/.test(st.status) && /not found/i.test(st.status), "ten sam folder, podfolder, plik, brak folderu - pominięte z opisem", st.status);

  // 5. folder w panelu = filtr; sortowanie kolumn
  await sl.click('.fl[data-id] .nm >> nth=1'); await s.page.waitForTimeout(150);
  st = await stan(); c.ok(st.view === 4 && st.count === "4 / 19" && st.rows === 4, "klik w folder Melodie pokazuje tylko jego sample", st);
  const zazn = () => sl.evaluate(() => [...document.querySelectorAll("#folders .nm")].map(b => (b.classList.contains("on") ? 1 : 0) + (b.getAttribute("aria-pressed") === "true" ? 1 : 0)).join(""));
  let zz = await zazn(); c.ok(zz === "0020", "zaznaczony jest tylko kafelek klikniętego folderu (Melodie)", zz);
  await H.shot(s.page, "folder-zaznaczony.png");
  await sl.click("#fAll"); await s.page.waitForTimeout(150);
  c.ok((await stan()).view === 19, "„Wszystkie sample” pokazuje wszystko");
  zz = await zazn(); c.ok(zz === "2000", "po „Wszystkie sample” zaznaczony jest tylko ten kafelek", zz);
  await sl.click('#hdr [data-sort="size"]'); await s.page.waitForTimeout(150);
  let srt = await sl.evaluate(() => ({ s: SL.list.view.map(x => x.size), a: document.querySelector('#hdr [data-sort="size"]').getAttribute("aria-sort") }));
  c.ok(srt.a === "descending" && srt.s.every((x, i, a) => !i || a[i - 1] >= x), "sortowanie po rozmiarze (od największego)", srt);
  await sl.click('#hdr [data-sort="size"]'); await s.page.waitForTimeout(150);
  srt = await sl.evaluate(() => SL.list.view.map(x => x.size)); c.ok(srt.every((x, i, a) => !i || a[i - 1] <= x), "drugi klik odwraca kolejność");
  await sl.click('#hdr [data-sort="dir"]'); await s.page.waitForTimeout(150);
  srt = await sl.evaluate(() => SL.list.view.map(x => x.dir)); c.ok(srt[0].startsWith("Drums") && srt[srt.length - 1] === "Vocals", "sortowanie po położeniu", [srt[0], srt[srt.length - 1]]);
  await sl.click('#hdr [data-sort="name"]'); await s.page.waitForTimeout(150);

  // 6. zaznaczanie: klik, Shift+klik, Ctrl+klik, strzałki, Ctrl+A, Esc
  const row = k => sl.locator(`#win .row[data-i="${k}"]`);
  await row(0).click(); let z = await sl.evaluate(() => ({ n: SL.list.sel.size, cur: SL.list.cur, st: document.getElementById("status").textContent }));
  c.ok(z.n === 1 && z.cur === 0 && z.st.includes(path.sep) || z.st.includes("/"), "klik zaznacza sampel, pasek stanu pokazuje pełną ścieżkę", z);
  await row(3).click({ modifiers: ["Shift"] }); z = await sl.evaluate(() => SL.list.sel.size); c.ok(z === 4, "Shift+klik zaznacza zakres", z);
  await row(1).click({ modifiers: ["Control"] }); z = await sl.evaluate(() => ({ n: SL.list.sel.size, st: document.getElementById("status").textContent })); c.ok(z.n === 3 && /3 samples selected/.test(z.st), "Ctrl+klik odznacza jeden", z);
  await s.page.keyboard.press("Escape"); c.ok(await sl.evaluate(() => SL.list.sel.size) === 1, "Esc zostawia jeden zaznaczony");
  await s.page.keyboard.press("ArrowDown"); await s.page.keyboard.press("ArrowDown");
  z = await sl.evaluate(() => ({ cur: SL.list.cur, n: SL.list.sel.size })); c.ok(z.cur === 3 + 2 && z.n === 1 || z.cur >= 2 && z.n === 1, "strzałki przesuwają zaznaczenie", z);
  await s.page.keyboard.press("Shift+ArrowDown"); c.ok(await sl.evaluate(() => SL.list.sel.size) === 2, "Shift+strzałka rozszerza zaznaczenie");
  await s.page.keyboard.press("End"); c.ok(await sl.evaluate(() => SL.list.cur === SL.list.view.length - 1), "End = ostatni sampel");
  await s.page.keyboard.press("Control+A"); z = await sl.evaluate(() => SL.list.sel.size); c.ok(z === 19, "Ctrl+A zaznacza wszystkie widoczne", z);
  await s.page.keyboard.press("Home"); c.ok(await sl.evaluate(() => SL.list.cur === 0 && SL.list.sel.size === 1), "Home = pierwszy sampel");

  // 7. nowy i usunięty plik + sprawdzenie folderu (↻): id i data dodania znanych plików bez zmian
  const ids0 = await sl.evaluate(() => Object.fromEntries(SL.samples.map(x => [x.rel + "@" + x.f, [x.id, x.add]])));
  await s.page.waitForTimeout(50);
  H.wav(path.join(A, "Kicks", "Kick 6.wav")); fs.unlinkSync(path.join(A, "Snares", "Snare 4.wav"));
  delete przed[path.join(A, "Snares", "Snare 4.wav")];
  await sl.click('.fl[data-id] >> nth=0 >> button.mini >> nth=0'); await H.idle(s);
  st = await stan(); const ids1 = await sl.evaluate(() => Object.fromEntries(SL.samples.map(x => [x.rel + "@" + x.f, [x.id, x.add]])));
  const zmienione = Object.keys(ids1).filter(k => ids0[k] && (ids0[k][0] !== ids1[k][0] || ids0[k][1] !== ids1[k][1]));
  c.ok(st.n === 19 && ids1["Kicks/Kick 6.wav@" + Object.values(ids1)[0] && ""] === undefined && Object.keys(ids1).some(k => k.startsWith("Kicks/Kick 6.wav")) && !Object.keys(ids1).some(k => k.startsWith("Snares/Snare 4.wav")), "↻: nowy plik dodany, usunięty zniknął", st);
  c.ok(!zmienione.length, "↻: znane sample zachowują id i datę dodania", zmienione);
  c.ok(/1 new, 1 no longer on disk/.test(st.status), "pasek stanu opisuje zmiany", st.status);
  const nowy = await sl.evaluate(() => SL.samples.find(x => x.name === "Kick 6"));
  c.ok(nowy && nowy.add > Math.max(...Object.values(ids0).map(v => v[1])), "nowy sampel ma późniejszą datę dodania", nowy);

  // 8. folder niedostępny (np. odłączony dysk): sample zostają, folder oznaczony
  fs.renameSync(C, C + "_off");
  await sl.evaluate(() => SL.lib.rescan(null)); await H.idle(s);
  st = await stan();
  c.ok(st.n === 19 && st.folders.some(f => f.startsWith("Vocals:3:missing")), "folder niedostępny: 3 sample zostają, folder oznaczony", st.folders);
  c.ok(await sl.evaluate(() => /not found/.test(document.querySelector(".fl.missing small").textContent)), "panel pokazuje „nie znaleziono”");
  fs.renameSync(C + "_off", C);
  await sl.evaluate(() => SL.lib.rescan(null)); await H.idle(s);
  c.ok((await stan()).folders.some(f => f === "Vocals:3:ok"), "po powrocie folderu wszystko wraca");

  // 9. usunięcie folderu z biblioteki: dwa kliknięcia, pliki zostają na dysku
  const xB = sl.locator(".fl[data-id] >> nth=1 >> button.mini >> nth=1");
  await xB.click(); c.ok(/Remove\?/.test(await xB.textContent()), "pierwsze kliknięcie ✕ pyta „Usunąć?”");
  await xB.click(); await H.idle(s);
  st = await stan();
  c.ok(st.n === 15 && st.folders.length === 2 && /files stay on your disk/.test(st.status), "drugie kliknięcie usuwa Melodie z biblioteki", st);
  c.ok(st.rows === 15 && st.count === "15", "na liście widać dokładnie 15 wierszy (bez wierszy po usuniętym folderze)", st);
  c.ok(fs.readdirSync(B).length === 4, "pliki Melodii nadal na dysku");
  await H.shot(s.page, "biblioteka_lista.png");

  // 10. PL: panel, nagłówki, komunikaty
  await s.page.evaluate(() => JI18N.hub("pl")); await s.page.waitForTimeout(400);
  const pl = await sl.evaluate(() => ({ hdr: [...document.querySelectorAll("#hdr button")].map(b => b.textContent), all: document.querySelector("#fAll b").textContent, sm: document.querySelector(".fl[data-id] small").textContent }));
  c.ok(pl.hdr.join() === "★,Nazwa,Położenie,Typ,BPM,Tonacja,Długość,Format,Rozmiar,Na tym PC,Dodano" && pl.all === "Wszystkie sample" && /sampli|sample/.test(pl.sm), "PL: nagłówki, „Wszystkie sample”, liczby w panelu", pl);
  await sl.evaluate(() => SL.lib.rescan(null)); await H.idle(s);
  c.ok(/nic się nie zmieniło/.test((await stan()).status), "PL: komunikat po sprawdzeniu folderów", (await stan()).status);
  await H.shot(s.page, "biblioteka_pl.png");
  await s.page.evaluate(() => JI18N.hub("en"));
  const err1 = s.errors.slice(); await s.close();

  // 11. ponowne uruchomienie: biblioteka wczytana z dysku (bez ponownego dodawania)
  s = await H.launch({ lang: "en", profile: prof, slDir }); sl = s.sl;
  await sl.waitForFunction(() => SL.samples.length > 0, null, { timeout: 30000 }); await H.idle(s);
  st = await stan();
  c.ok(st.n === 15 && st.folders.join() === "Drums:12:ok,Vocals:3:ok", "po ponownym uruchomieniu lista jest od razu", st);
  c.ok(await sl.evaluate(() => SL.events.some(e => e.type === "scan-done")), "po starcie program sam sprawdza foldery w tle");
  const err2 = s.errors.slice(); await s.close();

  // 12. uszkodzony plik biblioteki: start z pustą biblioteką, kopia uszkodzonego pliku obok, komunikat
  const dataDir = prof ? path.join(prof, "sample-library") : slDir, plik = path.join(dataDir, "library.json");
  c.ok(fs.existsSync(plik), "plik biblioteki zapisany w folderze danych programu", plik);
  fs.writeFileSync(plik, "{ to nie jest JSON");
  s = await H.launch({ lang: "en", profile: prof, slDir }); sl = s.sl;
  await sl.waitForFunction(() => /damaged/.test(document.getElementById("status").textContent), null, { timeout: 15000 }).catch(() => { });
  st = await stan();
  c.ok(st.n === 0 && /damaged/.test(st.status), "uszkodzony plik: pusta biblioteka i komunikat", st.status);
  c.ok(fs.readdirSync(dataDir).some(f => /^library\.bad-\d+\.json$/.test(f)), "uszkodzony plik zachowany obok (library.bad-….json)", fs.readdirSync(dataDir));
  const err3 = s.errors.slice(); await s.close();

  // 13. pliki użytkownika nietknięte
  const po = pliki(), zm = Object.keys(przed).filter(k => po[k] !== przed[k]).concat(Object.keys(po).filter(k => !przed[k] && !/Kick 6/.test(k)));
  c.ok(!zm.length, "żaden plik w folderach sampli nie został zmieniony, przeniesiony ani usunięty przez program", zm);
  try { fs.rmSync(ROOT, { recursive: true, force: true }); if (prof) fs.rmSync(prof, { recursive: true, force: true }); if (slDir) fs.rmSync(slDir, { recursive: true, force: true }); } catch { }
  c.done([...err1, ...err2, ...err3]);
})().catch(e => { console.error(e); process.exit(2); });
