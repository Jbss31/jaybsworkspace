// Seria D (2026-11-12): mapa projektu nad osią czasu (przesuwanie widoku, dwuklik = cały projekt) i skrót G = edytor krzywych.
const H = require("./harness");
(async () => {
  const c = H.checker("t_mapa"); const s = await H.launch(); const ve = s.ve, P = s.page;
  await H.importMedia(ve, ["k1.webm", "beat.wav"]);
  await ve.evaluate(async () => { const A = [...VE.assets.values()]; let t = 0; for (const a of A) { await VE.opAddAsset(a.id, t, null, true); } const v = VE.proj.clips.find(c => c.k === "video"); for (let i = 1; i < 6; i++) { const d = JSON.parse(JSON.stringify(v)); d.id = VE.uid(); d.s = v.s + i * v.d; VE.proj.clips.push(d); } VE.commit("t"); VE.zoomFit(); });
  await P.waitForTimeout(300);
  const m = await ve.$("#tlmini"), b = await m.boundingBox();
  c.ok(b && b.height >= 12 && b.width > 250, "mapa projektu w pasku nad osią czasu", b);
  // kolory klipów na mapie: wideo (niebieski) i audio (zielony)
  const kol = await ve.evaluate(() => { const cv = document.getElementById("tlmini"), g = cv.getContext("2d"), d = g.getImageData(0, 0, cv.width, cv.height).data; let bl = 0, gr = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 2] > 180 && d[i] < 140) bl++; if (d[i + 1] > 160 && d[i] < 140 && d[i + 2] < 140) gr++; } return { bl, gr }; });
  c.ok(kol.bl > 50 && kol.gr > 50, "na mapie widać klipy wideo i audio", kol);
  // przybliżenie: widać mały fragment; przeciągnięcie ramki przesuwa widok
  await ve.evaluate(() => { VE.TL.pps = 400; VE.TL.setT0(0); VE.redraw(); });
  await P.waitForTimeout(200);
  const t0a = await ve.evaluate(() => VE.TL.t0);
  await P.mouse.move(b.x + 3, b.y + b.height / 2); await P.mouse.down(); await P.mouse.move(b.x + b.width * .5, b.y + b.height / 2, { steps: 6 }); await P.mouse.up();
  const v1 = await ve.evaluate(() => ({ t0: VE.TL.t0, dur: VE.projDur(), span: VE.TL.span() }));
  c.ok(v1.t0 > t0a + v1.dur * .3, "przeciągnięcie ramki na mapie przesuwa widok osi", v1);
  // klik daleko od ramki: widok skacze w to miejsce
  await P.mouse.click(b.x + b.width * .9, b.y + b.height / 2); await P.waitForTimeout(100);
  const v2 = await ve.evaluate(() => VE.TL.t0 + VE.TL.span() / 2);
  c.ok(Math.abs(v2 - v1.dur * 1.02 * .9) < v1.dur * .1 || v2 > v1.dur * .75, "klik na mapie = środek widoku w tym miejscu", { srodek: v2, dur: v1.dur });
  await P.mouse.dblclick(b.x + 20, b.y + b.height / 2); await P.waitForTimeout(200);
  const v3 = await ve.evaluate(() => ({ t0: VE.TL.t0, span: VE.TL.span(), dur: VE.projDur() }));
  c.ok(v3.t0 === 0 && v3.span >= v3.dur, "dwuklik na mapie = cały projekt", v3);
  // G = edytor krzywych
  await ve.locator("#tl").click({ position: { x: 300, y: 5 } }).catch(() => {});
  const on0 = await ve.evaluate(() => VE.CRV.on); await ve.locator("body").press("g"); await P.waitForTimeout(150); const on1 = await ve.evaluate(() => VE.CRV.on);
  await ve.locator("body").press("g"); await P.waitForTimeout(150); const on2 = await ve.evaluate(() => VE.CRV.on);
  c.ok(on1 === !on0 && on2 === on0, "skrót G pokazuje / ukrywa edytor krzywych", [on0, on1, on2]);
  await P.screenshot({ path: require("path").join(H.OUT, "mapa_projektu.png") });
  // 2026-11-13: wysokość edytora krzywych - przeciągnięcie uchwytu, ścieżki osi zostają tej samej wysokości, zapamiętanie, dwuklik = domyślna
  await ve.evaluate(() => { if (VE.CRV.on) VE.CRV.toggle(); VE.setTlH(200); VE.CRV.toggle(); }); // mała oś: jest miejsce na wyższy edytor
  await P.waitForTimeout(200);
  const st = () => ve.evaluate(() => ({ crv: document.getElementById("crv").getBoundingClientRect().height, tl: document.getElementById("tl").getBoundingClientRect().height, H: VE.CRV.H, ls: localStorage.getItem("ve.crvh"), cw: document.getElementById("crvc").height }));
  const a0 = await st(); const gb = await (await ve.$("#crvg")).boundingBox();
  c.ok(gb && gb.height >= 4, "uchwyt zmiany wysokości nad edytorem krzywych", gb);
  await P.mouse.move(gb.x + gb.width / 2, gb.y + 3); await P.mouse.down(); await P.mouse.move(gb.x + gb.width / 2, gb.y - 100, { steps: 8 }); await P.mouse.up(); await P.waitForTimeout(250);
  const a1 = await st();
  c.ok(a1.crv > a0.crv + 80 && Math.abs(a1.tl - a0.tl) < 4 && a1.cw > a0.cw && a1.ls == String(a1.H), "przeciągnięcie uchwytu w górę: edytor wyższy o ok. 100 px, ścieżki bez zmian, wysokość zapamiętana", { a0, a1 });
  const gb1 = await (await ve.$("#crvg")).boundingBox(); await P.mouse.move(gb1.x + gb1.width / 2, gb1.y + 3); await P.mouse.down(); await P.mouse.move(gb1.x + gb1.width / 2, gb1.y + 400, { steps: 8 }); await P.mouse.up(); await P.waitForTimeout(200);
  const a2 = await st();
  c.ok(a2.H === 110 && a2.crv >= 105, "edytor nie robi się niższy niż 110 px", a2);
  await ve.evaluate(() => { VE.CRV.toggle(); VE.CRV.toggle(); }); await P.waitForTimeout(150);
  const a3 = await st();
  c.ok(Math.abs(a3.tl - a2.tl) < 4 && a3.H === 110, "zamknięcie i otwarcie edytora zachowuje wysokość i ścieżki", { a2, a3 });
  const g2 = await (await ve.$("#crvg")).boundingBox(); await P.mouse.dblclick(g2.x + g2.width / 2, g2.y + 3); await P.waitForTimeout(150);
  const a4 = await st();
  c.ok(a4.H === 210 && Math.abs(a4.tl - a0.tl) < 4, "dwuklik w uchwyt = wysokość domyślna (210 px)", a4);
  await P.screenshot({ path: require("path").join(H.OUT, "krzywe_wysokosc.png") });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
