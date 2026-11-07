// Seria C, etap C3 (2026-11-07): edytor krzywych 2.0 - lista parametrów (kilka krzywych naraz), skala dopasowana do klatek,
// zaznaczanie ramką, F9 / przyciski kształtu (też dla klatek zaznaczonych w szufladzie), wygięcie odcinka (FL Studio), przeciąganie kilku punktów.
const H = require("./harness"), N = require("./narzedzia"), path = require("path");
(async () => {
  const c = H.checker("t_krzywe2"); const s = await H.launch(); const ve = s.ve, P = s.page, M = P.mouse; const shots = [];
  const id = await ve.evaluate(() => {
    const p = VE.proj; p.clips = []; p.trans = []; const vt = p.tracks.filter(t => t.k === "v"), cl = VE.mkSolid(vt[vt.length - 1].id, 0, 8, "#3060ff"); cl.name = "kolor";
    cl.kf.sc = [{ t: 1, v: 1, e: "l" }, { t: 3, v: 1.5, e: "l" }, { t: 6, v: 1.2, e: "l" }]; cl.kf.alpha = [{ t: 0, v: 0, e: "l" }, { t: 2, v: 1, e: "s" }];
    p.clips.push(cl); VE.commit("t"); VE.select([cl.id]); VE.zoomFit(); VE.redraw(); return cl.id;
  });
  await ve.click("#bcrv"); await P.waitForTimeout(250); await ve.selectOption("#crvp", "sc"); await P.waitForTimeout(150);
  const cb = await H.box(ve, "#crvc"), wait = ms => P.waitForTimeout(ms || 120);
  const px = async (t, v) => { const p = await ve.evaluate(([t, v]) => VE.CRV.toPx(t, v), [t, v]); return [cb.x + p[0], cb.y + p[1]]; };
  const kf = k => ve.evaluate(([id, k]) => JSON.parse(JSON.stringify(VE.clipById(id).kf[k] || [])), [id, k]);
  // 1. lista parametrów i skala
  let st = await ve.evaluate(id => ({ list: VE.CRV.listKeys(), key: VE.CRV.key, v: [VE.CRV.v0, VE.CRV.v1], fr: VE.CRV.fitRange(VE.clipById(id), "sc") }), id);
  c.ok(st.list.join() === "sc,alpha" && st.key === "sc", "lista w lewej kolumnie: parametry z klatkami (Skala, Krycie), aktywna Skala", st);
  c.ok(st.v[0] > 0.8 && st.v[0] < 1 && st.v[1] > 1.5 && st.v[1] < 1.7, "skala wartości dopasowana do klatek Skali (100-150 %, a nie 2-800 %)", st.v);
  await shot("dwie_krzywe");
  // 2. klik w nazwę „Krycie” = edycja Krycia; pole = ukrycie krzywej
  const LT = 30, LR = 15;
  await M.click(cb.x + 50, cb.y + LT + LR + 6); await wait();
  c.ok(await ve.evaluate(() => VE.CRV.key) === "alpha", "klik w nazwę na liście: aktywny parametr Krycie", await ve.evaluate(() => VE.CRV.key));
  await M.click(cb.x + 10, cb.y + LT + 6); await wait();
  c.ok(await ve.evaluate(() => VE.CRV.hide.has("sc")), "klik w pole przy Skali: krzywa Skali ukryta");
  await M.click(cb.x + 10, cb.y + LT + 6); await M.click(cb.x + 50, cb.y + LT + 6); await wait();
  // 3. ramka zaznacza 2 punkty Skali (3 s i 6 s), F9 = łagodnie
  let [xa, ya] = await px(2.5, await ve.evaluate(() => VE.CRV.v1)), [xb, yb] = await px(6.5, await ve.evaluate(() => VE.CRV.v0));
  await M.move(xa, ya + 2); await M.down(); await M.move(xb, yb - 2, { steps: 8 }); await M.up(); await wait();
  const nsel = await ve.evaluate(() => VE.KDR.sel.size);
  c.ok(nsel === 2, "ramka w edytorze: 2 punkty zaznaczone", nsel);
  await P.keyboard.press("F9"); await wait(); let a = await kf("sc");
  c.ok(a[0].e === "b" && Math.abs(a[0].c[2] - 2 / 3) < 1e-9 && a[0].c[3] === 1 && a[1].e === "b" && Math.abs(a[1].c[0] - 1 / 3) < 1e-9 && a[1].c[1] === 0 && Math.abs(a[1].c[2] - 2 / 3) < 1e-9 && a[1].c[3] === 1 && a[2].e === "l",
    "F9: łagodne wejście i wyjście na zaznaczonych klatkach (jak Easy Ease)", a.map(q => [q.e, q.c]));
  const mid = await ve.evaluate(id => VE.val(VE.clipById(id), "sc", 2.9), id);
  c.ok(mid > 1.49 && mid < 1.5, "łagodne wejście: tuż przed klatką 3 s wartość prawie stoi (zwalnia)", mid);
  // 4. przycisk „Liniowa” na 1 zaznaczonym punkcie
  [xa, ya] = await px(3, 1.5); await M.click(xa, ya); await wait();
  await ve.locator("#crvease button[data-ease=l]").click(); await wait(); a = await kf("sc");
  c.ok(a[1].e === "l" && !a[1].c, "przycisk „Liniowa”: odcinek od zaznaczonej klatki prosty", a[1]);
  await ve.evaluate(() => VE.undo()); await ve.evaluate(() => VE.undo()); await wait();
  // 5. wygięcie odcinka 1-3 s (FL Studio): kółko w połowie przeciągnięte w górę
  const bp = await ve.evaluate(() => VE.CRV.bendPx(0));
  c.ok(!!bp, "odcinek 1-3 s ma kółko wygięcia", bp);
  const target = await px(2, 1.42);
  await M.move(cb.x + bp[0], cb.y + bp[1]); await M.down(); await M.move(cb.x + bp[0], target[1], { steps: 8 }); await M.up(); await wait();
  a = await kf("sc"); const v2 = await ve.evaluate(id => VE.val(VE.clipById(id), "sc", 2), id);
  c.ok(a[0].e === "b" && a[0].c[1] === a[0].c[3] && Math.abs(v2 - 1.42) < 0.02, "przeciągnięcie kółka: odcinek wygięty, w połowie wartość ~142 %", { c: a[0].c, v2 });
  await shot("wygiecie");
  // 6. przeciąganie 2 zaznaczonych punktów naraz (Shift+klik)
  const b0 = await kf("sc");
  [xa, ya] = await px(3, b0[1].v); await M.click(xa, ya); [xb, yb] = await px(6, b0[2].v); await P.keyboard.down("Shift"); await M.click(xb, yb); await P.keyboard.up("Shift"); await wait();
  const dx = (await px(4, b0[1].v))[0] - xa;
  await M.move(xa, ya); await M.down(); await M.move(xa + dx, ya, { steps: 8 }); await M.up(); await wait();
  a = await kf("sc");
  c.ok(Math.abs(a[1].t - 4) < 0.05 && Math.abs(a[2].t - 7) < 0.05 && Math.abs(a[1].v - b0[1].v) < 0.02, "2 zaznaczone punkty przesunięte razem o 1 s", a.map(q => [+q.t.toFixed(3), +q.v.toFixed(3)]));
  // 7. F9 bez otwartego edytora: klatki zaznaczone w szufladzie
  await ve.evaluate(id => { VE.CRV.close(); const c = VE.clipById(id); VE.KDR.sel.clear(); VE.KDR.sel.add(c.kf.alpha[1]); }, id);
  await ve.locator("#tl").focus(); await P.keyboard.press("F9"); await wait(); a = await kf("alpha");
  c.ok(a[0].e === "b" && a[0].c[3] === 1, "F9 działa też na klatkach zaznaczonych w szufladzie (edytor zamknięty)", a.map(q => [q.e, q.c]));
  await ve.evaluate(() => { VE.KDR.sel.clear(); }); await P.keyboard.press("F9"); await wait();
  c.ok(/Zaznacz klatki/.test(await ve.evaluate(() => document.getElementById("toast").textContent)), "F9 bez zaznaczonych klatek: podpowiedź");
  // 8. EN
  await ve.evaluate(id => { VE.select([id]); VE.CRV.open(VE.clipById(id), "sc"); JI18N.setLang("en"); VE.redraw(); }, id); await wait(300); await shot("en");
  await ve.evaluate(() => JI18N.setLang("pl"));

  async function shot(n) { const f = path.join(H.OUT, "crv2_" + n + ".png"); await ve.locator("#tlwrap").screenshot({ path: f }); shots.push({ file: f, label: n }); }
  const dir = N.raportDir("krzywe2"); await N.arkusz(shots, path.join(dir, "zrzuty.png"), 1, 1100); console.log("  raport:", dir);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
