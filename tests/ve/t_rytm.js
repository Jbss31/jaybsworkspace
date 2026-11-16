// Seria C, etap C4 (2026-11-07): menu prawego przycisku na suwaku (Inspektor) i „Automatyka z rytmu” (ve-rytm.js).
// Prawdziwa mysz: prawy przycisk na suwaku Skali, okno, Wstaw. Klatki leżą na beatach siatki tempa (bit pod spodem); bez bitu - ręczne BPM.
const H = require("./harness"), N = require("./narzedzia"), path = require("path");
(async () => {
  const c = H.checker("t_rytm"); const s = await H.launch(); const ve = s.ve, P = s.page; const shots = [];
  const wait = ms => P.waitForTimeout(ms || 150);
  await H.importMedia(ve, ["beat.wav"]);
  await ve.waitForFunction(() => [...VE.assets.values()].every(a => a.an), null, { timeout: 60000 }).catch(() => { });
  const id = await ve.evaluate(async () => {
    const p = VE.proj; p.clips = []; p.trans = []; const a = [...VE.assets.values()][0]; await VE.opAddAsset(a.id, 0, null, true);
    const vt = p.tracks.filter(t => t.k === "v"), cl = VE.mkSolid(vt[vt.length - 1].id, 0, 6, "#3060ff"); cl.name = "kolor"; p.clips.push(cl);
    VE.commit("t"); VE.select([cl.id]); VE.seek(1); VE.zoomFit(); VE.redraw(); return cl.id;
  });
  await ve.waitForFunction(() => VE.grid && VE.grid.length > 4, null, { timeout: 30000 }).catch(() => { });
  const grid = await ve.evaluate(() => (VE.grid || []).map(q => +q.t.toFixed(4)));
  c.ok(grid.length > 4, "bit pod spodem: siatka tempa jest", grid.length);
  const rowOf = async lab => { const rows = ve.locator("#insp .irow", { hasText: lab }); return rows.first(); };
  // 1. prawy przycisk na suwaku Skali -> menu
  // prawy przycisk na wierszu suwaka (pozycja liczona przed każdym kliknięciem: Inspektor przebudowuje się np. po analizie bitu)
  const rclick = async lab => { for (let i = 0; i < 3; i++) { await wait(200); const b = await (await rowOf(lab)).boundingBox(); await P.mouse.click(b.x + 20, b.y + b.height / 2, { button: "right" }); await wait(250); if (await ve.evaluate(() => !document.getElementById("ctx").hidden)) return; } };
  await rclick("Krycie");
  const items = await ve.evaluate(() => ({ on: !document.getElementById("ctx").hidden, it: [...document.querySelectorAll("#ctx button")].map(b => [b.textContent.trim(), b.disabled]) }));
  c.ok(items.on && items.it.some(x => /Automatyka z rytmu/.test(x[0])) && items.it.some(x => /Dodaj klatkę w kursorze/.test(x[0]) && !x[1]) && items.it.some(x => /Usuń wszystkie klatki/.test(x[0]) && x[1]), "prawy przycisk na suwaku Krycia: menu automatyki (bez klatek: „Usuń wszystkie” nieaktywne)", items);
  await shot("menu");
  await ve.locator("#ctx button", { hasText: "Automatyka z rytmu" }).click(); await wait(300);
  const dlg = await ve.evaluate(() => { const o = document.querySelector(".ovl .mbox"); return o ? { t: o.querySelector(".mhead").textContent, info: o.querySelector(".note") && o.querySelector(".note").textContent } : null; });
  c.ok(dlg && /Automatyka z rytmu · Krycie/.test(dlg.t) && /Tempo: [\d.]+ BPM/.test(dlg.info), "okno „Automatyka z rytmu · Krycie” z tempem z bitu", dlg);
  // wartości 50 % -> 100 %
  const ins = ve.locator(".ovl .mbox input[type=text]");
  await ins.nth(0).fill("50"); await ins.nth(1).fill("100"); await wait(150); await shot("okno");
  await ve.locator(".ovl .mbox button", { hasText: "Wstaw" }).click(); await wait(300);
  let k = await ve.evaluate(id => { const c = VE.clipById(id); return { kf: (c.kf.alpha || []).map(q => [+q.t.toFixed(4), +q.v.toFixed(3), q.e]), open: VE.KDR.open.has(id) }; }, id);
  const peaks = k.kf.filter(q => Math.abs(q[1] - 1) < 1e-3 && q[2] === "b"), onGrid = peaks.every(q => grid.some(g => Math.abs(g - q[0]) < 2e-3));
  c.ok(peaks.length >= 8 && onGrid && k.kf.some(q => Math.abs(q[1] - .5) < 1e-3 && q[2] === "h"), "puls co beat: szczyty 100 % na beatach siatki, opadanie do 50 %", { n: k.kf.length, peaks: peaks.length, pierwsze: k.kf.slice(0, 4) });
  c.ok(k.open, "po wstawieniu szuflada klipu otwarta (klatki widać pod klipem)");
  const vv = await ve.evaluate(([id, g]) => { const c = VE.clipById(id); const b = g.find(t => t > 1.2); return { po: VE.val(c, "alpha", b + 1 / 30), dalej: VE.val(c, "alpha", b + 0.4) }; }, [id, grid]);
  c.ok(vv.po >= .9 && vv.dalej < .53, "wartości: klatkę (1/30 s) po beacie ≥ 90 %, po 0,4 s z powrotem ~50 %", vv);
  await shot("po_wstawieniu");
  // 2. cofnij, potem schody co takt
  await ve.evaluate(() => VE.undo()); await wait();
  k = await ve.evaluate(id => (VE.clipById(id).kf.alpha || []).length, id); c.ok(k === 0, "cofnij usuwa wszystkie wstawione klatki (jeden krok)", k);
  await ve.evaluate(([id]) => { VE.RYT.dialog(VE.clipById(id), "alpha"); }, [id]); // bez czekania na zamknięcie okna await wait(300);
  await ve.selectOption(".ovl .mbox select >> nth=0", "steps"); await ve.selectOption(".ovl .mbox select >> nth=1", "4");
  await ins.nth(0).fill("40"); await ins.nth(1).fill("100"); await ve.locator(".ovl .mbox button", { hasText: "Wstaw" }).click(); await wait(300);
  k = await ve.evaluate(id => VE.clipById(id).kf.alpha.map(q => [+q.t.toFixed(4), +q.v.toFixed(3), q.e]), id);
  const bars = await ve.evaluate(() => VE.grid.filter(q => q.bar).map(q => +q.t.toFixed(4)));
  c.ok(k.length >= 2 && k.every(q => q[2] === "h" && bars.some(b => Math.abs(b - q[0]) < 2e-3)) && Math.abs(k[0][1] - .4) < 1e-3 && Math.abs(k[1][1] - .6) < 1e-3, "schody co takt: klatki skokowe na pierwszych beatach taktów, 40 % → 60 % → …", { k, bars: bars.slice(0, 4) });
  // 3. menu: usuń wszystkie / dodaj w kursorze
  await rclick("Krycie");
  await ve.locator("#ctx button", { hasText: "Usuń wszystkie klatki" }).click(); await wait();
  c.ok(await ve.evaluate(id => !VE.clipById(id).kf.alpha, id), "menu: „Usuń wszystkie klatki”");
  await rclick("Krycie");
  await ve.locator("#ctx button", { hasText: "Dodaj klatkę w kursorze" }).click(); await wait();
  c.ok(await ve.evaluate(id => { const a = VE.clipById(id).kf.alpha; return a && a.length === 1 && Math.abs(a[0].t - 1) < 1e-6; }, id), "menu: „Dodaj klatkę w kursorze” (1 s)");
  // 4. bez bitu: tempo wpisane ręcznie (90 BPM -> co 0,667 s)
  const id2 = await ve.evaluate(() => { const p = VE.proj; p.clips = p.clips.filter(q => q.k !== "audio"); VE.commit("bez bitu"); return p.clips[0].id; });
  await ve.evaluate(() => VE.rebuildBeats()); await wait();
  await ve.evaluate(id => { VE.RYT.dialog(VE.clipById(id), "alpha"); }, id2); await wait(300);
  const vis = await ve.evaluate(() => [...document.querySelectorAll(".ovl .mbox .xr")].map(r => [r.textContent.trim().slice(0, 20), r.style.display !== "none"]));
  c.ok(vis.some(r => /Tempo \(BPM\)/.test(r[0]) && r[1]), "bez siatki tempa: pole „Tempo (BPM)” widoczne", vis);
  await ve.locator(".ovl .mbox input[type=text] >> nth=2").fill("90"); await ve.selectOption(".ovl .mbox select >> nth=0", "saw");
  await ve.locator(".ovl .mbox input[type=text] >> nth=0").fill("20"); await ve.locator(".ovl .mbox input[type=text] >> nth=1").fill("100");
  await shot("bez_bitu"); await ve.locator(".ovl .mbox button", { hasText: "Wstaw" }).click(); await wait(300);
  k = await ve.evaluate(id => VE.clipById(id).kf.alpha.filter(q => q.e === "l").map(q => +q.t.toFixed(4)), id2);
  c.ok(k.length >= 8 && k.every((t, i) => !i || Math.abs(t - k[i - 1] - 2 / 3) < 2e-3), "piła z 90 BPM: początki co 0,667 s", k.slice(0, 5));
  // 5. EN
  await ve.evaluate(id => { JI18N.setLang("en"); VE.RYT.dialog(VE.clipById(id), "alpha"); }, id2); await wait(400); await shot("en");
  await ve.locator(".ovl .mbox button", { hasText: "Cancel" }).click(); await ve.evaluate(() => JI18N.setLang("pl"));

  async function shot(n) { const f = path.join(H.OUT, "rytm_" + n + ".png"); await P.screenshot({ path: f }); shots.push({ file: f, label: n }); }
  const dir = N.raportDir("rytm"); await N.arkusz(shots, path.join(dir, "zrzuty.png"), 2, 760); console.log("  raport:", dir);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
