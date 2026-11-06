// Seria B (2026-11-06): narastanie / zanikanie obrazu klipu (vfi / vfo), przenikanie klipów na RÓŻNYCH ścieżkach, przycisk „Przejście” (T).
// Kolory jednolite (czerwony pod spodem, niebieski na górze) - krycie sprawdzane co do piksela w podglądzie i w eksporcie.
const H = require("./harness"), N = require("./narzedzia"), fs = require("fs"), path = require("path"), cp = require("child_process");
(async () => {
  const c = H.checker("t_przejscia_sciezki"); const s = await H.launch(); const ve = s.ve, P = s.page;
  const shots = [];
  // pomocnicze: dwa klipy koloru na dwóch ścieżkach
  const setup = (lo, up) => ve.evaluate(([lo, up]) => {
    const p = VE.proj; p.clips = []; p.trans = []; VE.sel.clear();
    const vt = p.tracks.filter(t => t.k === "v"); // [góra ... dół]
    const mk = (tr, s, d, col, name) => { const c = VE.mkSolid(tr.id, s, d, col); c.name = name; p.clips.push(c); return c; };
    const a = mk(vt[vt.length - 1], lo[0], lo[1], "#ff0000", "dolny"), b = up ? mk(vt[vt.length - 2], up[0], up[1], "#0000ff", "górny") : null;
    VE.commit("t"); VE.zoomFit(); VE.redraw(); return [a.id, b && b.id];
  }, [lo, up]);
  const px = async t => { await N.ustaw(ve, t, 3000); return ve.evaluate(() => { const d = document.getElementById("pv").getContext("2d").getImageData(20, 20, 1, 1).data; return [d[0], d[1], d[2]]; }); };
  const near = (a, b, tol = 14) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
  const toast = () => ve.evaluate(() => document.getElementById("toast").textContent);
  const clip = id => ve.evaluate(id => { const x = VE.clipById(id); return x ? { vfi: x.vfi || 0, vfo: x.vfo || 0, s: x.s, d: x.d } : null; }, id);

  // 1. górny zaczyna się w środku dolnego i kończy później: narastanie na całą zakładkę (3-6 s)
  let [lo, up] = await setup([0, 6], [3, 5]);
  await ve.evaluate(ids => VE.select(ids), [lo, up]); await ve.click("#btrans");
  let u = await clip(up);
  c.ok(Math.abs(u.vfi - 3) < 1e-6 && u.vfo === 0, "2 klipy na różnych ścieżkach (górny zaczyna się w środku dolnego): narastanie górnego = zakładka 3 s", u);
  c.ok(/narasta przez 3 s/.test(await toast()), "komunikat o przenikaniu", await toast());
  const p1 = await px(3.02), p2 = await px(4.5);
  shots.push({ file: await N.zrzutPodgladu(ve, path.join(H.OUT, "trs_polowa.png")), label: "przenikanie w połowie (4,5 s)" });
  const p3 = await px(6.2);
  c.ok(near(p1, [255, 0, 0], 20) && near(p2, [128, 0, 127], 16) && near(p3, [0, 0, 255]), "podgląd: 3 s czerwony, 4,5 s pół na pół, 6,2 s niebieski", { p1, p2, p3 });
  // eksport 3-6 s: kolor zmienia się płynnie (klatki rosnąco w kanale niebieskim)
  const e = await N.eksport(ve, { fmt: "mp4", t0: 3, t1: 6, res: "480" });
  c.ok(e.ok, "eksport MP4 przez przenikanie", e.msg);
  if (e.file) {
    const raw = cp.execFileSync("ffmpeg", ["-v", "error", "-i", e.file, "-vf", "scale=1:1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
    const B = []; for (let i = 0; i + 2 < raw.length; i += 3) B.push(raw[i + 2]);
    const mono = B.every((v, i) => !i || v >= B[i - 1] - 3), mid = B[Math.floor(B.length / 2)];
    c.ok(mono && B[0] < 25 && mid > 100 && mid < 155 && B[B.length - 1] > 230, "eksport: niebieski narasta równo od ~0 do ~255 (połowa ≈ 128)", { pierwsza: B[0], środek: mid, ostatnia: B[B.length - 1], klatek: B.length });
  }
  // cofnij
  await ve.evaluate(() => VE.undo()); u = await clip(up);
  c.ok(u.vfi === 0, "Ctrl+Z cofa przenikanie", u);

  // 2. górny kończy się w środku dolnego: zanikanie górnego
  [lo, up] = await setup([2, 6], [0, 4]);
  await ve.evaluate(ids => VE.select(ids), [up, lo]); await ve.click("#btrans"); u = await clip(up);
  c.ok(Math.abs(u.vfo - 2) < 1e-6 && u.vfi === 0, "górny kończy się w środku dolnego: zanikanie górnego = zakładka 2 s", u);
  const q = await px(3); c.ok(near(q, [128, 0, 127], 16), "podgląd 3 s: pół na pół", q);
  // 3. górny w środku dolnego: narastanie i zanikanie po 1 s (d/3 maks. 1 s)
  [lo, up] = await setup([0, 8], [2, 4]);
  await ve.evaluate(ids => VE.select(ids), [lo, up]); await ve.click("#btrans"); u = await clip(up);
  c.ok(Math.abs(u.vfi - 1) < 1e-6 && Math.abs(u.vfo - 1) < 1e-6, "górny w środku dolnego: narastanie i zanikanie po 1 s", u);
  // 4. jeden zaznaczony klip z partnerem na innej ścieżce (bez drugiego zaznaczenia)
  [lo, up] = await setup([0, 6], [3, 5]);
  await ve.evaluate(id => VE.select([id]), up); await P.keyboard.press("t"); u = await clip(up);
  c.ok(Math.abs(u.vfi - 3) < 1e-6, "klawisz T na jednym klipie: znajduje zakładkę z klipem na innej ścieżce", u);
  // 5. pojedynczy klip bez sąsiadów: narastanie i zanikanie
  [lo] = await setup([0, 6], null);
  await ve.evaluate(id => VE.select([id]), lo); await ve.click("#btrans"); let l = await clip(lo);
  c.ok(Math.abs(l.vfi - 1) < 1e-6 && Math.abs(l.vfo - 1) < 1e-6, "pojedynczy klip: narastanie i zanikanie obrazu po 1 s", l);
  const k0 = await px(.5), k1 = await px(3); c.ok(k0[0] > 110 && k0[0] < 145 && near(k1, [255, 0, 0]), "z czerni: 0,5 s połowa czerwieni, 3 s pełny kolor", { k0, k1 });
  // 6. dwa klipy stykające się na tej samej ścieżce: zwykłe przejście; drugi raz - zaznacza istniejące
  const st = await ve.evaluate(() => { const p = VE.proj; p.clips = []; p.trans = []; const tr = p.tracks.filter(t => t.k === "v").pop(); const a = VE.mkSolid(tr.id, 0, 4, "#ff0000"), b = VE.mkSolid(tr.id, 4, 4, "#0000ff"); p.clips.push(a, b); VE.commit("t"); VE.select([]); VE.seek(4.2); return [a.id, b.id]; });
  await ve.click("#btrans");
  let tr = await ve.evaluate(() => ({ n: VE.proj.trans.length, t: VE.proj.trans[0] && { type: VE.proj.trans[0].type, d: VE.proj.trans[0].d }, sel: VE.selTrans }));
  c.ok(tr.n === 1 && tr.t.type === "fade" && tr.t.d === 1 && tr.sel, "styk na tej samej ścieżce (kursor przy styku, bez zaznaczenia): przejście Crossfade 1 s, zaznaczone", tr);
  await ve.click("#btrans");
  tr = await ve.evaluate(() => ({ n: VE.proj.trans.length, sel: !!VE.selTrans }));
  c.ok(tr.n === 1 && tr.sel && /już jest przejście/.test(await toast()), "drugi raz: bez duplikatu, zaznacza istniejące", tr);
  // 7. nic nie zaznaczone i kursor w pustym miejscu
  await ve.evaluate(() => { VE.proj.clips = []; VE.proj.trans = []; VE.commit("t"); VE.select([]); VE.seek(1); }); await ve.click("#btrans");
  c.ok(/Zaznacz klip/.test(await toast()), "pusta oś: komunikat „Zaznacz klip…”", await toast());

  // 8. uchwyt w górnym lewym rogu klipu na osi (prawdziwa mysz): przeciągnięcie = narastanie
  [lo] = await setup([0, 6], null);
  await ve.evaluate(() => { VE.snap = false; VE.TL.pps = 100; VE.TL.t0 = 0; VE.redraw(); }); await P.waitForTimeout(200);
  const g = await ve.evaluate(id => { const r = VE.TL.rows.find(r => r.tr.id === VE.clipById(id).tr); return { x: VE.TL.tx(0), y: r.y }; }, lo);
  const bb = await ve.locator("#tl").boundingBox();
  await P.mouse.move(bb.x + g.x + 3, bb.y + g.y + 5); await P.waitForTimeout(100);
  const tip = await ve.evaluate(() => document.getElementById("tl").title);
  await P.mouse.down(); await P.mouse.move(bb.x + g.x + 103, bb.y + g.y + 5, { steps: 10 }); await P.mouse.up(); await P.waitForTimeout(200);
  l = await clip(lo);
  c.ok(Math.abs(l.vfi - 1) < .06 && /narastanie obrazu/.test(tip), "uchwyt w górnym rogu na osi: przeciągnięcie o 100 px (1 s) = narastanie ≈ 1 s, podpowiedź", { l, tip });
  shots.push({ file: path.join(H.OUT, "trs_os.png"), label: "oś: narastanie (uchwyt)" }); await (await ve.$("#tl")).screenshot({ path: shots[shots.length - 1].file });
  await ve.evaluate(() => { VE.snap = true; });
  // 9. podział / przycinanie / zapis-odczyt
  const sp = await ve.evaluate(id => { const x = VE.clipById(id); x.vfi = 1; x.vfo = 1.5; VE.commit("t"); VE.select([id]); VE.seek(3); VE.opSplit(); const L = VE.proj.clips.filter(q => q.k === "solid").sort((a, b) => a.s - b.s); return L.map(q => [q.vfi || 0, q.vfo || 0]); }, lo);
  c.ok(JSON.stringify(sp) === "[[1,0],[0,1.5]]", "podział: narastanie zostaje na lewej części, zanikanie na prawej", sp);
  const tm = await ve.evaluate(() => { const x = VE.proj.clips.filter(q => q.k === "solid").sort((a, b) => a.s - b.s)[1]; x.vfi = 1; VE.trimEnd(x, x.s + 1.2); return [x.vfi, x.vfo, x.d]; });
  c.ok(tm[0] + tm[1] <= tm[2] + 1e-9, "przycięcie: narastanie + zanikanie nie dłuższe niż klip", tm);
  const rt = await ve.evaluate(() => { const w = JSON.parse(JSON.stringify(VE.wrap())), p2 = VE.sanitize(w); return p2.clips.filter(q => q.k === "solid").map(q => [q.vfi || 0, q.vfo || 0]); });
  c.ok(rt.length === 2 && rt[0][0] === 1 && rt.flat().every(x => x >= 0), "zapis/odczyt projektu zachowuje narastanie / zanikanie", rt);
  // 10. warstwa efektu: zanikanie = siła efektu
  const fx = await ve.evaluate(() => { const p = VE.proj; p.clips = []; const vt = p.tracks.filter(t => t.k === "v"); const a = VE.mkSolid(vt[vt.length - 1].id, 0, 6, "#808080"); p.clips.push(a); VE.select([]); VE.seek(0); VE.opAddFx("tint"); const f = p.clips.find(q => q.k === "fx"); f.s = 0; f.d = 6; f.vfo = 6; VE.commit("t"); return f.id; });
  const f1 = await px(.1), f2 = await px(5.9);
  c.ok(Math.abs(f2[0] - 128) < 8 && Math.abs(f1[0] - f2[0]) > 15, "warstwa efektu z zanikaniem: na końcu efekt ≈ 0 (szary bez barwienia)", { f1, f2 });

  // 11. Visualizer+: górny (100%, Normalny) zanika nad dolnym - dolny silnik przygotowany przed odsłonięciem
  await H.importMedia(ve, ["beat.wav"]);
  const vz = await ve.evaluate(async () => {
    const p = VE.proj; p.clips = []; p.trans = []; VE.VZ.pauseAll(); const a = [...VE.assets.values()].find(x => x.name === "beat.wav");
    await VE.opAddAsset(a.id, 0, null, true); // dźwięk na osi - Visualizer+ ze źródłem „miks” słucha osi (bez niego: cisza)
    const vt = p.tracks.filter(t => t.k === "v"); const mk = (tr, s, d, mode) => { const c = VE.mkViz2(tr.id, s, d, a.id); c.vsrc = "mix"; c.vz.set = { mode }; p.clips.push(c); return c; };
    const d = mk(vt[vt.length - 1], 0, 8, "spectrum"), g = mk(vt[vt.length - 2], 0, 6, "scope"); g.vfo = 2; // górny zanika 4-6 s
    VE.commit("t"); return [d.id, g.id];
  });
  const pl = await ve.evaluate(() => [VE.R.plan(2).length, VE.R.plan(5).length]);
  c.ok(pl[0] === 1 && pl[1] === 2, "plan: dolny zakryty przed zanikaniem (2 s), widoczny w trakcie (5 s)", pl);
  const pr = await ve.evaluate(async ([d, g]) => {
    VE.seek(0); await new Promise(r => setTimeout(r, 1200)); VE.play(); const out = { przed: null, w: [] };
    const t0 = performance.now();
    while (performance.now() - t0 < 6200) {
      await new Promise(r => setTimeout(r, 200)); const S = VE.VZ.sess.get("pv:" + d), r = S && S.run;
      if (VE.tm >= 3.6 && VE.tm < 4 && out.przed === null) out.przed = r ? r.count : 0;
      if (VE.tm >= 4.3 && VE.tm < 6) { const e = VE.diag.data(1000).engines.find(x => x.clip === d); out.w.push(e ? e.lag : null); }
    }
    VE.pause(); return out;
  }, vz);
  console.log("  Visualizer+ zanikanie:", JSON.stringify(pr));
  c.ok(pr.przed > 0, "dolny Visualizer+ liczy klatki już przed odsłonięciem (start do 4 s wcześniej)", pr.przed);
  c.ok(pr.w.length && pr.w.filter(x => x != null).length >= pr.w.length - 1 && Math.max(...pr.w.filter(x => x != null)) < 1.5, "w trakcie zanikania górnego dolny ma bieżące klatki (bez rozbiegu)", pr.w);
  await N.ustaw(ve, 5, 8000); shots.push({ file: await N.zrzutPodgladu(ve, path.join(H.OUT, "trs_vz.png")), label: "Visualizer+: górny (scope) zanika nad dolnym (spectrum), 5 s" });

  const dir = N.raportDir("przejscia-sciezki"); await N.arkusz(shots, path.join(dir, "zrzuty.png"), 2, 640); console.log("  raport:", dir);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
