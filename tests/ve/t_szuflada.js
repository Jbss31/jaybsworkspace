// Seria C, etap C1 (2026-11-07): szuflada klatek kluczowych pod klipem (ve-kdr.js). Wszystko prawdziwą myszą i klawiaturą:
// przycisk ◆ na klipie, U, przeciąganie rombu (i cofnij), zaznaczanie ramką + Delete, Alt+przeciągnij = kopia, Ctrl+C / Ctrl+V,
// dwuklik = nowa klatka bez zmiany kształtu, ◆ ◂ ▸ w nagłówku wiersza, klik w klip czyści zaznaczenie klatek, PL/EN.
const H = require("./harness"), N = require("./narzedzia"), path = require("path");
(async () => {
  const c = H.checker("t_szuflada"); const s = await H.launch(); const ve = s.ve, P = s.page; const shots = [];
  const tl = await H.box(ve, "#tl");
  const setup = () => ve.evaluate(() => {
    const p = VE.proj; p.clips = []; p.trans = []; VE.sel.clear(); VE.KDR.open.clear(); VE.KDR.sel.clear();
    const vt = p.tracks.filter(t => t.k === "v"), cl = VE.mkSolid(vt[vt.length - 1].id, 0, 8, "#3060ff"); cl.name = "kolor";
    cl.kf.sc = [{ t: 0, v: 1, e: "s" }, { t: 2, v: 1.4, e: "s" }, { t: 5, v: 1.1, e: "s" }]; cl.kf.alpha = [{ t: 0, v: 0, e: "l" }, { t: 1, v: 1, e: "s" }];
    p.clips.push(cl); VE.commit("t"); VE.select([cl.id]); VE.TL.pps = 100; VE.TL.t0 = 0; VE.TL.y0 = 0; VE.seek(0); VE.redraw(); return cl.id;
  });
  const wait = ms => P.waitForTimeout(ms || 150);
  const st = id => ve.evaluate(id => { const c = VE.clipById(id); return { open: VE.KDR.open.has(id), rows: VE.TL.rows.filter(r => r.sub).map(r => r.sub), sc: (c.kf.sc || []).map(q => +q.t.toFixed(3)), al: (c.kf.alpha || []).map(q => +q.t.toFixed(3)), sel: VE.KDR.sel.size, scv: (c.kf.sc || []).map(q => +q.v.toFixed(3)) }; }, id);
  // pozycja rombu (strona): wiersz parametru k, klatka o czasie t
  const mark = (k, t) => ve.evaluate(([k, t]) => { const r = VE.TL.rows.find(q => q.sub === k); if (!r) return null; const m = VE.KDR.marks(r).find(q => Math.abs(q.t - t) < 1e-3); return m && { x: m.x, y: m.y }; }, [k, t]);
  const laneY = k => ve.evaluate(k => { const r = VE.TL.rows.find(q => q.sub === k); return r && r.y + r.h / 2; }, k);
  const at = (x, y) => [tl.x + x, tl.y + y];
  const tx = t => ve.evaluate(t => VE.TL.tx(t), t);

  let id = await setup(); await wait(300);
  // 1. przycisk ◆ na klipie
  const kb = await ve.evaluate(id => { const c = VE.clipById(id), r = VE.TL.rows.find(q => q.tr.id === c.tr && !q.sub); return VE.TL.kdrBtn(c, VE.TL.tx(c.s), VE.TL.tx(VE.endOf(c)), r.y + 2, r.h - 4); }, id);
  c.ok(!!kb, "zaznaczony klip z klatkami ma przycisk ◆ (szuflada)", kb);
  await P.mouse.click(...at(kb.x + kb.w / 2, kb.y + kb.h / 2)); await wait();
  let S = await st(id);
  c.ok(S.open && S.rows.join() === "*,sc,alpha", "klik w ◆: szuflada otwarta - wiersz „Wszystkie”, Skala, Krycie (kolejność jak w Inspektorze)", S);
  await shot("otwarta");
  // 2. U zamyka i otwiera
  await P.keyboard.press("U"); await wait(); const z = await st(id);
  await P.keyboard.press("U"); await wait(); const o = await st(id);
  c.ok(!z.open && z.rows.length === 0 && o.open && o.rows.length === 3, "U: zwija i rozwija szufladę zaznaczonego klipu", { z, o });
  // 3. przeciągnięcie rombu Skala 2 s -> ~3 s
  let m = await mark("sc", 2), x3 = await tx(3);
  await P.mouse.move(...at(m.x, m.y)); await P.mouse.down(); await P.mouse.move(...at(x3, m.y + 6), { steps: 10 }); await P.mouse.up(); await wait();
  S = await st(id);
  c.ok(Math.abs(S.sc[1] - 3) < 0.02 && S.sc.length === 3 && S.scv[1] === 1.4, "przeciągnięcie rombu Skali z 2 s na 3 s (wartość 140 % bez zmian, tylko czas)", S);
  const v3 = await ve.evaluate(id => VE.val(VE.clipById(id), "sc", 3), id);
  c.ok(Math.abs(v3 - 1.4) < 0.01, "podgląd/render: Skala w 3 s = 140 %", v3);
  await ve.evaluate(() => VE.undo()); await wait(); S = await st(id);
  c.ok(S.sc.join() === "0,2,5", "cofnij przywraca klatkę na 2 s", S.sc);
  // 4. ramka w wierszu Skali od 1,5 do 6 s + Delete
  let y = await laneY("sc"), xa = await tx(1.5), xb = await tx(5.5); // 5,5 s zamiast 6 s: koniec ramki z dala od prawej krawędzi osi (tam oś sama się przewija i ramka czasem gubiła klatkę z 5 s)
  await P.mouse.move(...at(xa, y - 10)); await P.mouse.down(); await P.mouse.move(...at(xb, y + 10), { steps: 8 }); await shot("ramka"); await P.mouse.up(); await wait();
  S = await st(id); c.ok(S.sel === 2, "ramka zaznacza 2 klatki (2 s i 5 s)", S.sel);
  await P.keyboard.press("Delete"); await wait(); S = await st(id);
  c.ok(S.sc.join() === "0" && (await ve.evaluate(id => !!VE.clipById(id), id)), "Delete usuwa zaznaczone klatki (klip zostaje)", S);
  await ve.evaluate(() => VE.undo()); await wait();
  // 5. Alt+przeciągnij = kopia (Krycie 1 s -> 3 s)
  m = await mark("alpha", 1); x3 = await tx(3);
  await P.keyboard.down("Alt"); await P.mouse.move(...at(m.x, m.y)); await P.mouse.down(); await P.mouse.move(...at(x3, m.y), { steps: 10 }); await P.mouse.up(); await P.keyboard.up("Alt"); await wait();
  S = await st(id); c.ok(S.al.length === 3 && S.al[1] === 1 && Math.abs(S.al[2] - 3) < 0.02, "Alt+przeciągnij: kopia klatki Krycia (oryginał na 1 s zostaje)", S.al);
  await ve.evaluate(() => VE.undo()); await wait();
  // 6. Ctrl+C / Ctrl+V: klatki Skali (ramka w wierszu Skali 0-2,5 s), wklejenie od 5 s
  y = await laneY("sc"); xa = await tx(0); xb = await tx(2.5);
  await P.mouse.move(...at(xb, y + 12)); await P.mouse.down(); await P.mouse.move(...at(xa - 8, y - 12), { steps: 6 }); // od prawej do lewej (klatka na 0 s leży na lewym brzegu osi) await P.mouse.up(); await wait();
  await P.keyboard.press("Control+C"); await ve.evaluate(() => VE.seek(5)); await wait(); await P.keyboard.press("Control+V"); await wait(300);
  S = await st(id); const toastV = await ve.evaluate(() => document.getElementById("toast").textContent);
  c.ok(S.sc.join() === "0,2,5,7" && S.scv[2] === 1 && S.scv[3] === 1.4, "Ctrl+C / Ctrl+V: 2 klatki wklejone od kursora (5 s → 100 %, 7 s → 140 %; stara klatka na 5 s zastąpiona)", { S, toastV });
  c.ok(await ve.evaluate(id => VE.proj.clips.length === 1 && !!VE.clipById(id), id), "Ctrl+V z klatkami nie wkleja klipu");
  await ve.evaluate(() => VE.undo()); await wait();
  // 7. dwuklik w wierszu Skali na 3,5 s: nowa klatka, kształt krzywej bez zmian
  const before = await ve.evaluate(id => [2.5, 3.5, 4.5].map(t => VE.val(VE.clipById(id), "sc", t)), id);
  y = await laneY("sc"); const x35 = await tx(3.5); await P.mouse.dblclick(...at(x35, y)); await wait();
  S = await st(id); const after = await ve.evaluate(id => [2.5, 3.5, 4.5].map(t => VE.val(VE.clipById(id), "sc", t)), id);
  c.ok(S.sc.length === 4 && S.sc.some(t => Math.abs(t - 3.5) < 0.02) && before.every((v, i) => Math.abs(v - after[i]) < 1e-3), "dwuklik w wierszu: nowa klatka na 3,5 s, krzywa bez zmian", { S, before, after });
  await ve.evaluate(() => VE.undo()); await wait();
  // 8. przyciski w nagłówku: ◆ dodaje klatkę Krycia w kursorze (6,5 s), ◂ skacze do poprzedniej
  await ve.evaluate(() => VE.seek(6.5)); await wait();
  y = await laneY("alpha"); const H0 = await ve.evaluate(() => VE.TL.HEAD);
  await P.mouse.click(...at(await ve.evaluate(() => VE.KDR.btnX(1)), y)); await wait(); S = await st(id);
  c.ok(S.al.some(t => Math.abs(t - 6.5) < 0.02), "◆ w nagłówku wiersza Krycie: klatka w kursorze (6,5 s)", S.al);
  await P.mouse.click(...at(await ve.evaluate(() => VE.KDR.btnX(0)), y)); await wait();
  c.ok(Math.abs(await ve.evaluate(() => VE.tm) - 1) < 0.02, "◂ w nagłówku: skok do poprzedniej klatki Krycia (1 s)", await ve.evaluate(() => VE.tm));
  await ve.evaluate(() => VE.undo()); await wait();
  // 9. zaznaczone klatki + klik w klip: zaznaczenie klatek znika, Delete usuwa klip (jak dotąd)
  m = await mark("sc", 5); await P.mouse.click(...at(m.x, m.y)); await wait(); const s1 = (await st(id)).sel;
  const crow = await ve.evaluate(id => { const c = VE.clipById(id), r = VE.TL.rows.find(q => q.tr.id === c.tr && !q.sub); return r.y + 20; }, id);
  await P.mouse.click(...at(await tx(4), crow)); await wait(); const s2 = (await st(id)).sel;
  c.ok(s1 === 1 && s2 === 0, "klik w romb zaznacza klatkę; klik w klip czyści zaznaczenie klatek", { s1, s2 });
  // 10. EN: napisy w szufladzie
  await ve.evaluate(() => { JI18N.setLang && JI18N.setLang("en"); VE.redraw(); }); await wait(300); await shot("en");
  await ve.evaluate(() => { JI18N.setLang && JI18N.setLang("pl"); VE.redraw(); }); await wait(200);
  // 11. szuflada bez klatek (klip zaznaczony, bez klatek): podpowiedź zamiast wierszy
  const id2 = await ve.evaluate(() => { const p = VE.proj, vt = p.tracks.filter(t => t.k === "v"), cl = VE.mkSolid(vt[0].id, 1, 4, "#30ff60"); p.clips.push(cl); VE.commit("t2"); VE.select([cl.id]); VE.KDR.toggleSel(); VE.redraw(); return cl.id; });
  await wait(200); const r2 = await ve.evaluate(id => VE.TL.rows.filter(r => r.sub && r.cs.some(c => c.id === id)).map(r => r.sub), id2);
  c.ok(r2.join() === "*", "klip bez klatek: sam wiersz „Wszystkie” z podpowiedzią", r2); await shot("bez_klatek");
  // 12. wczytanie projektu po cofnij: brak błędów, szuflada nie wskazuje na usunięte klatki
  await ve.evaluate(() => { VE.undo(); VE.undo(); }); await wait(200);
  const pr = await ve.evaluate(() => { VE.KDR.prune(); return { sel: VE.KDR.sel.size, open: [...VE.KDR.open].every(id => !!VE.clipById(id)) }; });
  c.ok(pr.open, "po cofnij: szuflada tylko dla istniejących klipów", pr);

  async function shot(n) { const f = path.join(H.OUT, "kdr_" + n + ".png"); await ve.locator("#tlwrap").screenshot({ path: f }); shots.push({ file: f, label: n }); }
  const dir = N.raportDir("szuflada"); await N.arkusz(shots, path.join(dir, "zrzuty.png"), 2, 700); console.log("  raport:", dir);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
