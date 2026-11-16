// Etap 18: edytor krzywych automatyzacji - prawdziwa mysz na pasku pod osią czasu.
const H = require("./harness"), fs = require("fs");
(async () => {
  const c = H.checker("t_crv"); const s = await H.launch(); const ve = s.ve, P = s.page, M = P.mouse;
  await H.importMedia(ve, ["clip.webm"]);
  const cid = await ve.evaluate(async () => { const a = [...VE.assets.values()][0]; const cl = await VE.opAddAsset(a.id, 0, null, true); const v = VE.proj.clips.find(x => x.k === "video"); VE.selectIds([v.id]); VE.zoomFit(); return v.id; });
  // 1. otwarcie przyciskiem „Krzywe”
  await ve.click("#bcrv"); await P.waitForTimeout(250);
  let st = await ve.evaluate(() => ({ on: VE.CRV.on, cid: VE.CRV.cid, key: VE.CRV.key, vis: getComputedStyle(document.getElementById("crv")).display, opts: [...document.querySelectorAll("#crvp option")].map(o => o.value) }));
  c.ok(st.on && st.cid === cid && st.vis !== "none" && st.opts.includes("alpha") && st.opts.length === 24 && st.opts.includes("vol") && st.opts.includes("shp") && !st.opts.includes("fa0"), "Krzywe: pasek otwarty dla zaznaczonego klipu, 24 parametry (23 obrazu, w tym 9 nowych suwaków koloru, + Głośność; siła efektu tylko dla istniejących efektów - seria C2)", st);
  await ve.selectOption("#crvp", "alpha"); await P.waitForTimeout(100);
  const cb = await H.box(ve, "#crvc");
  const px = async (t, v) => { const p = await ve.evaluate(([t, v]) => VE.CRV.toPx(t, v), [t, v]); return [cb.x + p[0], cb.y + p[1]]; };
  const kf = () => ve.evaluate(id => JSON.parse(JSON.stringify(VE.proj.clips.find(x => x.id === id).kf.alpha || [])), cid);
  const hist0 = await ve.evaluate(() => VE.hi);
  // 2. dwuklik dodaje punkty (wartość = bieżąca, przyciąganie do klatek)
  let [x, y] = await px(1.01, 1); await M.dblclick(x, y); await P.waitForTimeout(80);
  [x, y] = await px(3, 1); await M.dblclick(x, y); // seria C3: skala dopasowana do klatek - dwuklik na widocznej krzywej await P.waitForTimeout(80);
  let a = await kf();
  c.ok(a.length === 2 && Math.abs(a[0].t - 1) < 1e-9 && Math.abs(a[1].t - 3) < 1e-9 && a.every(q => Math.abs(q.v - 1) < 1e-9), "dwuklik: 2 punkty na klatkach, wartość = bieżąca (100 %)", a);
  c.ok(await ve.evaluate(() => VE.hi) === hist0 + 2, "każdy dwuklik = jeden krok cofania");
  // 3. przeciąganie punktu w dół (wartość) i w bok (czas, przyciąganie do klatek)
  [x, y] = await px(3, 1); const [x2, y2] = await px(2.52, .25);
  await M.move(x, y); await M.down(); await M.move(x2, y2, { steps: 10 }); await M.up(); await P.waitForTimeout(80);
  a = await kf(); const fps = await ve.evaluate(() => VE.proj.fps);
  c.ok(Math.abs(a[1].v - .25) < .02 && Math.abs(a[1].t * fps - Math.round(a[1].t * fps)) < 1e-6 && Math.abs(a[1].t - 2.52) < .05, "przeciągnięcie punktu: wartość ~0.25, czas przyciągnięty do klatki", a[1]);
  const hAfterDrag = await ve.evaluate(() => VE.hi);
  c.ok(hAfterDrag === hist0 + 3, "przeciągnięcie = jeden krok cofania", { hist0, hAfterDrag });
  // wartość w podglądzie zgadza się z krzywą
  const mid = await ve.evaluate(id => { const c = VE.proj.clips.find(x => x.id === id), a = c.kf.alpha; return { val: VE.val(c, "alpha", 1.75), ev: VEFX.kfEval(a, 1.75, 1) }; }, cid);
  c.ok(Math.abs(mid.val - mid.ev) < 1e-9 && mid.val < 1 && mid.val > .25, "VE.val = kfEval (render używa tej samej krzywej)", mid);
  // 4. prawy przycisk zmienia płynność: s -> l -> h -> b
  [x, y] = await px(a[0].t, a[0].v); const seq = [];
  for (let i = 0; i < 3; i++) { await M.click(x, y, { button: "right" }); await P.waitForTimeout(60); seq.push((await kf())[0].e); }
  c.ok(seq.join(",") === "l,h,b", "prawy przycisk: gładka → liniowa → skokowa → Bézier", seq);
  a = await kf(); c.ok(JSON.stringify(a[0].c) === JSON.stringify([.42, 0, .58, 1]), "Bézier startuje jako ease-in-out", a[0].c);
  // 5. uchwyt Béziera: przeciągnięcie h1 zmienia kształt
  const hp = await ve.evaluate(id => { const c = VE.proj.clips.find(x => x.id === id), a = c.kf.alpha, q = a[0], n = a[1], dt = n.t - q.t, dv = n.v - q.v; return { h1: VE.CRV.toPx(q.t + q.c[0] * dt, q.v + q.c[1] * dv), tgt: VE.CRV.toPx(q.t + .1 * dt, q.v + .9 * dv) }; }, cid);
  const before = await ve.evaluate(id => VE.val(VE.proj.clips.find(x => x.id === id), "alpha", 1.4), cid);
  await M.move(cb.x + hp.h1[0], cb.y + hp.h1[1]); await M.down(); await M.move(cb.x + hp.tgt[0], cb.y + hp.tgt[1], { steps: 8 }); await M.up(); await P.waitForTimeout(80);
  a = await kf(); const afterV = await ve.evaluate(id => VE.val(VE.proj.clips.find(x => x.id === id), "alpha", 1.4), cid);
  c.ok(Math.abs(a[0].c[0] - .1) < .03 && Math.abs(a[0].c[1] - .9) < .05, "uchwyt h1 przesunięty (c[0]≈0.1, c[1]≈0.9)", a[0].c);
  c.ok(afterV < before - .05, "zmiana uchwytu zmienia wartości krzywej", { before, afterV });
  // 6. dwuklik na odcinku Béziera dodaje punkt bez zmiany kształtu
  const samp = () => ve.evaluate(id => { const c = VE.proj.clips.find(x => x.id === id); return [1.1, 1.3, 1.5, 1.7, 1.9, 2.1, 2.3].map(t => VE.val(c, "alpha", t)); }, cid);
  const s0 = await samp(); const vm = await ve.evaluate(id => VE.val(VE.proj.clips.find(x => x.id === id), "alpha", 1.6), cid);
  [x, y] = await px(1.6, vm); await M.dblclick(x, y + 12); await P.waitForTimeout(80);
  a = await kf(); const s1 = await samp(); const md = Math.max(...s0.map((v, i) => Math.abs(v - s1[i])));
  c.ok(a.length === 3 && Math.abs(a[1].t - 1.6) < 1e-6, "dwuklik na odcinku: nowy punkt w 1.6 s", a.map(q => [q.t, q.e]));
  c.ok(md < 1e-6, "kształt krzywej bez zmian po dodaniu punktu", md);
  // 7. pola „czas” / „wartość”
  await ve.evaluate(() => { VE.CRV.pt = 1; VE.redraw(); }); await P.waitForTimeout(50);
  await ve.fill("#crvv", "0,5"); await ve.press("#crvv", "Enter"); await P.waitForTimeout(80);
  await ve.fill("#crvt", "1.5"); await ve.press("#crvt", "Enter"); await P.waitForTimeout(80);
  a = await kf(); c.ok(Math.abs(a[1].v - .5) < 1e-9 && Math.abs(a[1].t - 1.5) < 1e-9, "pola: wartość 0,5 (przecinek) i czas 1.5", a[1]);
  await ve.fill("#crvv", "7"); await ve.press("#crvv", "Enter"); await P.waitForTimeout(60);
  a = await kf(); c.ok(a[1].v === 1, "pole wartości przycina do zakresu (krycie max 1)", a[1].v);
  // 8. Delete usuwa punkt (fokus na pasku po kliknięciu punktu)
  [x, y] = await px(a[1].t, a[1].v); await M.click(x, y); await P.keyboard.press("Delete"); await P.waitForTimeout(80);
  a = await kf(); c.ok(a.length === 2, "Delete usuwa zaznaczony punkt", a.length);
  // 9. cofanie: Ctrl+Z przywraca punkt (fokus na osi)
  await ve.evaluate(() => VE.undo()); a = await kf(); c.ok(a.length === 3, "Ctrl+Z przywraca usunięty punkt", a.length);
  // 10. kółko = zoom wartości, „Dopasuj” przywraca
  const v0 = await ve.evaluate(() => [VE.CRV.v0, VE.CRV.v1]);
  await M.move(cb.x + cb.width / 2, cb.y + cb.height / 2); await M.wheel(0, -300); await P.waitForTimeout(60);
  const v1 = await ve.evaluate(() => [VE.CRV.v0, VE.CRV.v1]);
  c.ok(v1[1] - v1[0] < (v0[1] - v0[0]) * .9, "kółko powiększa skalę wartości", { v0, v1 });
  await ve.click("#crvfit"); const v2 = await ve.evaluate(id => { const c = VE.proj.clips.find(x => x.id === id), f = VE.CRV.fitRange(c, "alpha"); return { v: [VE.CRV.v0, VE.CRV.v1], f, wszystkie: c.kf.alpha.every(q => q.v >= VE.CRV.v0 && q.v <= VE.CRV.v1) }; }, cid);
  c.ok(Math.abs(v2.v[0] - v2.f[0]) < 1e-9 && Math.abs(v2.v[1] - v2.f[1]) < 1e-9 && v2.wszystkie, "Dopasuj: skala dopasowana do klatek (wszystkie punkty widoczne) - seria C3", v2);
  await P.screenshot({ path: H.OUT + "/crv.png" });
  // 11. przycisk ∿ przy parametrze w panelu otwiera krzywą tego parametru
  await ve.evaluate(() => VE.CRV.close()); await P.waitForTimeout(60);
  const bt = await ve.$$("#insp button"); let opened = null;
  for (const b of bt) { if ((await b.textContent()).trim() === "∿") { await b.click(); await P.waitForTimeout(100); opened = await ve.evaluate(() => ({ on: VE.CRV.on, key: VE.CRV.key })); break; } }
  c.ok(opened && opened.on && opened.key === "x", "∿ przy pierwszym parametrze (Pozycja X) otwiera jego krzywą", opened);
  // 12. Esc zamyka pasek
  await M.click(cb.x + 5, cb.y + 5).catch(() => {}); await ve.focus("#crvc"); await P.keyboard.press("Escape"); await P.waitForTimeout(60);
  c.ok(!(await ve.evaluate(() => VE.CRV.on)), "Esc zamyka edytor krzywych");
  // 13. zapis projektu: krzywa z Bézierem trafia do pliku i wraca po sanitize
  const [dl] = await Promise.all([P.waitForEvent("download"), ve.evaluate(() => VE.saveProject())]);
  const fp = H.OUT + "/crv_proj.jaybsv"; await dl.saveAs(fp);
  const J = JSON.parse(fs.readFileSync(fp, "utf8"));
  const back = await ve.evaluate(j => { const p = VE.sanitize(j); return p.clips.find(x => x.k === "video").kf.alpha; }, J);
  const now = await kf();
  c.ok(JSON.stringify(back) === JSON.stringify(now), "krzywa (z Bézierem) zapisana i wczytana bez zmian", { back, now });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
