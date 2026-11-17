// Etap b: POMIAR szybkości biblioteki na dużej liczbie plików (użytkownik ma kilkadziesiąt tysięcy sampli).
// Tworzy w folderze tymczasowym 20 000 małych plików WAV w 400 folderach (po teście usuwa), mierzy: przeglądanie folderu, wczytanie listy,
// sortowanie każdej kolumny, ponowne sprawdzenie bez zmian, płynność przewijania listy (odstępy klatek).
// Opcjonalnie: prawdziwe sample z tests\dane-lokalne\audio\sample\ (tylko odczyt) - patrz CO_TU_WRZUCIC.txt.
// Liczba plików: zmienna SL_POMIAR_N (domyślnie 20000).
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path");
const N = Math.max(1000, +process.env.SL_POMIAR_N || 20000), DIRS = 400;
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-slp-")), LIB = path.join(ROOT, "Pomiar");
const LOCAL = process.env.JDATA || path.join(H.ROOT, "tests", "dane-lokalne"), PRAWDZIWE = path.join(LOCAL, "audio", "sample");
// progi: na komputerze użytkownika (Electron) - realne wymagania; w chmurze (2 rdzenie, bez karty) - tylko zapis liczb, progi ×5
const K = H.MODE === "electron" ? 1 : 5;
(async () => {
  const c = H.checker("t_pomiar");
  // opis folderu na prawdziwe sample (folder tests\dane-lokalne nie trafia do Gita)
  try { const opis = path.join(LOCAL, "CO_TU_WRZUCIC.txt"), linia = "audio\\sample\\  - Sample Library: dowolne Twoje sample (foldery z podfolderami), test t_pomiar zmierzy na nich szybkość biblioteki (tylko odczyt)."; let t = ""; try { t = fs.readFileSync(opis, "utf8"); } catch { } if (!t.includes("audio\\sample\\")) fs.appendFileSync(opis, (t && !t.endsWith("\n") ? "\r\n" : "") + linia + "\r\n"); } catch { }
  let t0 = Date.now();
  const b = Buffer.alloc(44 + 200);
  for (let d = 0; d < DIRS; d++) { const dir = path.join(LIB, "Paczka " + Math.floor(d / 20), "Folder " + d); fs.mkdirSync(dir, { recursive: true }); for (let i = d; i < N; i += DIRS) fs.writeFileSync(path.join(dir, `Sample ${i} ${["kick", "snare", "hat", "pad", "vox"][i % 5]}.wav`), b); }
  console.log(`pomiar: utworzenie ${N} plików testowych: ${((Date.now() - t0) / 1000).toFixed(1)} s (nie wlicza się)`);

  const s = await H.launch({ lang: "en" }), sl = s.sl;
  // 1. przeglądanie folderu (od kliknięcia „Dodaj folder…” do pełnej listy)
  await H.pick(s, [LIB]); t0 = Date.now(); await sl.click("#bAdd");
  await sl.waitForFunction(n => SL.samples.length >= n, N, { timeout: 600000, polling: 100 }); await H.idle(s, 600000);
  const tAll = (Date.now() - t0) / 1000;
  let d = await sl.evaluate(() => SL.diag.data().library);
  console.log(`pomiar: przeglądanie ${d.lastScan.found} plików w ${d.lastScan.dirs} folderach: ${(d.lastScan.ms / 1000).toFixed(2)} s (${Math.round(d.lastScan.found / (d.lastScan.ms / 1000))} plików/s); od kliknięcia do listy: ${tAll.toFixed(2)} s`);
  console.log(`pomiar: wczytanie listy do modułu: silnik ${d.loadMs} ms, budowa ${d.buildMs} ms, sortowanie ${d.sortMs} ms`);
  c.ok(d.samples === N, "wszystkie pliki na liście", d.samples);
  c.ok(d.lastScan.ms < 30000 * K, `przeglądanie ${N} plików < ${30 * K} s`, d.lastScan.ms);
  c.ok(d.loadMs + d.buildMs < 3000 * K, `wczytanie listy < ${3 * K} s`, [d.loadMs, d.buildMs]);

  // 2. sortowanie każdej kolumny (kliknięcie nagłówka)
  const sorty = [];
  for (const k of ["dir", "ext", "size", "bt", "add", "name"]) { await sl.click(`#hdr [data-sort="${k}"]`); await s.page.waitForTimeout(60); sorty.push(k + " " + (await sl.evaluate(() => SL.stats.sortMs)) + " ms"); }
  console.log("pomiar: sortowanie: " + sorty.join(", "));
  const maxSort = Math.max(...sorty.map(x => +x.split(" ")[1]));
  c.ok(maxSort < 1000 * K, `sortowanie ${N} sampli < ${K} s`, sorty);

  // 3. płynność przewijania: kółko myszy przez ~3 s, odstępy klatek z trybu diagnostycznego
  await sl.locator("#vp").focus();
  await s.page.keyboard.press("Control+Shift+D"); await s.page.waitForTimeout(300);
  await sl.evaluate(() => { SL.diag.reset(); SL.stats.render.length = 0; });
  await sl.evaluate(() => SL.diag.toggle(false)); await sl.evaluate(() => SL.diag.toggle(true));   // pomiar klatek od zera
  const box = await sl.locator("#vp").boundingBox();   // w ramce: już względem całego okna
  await s.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < 60; i++) { await s.page.mouse.wheel(0, i < 40 ? 900 : -1500); await s.page.waitForTimeout(45); }
  await s.page.keyboard.press("End"); await s.page.waitForTimeout(200); await s.page.keyboard.press("Home"); await s.page.waitForTimeout(200);
  const f = await sl.evaluate(() => SL.diag.data()), top = await sl.evaluate(() => document.getElementById("vp").scrollTop);
  console.log(`pomiar: przewijanie: odstęp klatek śr. ${f.frames.avg} ms, 95% ${f.frames.p95} ms, max ${f.frames.max} ms, długie (>50 ms): ${f.frames.long}; rysowanie listy śr. ${f.list.avgMs} ms, max ${f.list.maxMs} ms (${f.list.rows} wierszy)`);
  c.ok(f.list.renders > 20, "lista przerysowana przy przewijaniu", f.list.renders);
  c.ok(f.frames.p95 < 50 * K, `przewijanie płynne: 95% odstępów klatek < ${50 * K} ms`, f.frames);
  c.ok(f.list.maxMs < 30 * K, `rysowanie widocznych wierszy < ${30 * K} ms`, f.list);
  c.ok(top === 0, "Home wraca na początek listy");
  if (f.memory) console.log(`pomiar: pamięć modułu: ${f.memory.usedMB} MB`);
  await sl.evaluate(() => SL.diag.toggle(false));
  await H.shot(s.page, "pomiar_lista.png");

  // 4. ponowne sprawdzenie bez zmian (tak jak przy każdym starcie programu)
  t0 = Date.now(); await sl.evaluate(() => SL.lib.rescan(null));
  await s.page.waitForTimeout(300); await H.idle(s, 600000);
  d = await sl.evaluate(() => SL.diag.data().library);
  console.log(`pomiar: ponowne sprawdzenie bez zmian: ${(d.lastScan.ms / 1000).toFixed(2)} s, zmiany +${d.lastScan.added} / −${d.lastScan.removed}`);
  c.ok(d.lastScan.added === 0 && d.lastScan.removed === 0, "ponowne sprawdzenie: bez zmian", d.lastScan);
  c.ok(d.lastScan.ms < 30000 * K, `ponowne sprawdzenie < ${30 * K} s`, d.lastScan.ms);

  // 5. prawdziwe sample użytkownika (jeśli są) - tylko odczyt
  if (fs.existsSync(PRAWDZIWE)) {
    t0 = Date.now(); await sl.evaluate(async p => SL.lib.add(p), [PRAWDZIWE]);
    await s.page.waitForTimeout(500); await H.idle(s, 900000);
    d = await sl.evaluate(() => SL.diag.data().library);
    console.log(`pomiar: prawdziwe sample (${PRAWDZIWE}): ${d.lastScan.found} plików w ${d.lastScan.dirs} folderach, ${(d.lastScan.ms / 1000).toFixed(2)} s`);
    c.ok(d.lastScan.found > 0, "prawdziwe sample znalezione", d.lastScan);
    // analiza BPM / tonacji / długości na prawdziwych samplach: ten folder pierwszy, do 3 minut
    const fid = await sl.evaluate(p => { const f = SL.folders.find(x => x.path.replace(/[\\/]+$/, "").toLowerCase() === p.replace(/[\\/]+$/, "").toLowerCase()); return f ? f.id : null; }, PRAWDZIWE);
    if (fid != null) {
      await sl.evaluate(id => { SL.list.setFolder(id); SL.ana.stats.n = 0; SL.ana.stats.ms = 0; SL.ana.kick(); }, fid);
      const t1 = Date.now();
      await sl.waitForFunction(id => { const v = SL.samples.filter(x => x.f === id); return v.every(x => !SL.ana.pending(x)); }, fid, { timeout: 180000, polling: 500 }).catch(() => { });
      const r = await sl.evaluate(id => { const v = SL.samples.filter(x => x.f === id), done = v.filter(x => !SL.ana.pending(x)); return { all: v.length, done: done.length, loops: done.filter(x => x.kind === 2).length, shots: done.filter(x => x.kind === 1).length, bpm: done.filter(x => x.bpm).length, bpmName: done.filter(x => x.bpmSrc === 2).length, bpmLen: done.filter(x => x.bpmSrc === 3).length, key: done.filter(x => x.key >= 0).length, keyName: done.filter(x => x.keySrc === 2).length, unsure: done.filter(x => x.unsure).length, n: SL.ana.stats.n, avg: SL.ana.stats.n ? +(SL.ana.stats.ms / SL.ana.stats.n).toFixed(1) : 0, err: SL.ana.errors }; }, fid);
      console.log(`pomiar: analiza prawdziwych sampli: ${r.done} / ${r.all} w ${((Date.now() - t1) / 1000).toFixed(1)} s (śr. ${r.avg} ms na plik); pętle ${r.loops}, one-shoty ${r.shots}; BPM ${r.bpm} (z nazwy ${r.bpmName}, z długości pętli ${r.bpmLen}); tonacja ${r.key} (z nazwy ${r.keyName}, niepewne ${r.unsure})`);
      c.ok(r.done > 0, "analiza prawdziwych sampli działa", r);
    }
  } else console.log("pomiar: brak folderu tests\\dane-lokalne\\audio\\sample\\ - pomiar na prawdziwych samplach pominięty (opis w CO_TU_WRZUCIC.txt)");

  const errs = s.errors.slice(); await s.close();
  try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { }
  c.done(errs);
})().catch(e => { console.error(e); try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { } process.exit(2); });
