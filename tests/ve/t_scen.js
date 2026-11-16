// Scenariusze na plikach użytkownika (tests/dane-lokalne; bez nich media sztuczne): projekt 1 i kilka ścieżek, odtwarzanie z pomiarem płynności,
// przewijanie, przeskoki, J/K/L, przejścia, automatyzacja (klatki kluczowe), cofnij/ponów, zapis/odczyt projektu, zrzuty vs wzorce, eksport MP4 i GIF.
// Uruchamianie: bash tests/ve/run.sh t_scen   (SZYBKO=1 = bez eksportu GIF i z krótszym odtwarzaniem)
const H = require("./harness"), N = require("./narzedzia"), fs = require("fs"), path = require("path");
const SZYBKO = process.env.SZYBKO === "1";
(async () => {
  const c = H.checker("t_scen"); const s = await H.launch(); const ve = s.ve, P = s.page;
  const raport = { start: new Date().toISOString(), lokalne: {}, wyniki: {} };
  const L = N.lokalne(); raport.lokalne = { video: L.video.length, audio: L.audio.length, beaty: L.beaty.length, obrazy: L.image.length, svg: L.svg.length };
  console.log("  pliki użytkownika:", JSON.stringify(raport.lokalne));
  const shots = [];
  const shot = async (name, prog) => {
    const f = path.join(H.OUT, "scen_" + name + ".png"); await N.zrzutPodgladu(ve, f); shots.push({ file: f, label: name });
    const w = await N.wzorzec(f, "scen_" + name + "_" + zestaw, prog); c.ok(w.ok, "zrzut „" + name + "” zgodny ze wzorcem" + (w.nowy ? " (nowy wzorzec)" : ""), w); return w;
  };

  // ---------- import ----------
  const vids = N.wybierz("video", 3, { maxMB: 30, maxDur: 20, withAudio: true }).files;
  const beat = N.wybierz("beaty", 1).files[0] || N.wybierz("audio", 1).files[0];
  const imgs = N.wybierz("image", 2).files;
  // wzorce zależą od zestawu plików (inne pliki = inne zrzuty = nowe wzorce)
  const zestaw = require("crypto").createHash("md5").update([...vids, beat, ...imgs].map(f => path.basename(f)).join("|")).digest("hex").slice(0, 6);
  const as = await H.importMedia(ve, [...vids, beat, ...imgs]);
  c.ok(as.every(a => a.state === "ready"), "import: wszystkie pliki gotowe (" + as.length + ")", as.filter(a => a.state !== "ready"));
  const A = await ve.evaluate(() => Object.fromEntries([...VE.assets.values()].map(a => [a.name, { id: a.id, kind: a.kind, dur: a.dur, hasA: a.hasA, w: a.w, h: a.h, bpm: a.an && a.an.bpm || 0 }])));
  const byName = n => A[path.basename(n)];

  // ---------- S1: jedna ścieżka - klip wideo po klipie, bit pod spodem ----------
  await ve.evaluate(async ([v, b]) => {
    let t = 0; for (const id of v) { const cl = await VE.opAddAsset(id, t, null, true); t += Math.min(cl[0].d, 6); if (cl[0].d > 6) { VE.trimEnd(cl[0], cl[0].s + 6); if (cl[1]) VE.trimEnd(cl[1], cl[1].s + 6); } }
    VE.proj.clips.filter(c => c.k === "video").forEach((c, i, a) => { if (i) c.s = a[i - 1].s + a[i - 1].d; });
    VE.proj.clips.filter(c => c.k === "audio" && c.grp).forEach(c => { const v = VE.proj.clips.find(x => x.grp === c.grp && x.k === "video"); c.s = v.s; c.d = v.d; });
    await VE.opAddAsset(b, 0, null, true); VE.fixTrans(); VE.commit("s1"); VE.zoomFit();
  }, [vids.map(v => byName(v).id), byName(beat).id]);
  const s1 = await ve.evaluate(() => ({ dur: VE.projDur(), n: VE.proj.clips.length, vt: new Set(VE.proj.clips.filter(c => c.k === "video").map(c => c.tr)).size }));
  c.ok(s1.vt === 1 && s1.n >= 3, "S1: klipy wideo na jednej ścieżce", s1);
  // przejście między 1. i 2. klipem wideo
  const tr1 = await ve.evaluate(() => { const v = VE.proj.clips.filter(c => c.k === "video").sort((a, b) => a.s - b.s); if (v.length < 2) return null; VE.opTransition(v[0], "out", "fade", 1); const t = VE.proj.trans[0]; return t ? { b: VE.clipById(t.b).s, d: t.d } : null; });
  c.ok(!!tr1, "S1: przejście „Crossfade” między klipami", tr1);
  const m1 = await N.graj(ve, 0, SZYBKO ? 5 : 9); const o1 = N.ocenPlynnosc(m1);
  console.log("  S1 płynność:", JSON.stringify(o1));
  raport.wyniki.S1 = o1;
  c.ok(o1.fpsAvg >= 20, "S1: odtwarzanie ≥ 20 kl./s (wolne środowisko testowe)", o1);
  c.ok(o1.maxDt < 600, "S1: najdłuższa przerwa między klatkami < 600 ms", o1);
  c.ok(Math.abs(m1.tm - (SZYBKO ? 5 : 9)) < .6, "S1: czas po odtwarzaniu zgodny z zegarem", m1.tm);
  // przewijanie: 12 losowych pozycji (seed stały), każda pokazuje właściwy czas i klatkę
  const R = N.rng(4242), dur = s1.dur; let bad = [];
  for (let i = 0; i < 12; i++) {
    const t = +R.real(0, dur - .1).toFixed(2);
    await N.ustaw(ve, t, 4000);
    const st = await ve.evaluate(t => ({ tm: VE.tm, tc: document.getElementById("tc").textContent, seeking: [...VE.R.pvPool.values()].some(e => e.el.seeking), ktore: [...VE.R.pvPool.entries()].filter(([, e]) => e.el.seeking).map(([id, e]) => { const c = VE.clipById(id); return (c ? c.k + ":" + (c.name || "") : "?") + " ct=" + e.el.currentTime.toFixed(2) + " rs=" + e.el.readyState + " ns=" + e.el.networkState + (e.el.error ? " err=" + e.el.error.code : ""); }) }), t);
    if (Math.abs(st.tm - t) > 1e-6 || st.seeking) bad.push({ t, ...st });
  }
  c.ok(!bad.length, "S1: 12 przewinięć - czas i klatka ustawione", bad);
  // przeskoki: następne / poprzednie cięcie (strzałki), Home/End
  await ve.evaluate(() => VE.seek(0)); await ve.locator("#tl").click({ position: { x: 3, y: 3 } }).catch(() => { });
  const cuts = [];
  for (let i = 0; i < 4; i++) { await P.keyboard.press("ArrowDown"); cuts.push(await ve.evaluate(() => +VE.tm.toFixed(3))); }
  await P.keyboard.press("ArrowUp"); const back = await ve.evaluate(() => +VE.tm.toFixed(3));
  await P.keyboard.press("End"); const end = await ve.evaluate(() => +VE.tm.toFixed(3)); await P.keyboard.press("Home"); const home = await ve.evaluate(() => VE.tm);
  const exp = await ve.evaluate(() => { const p = new Set([0, VE.projDur()]); for (const c of VE.proj.clips) { p.add(+c.s.toFixed(3)); p.add(+(c.s + c.d).toFixed(3)); } return [...p].sort((a, b) => a - b); });
  c.ok(cuts.every((t, i) => Math.abs(t - exp[i + 1]) < .02) && Math.abs(back - exp[3]) < .02 && Math.abs(end - s1.dur) < .02 && home === 0, "S1: ↓/↑ skaczą po cięciach, Home/End na początek/koniec", { cuts, back, end, exp: exp.slice(0, 6) });
  // J/K/L: L = do przodu, L L = 2×, K = pauza, J = do tyłu
  await ve.evaluate(() => VE.seek(3));
  await P.keyboard.press("l"); await P.waitForTimeout(600); await P.keyboard.press("l"); await P.waitForTimeout(800);
  const rateL = await ve.evaluate(() => [VE.PL.rate, VE.isPlaying(), VE.tm]); await P.keyboard.press("k");
  const afterK = await ve.evaluate(() => [VE.isPlaying(), VE.tm]); await P.keyboard.press("j"); await P.waitForTimeout(700); await P.keyboard.press("k");
  const afterJ = await ve.evaluate(() => VE.tm);
  c.ok(rateL[0] === 2 && rateL[1] && rateL[2] > 4 && !afterK[0] && afterJ < afterK[1], "S1: J/K/L (L L = 2×, K = pauza, J = do tyłu)", { rateL, afterK, afterJ });
  await N.ustaw(ve, tr1 ? tr1.b : 1); await shot("S1_przejscie", 16);

  // ---------- S2: kilka ścieżek - wideo, obraz z automatyzacją krycia, tekst, efekt ----------
  const s2 = await ve.evaluate(async ([img]) => {
    const p = VE.proj; VE.seek(1);
    const cl = await VE.opAddAsset(img, 1, null, true); const ic = cl[0];
    ic.tf.sc = .45; ic.tf.x = .75; ic.tf.y = .3;
    ic.kf.alpha = [{ t: 0, v: 0, e: "s" }, { t: 2, v: 1, e: "s" }, { t: 4, v: .3, e: "s" }];
    ic.kf.rot = [{ t: 0, v: 0, e: "s" }, { t: 5, v: 90, e: "s" }];
    VE.seek(2); VE.opAddText(); const tx = p.clips[p.clips.length - 1]; tx.txt = "JAYBS TEST"; tx.d = 4;
    VE.select([]); VE.seek(0); VE.opAddFx("vignette"); const fx = p.clips[p.clips.length - 1]; fx.d = 8;
    VE.commit("s2"); VE.rerender();
    return { tracks: p.tracks.filter(t => t.k === "v").length, a1: VE.val(ic, "alpha", 1), a3: VE.val(ic, "alpha", 3), a5: VE.val(ic, "alpha", 5), r35: VE.val(ic, "rot", 3.5), img: ic.id, tx: tx.id };
  }, [byName(imgs[0]).id]);
  c.ok(s2.tracks >= 3, "S2: kilka ścieżek wideo", s2.tracks);
  c.ok(Math.abs(s2.a1) < 1e-6 && Math.abs(s2.a3 - 1) < 1e-6 && s2.a5 > .29 && s2.a5 < 1 && s2.r35 > 0 && s2.r35 < 90, "S2: automatyzacja krycia i obrotu liczy wartości między kluczami", s2);
  const plan = await ve.evaluate(() => VE.R.plan(3).map(i => i.kind === "clip" ? i.c.k : "trans"));
  c.ok(plan.includes("image") && plan.includes("text") && plan.includes("fx"), "S2: w chwili 3 s widać wideo, obraz, tekst i efekt", plan);
  const m2 = await N.graj(ve, 0, SZYBKO ? 4 : 7); const o2 = N.ocenPlynnosc(m2);
  console.log("  S2 płynność:", JSON.stringify(o2), "warstwy:", JSON.stringify(m2.layers.map(l => [l.name, l.avg])));
  raport.wyniki.S2 = { ...o2, warstwy: m2.layers };
  c.ok(o2.fpsAvg >= 15 && o2.maxDt < 800, "S2: odtwarzanie kilku warstw ≥ 15 kl./s, przerwa < 800 ms", o2);
  await N.ustaw(ve, 3);
  // klatka wideo w podglądzie = czas źródła klipu pod kursorem (zrzut porównywany ze wzorcem ma sens tylko wtedy)
  const kl3 = await ve.evaluate(() => VE.R.plan(3).filter(i => i.kind === "clip" && i.c.k === "video").map(i => { const e = VE.R.pvPool.get(i.c.id); return { id: i.c.id, s: +i.c.s.toFixed(2), d: +i.c.d.toFixed(2), src: +VE.srcTime(i.c, 3).toFixed(3), el: e ? +e.el.currentTime.toFixed(3) : null, seeking: e ? e.el.seeking : null }; }));
  console.log("  S2 wideo w 3 s:", JSON.stringify(kl3));
  c.ok(kl3.length && kl3.every(k => k.el != null && Math.abs(k.el - k.src) < 0.1), "S2: podgląd w 3 s pokazuje właściwą klatkę źródła", kl3);
  await shot("S2_warstwy_3s", 16);

  // ---------- cofnij / ponów ----------
  const ur = await ve.evaluate(async () => {
    const snap = () => JSON.stringify(VE.proj);
    const h0 = VE.hi, s0 = snap(), states = [s0];
    const v = VE.proj.clips.find(c => c.k === "video");
    VE.select([v.id]); VE.seek(v.s + v.d / 2); VE.opSplit(); states.push(snap());
    VE.opTransition(VE.proj.clips.filter(c => c.tr === v.tr).sort((a, b) => a.s - b.s)[1], "out", "glitch", .5); states.push(snap());
    VE.select([VE.proj.clips.find(c => c.k === "text").id]); VE.opDelete(false); states.push(snap());
    VE.select([v.id]); VE.opDuplicate(); states.push(snap());
    const n = states.length - 1, und = [];
    for (let i = 0; i < n; i++) { VE.undo(); und.push(snap() === states[n - 1 - i]); }
    const red = []; for (let i = 0; i < n; i++) { VE.redo(); red.push(snap() === states[i + 1]); }
    return { und, red, back: VE.hi - h0 };
  });
  c.ok(ur.und.every(Boolean) && ur.red.every(Boolean), "cofnij/ponów: 4 operacje (podziel, przejście, usuń, duplikuj) cofają i ponawiają się dokładnie", ur);
  // klawisze Ctrl+Z / Ctrl+Y
  const kz = await ve.evaluate(() => VE.hi); await P.keyboard.press("Control+z"); const kz1 = await ve.evaluate(() => VE.hi); await P.keyboard.press("Control+y"); const kz2 = await ve.evaluate(() => VE.hi);
  c.ok(kz1 === kz - 1 && kz2 === kz, "Ctrl+Z / Ctrl+Y działają z klawiatury", [kz, kz1, kz2]);

  // ---------- zapis / odczyt projektu ----------
  const before = await ve.evaluate(() => ({ j: JSON.stringify(VE.wrap()), clips: VE.proj.clips.length, trans: VE.proj.trans.length, kf: VE.proj.clips.reduce((a, c) => a + Object.keys(c.kf || {}).length, 0) }));
  const pf = path.join(H.OUT, "scen_projekt.jaybsv"); fs.writeFileSync(pf, before.j);
  await N.ustaw(ve, 3); const ref = path.join(H.OUT, "scen_przed_zapisem.png"); await N.zrzutPodgladu(ve, ref);
  await ve.evaluate(() => { VE.dirty = false; });
  await ve.setInputFiles("#fproj", pf); await P.waitForTimeout(800);
  const after = await ve.evaluate(() => ({ clips: VE.proj.clips.length, trans: VE.proj.trans.length, kf: VE.proj.clips.reduce((a, c) => a + Object.keys(c.kf || {}).length, 0), off: [...VE.assets.values()].filter(a => a.offline).length, relink: !document.getElementById("relink").hidden }));
  c.ok(after.clips === before.clips && after.trans === before.trans && after.kf === before.kf, "odczyt projektu: te same klipy, przejścia i klatki kluczowe", { before: { c: before.clips, t: before.trans, k: before.kf }, after });
  c.ok(after.off > 0, "odczyt projektu: pliki do wskazania (offline)", after);
  await ve.setInputFiles("#fin", H.plikiDoPola([...vids, beat, ...imgs]));
  await ve.waitForFunction(() => [...VE.assets.values()].every(a => !a.offline && (a.state === "ready" || a.state === "err")), null, { timeout: 60000 }).catch(() => { });
  const rel = await ve.evaluate(() => [...VE.assets.values()].map(a => [a.name, a.state, !!a.offline]));
  c.ok(rel.every(x => x[1] === "ready" && !x[2]), "wskazanie plików ponownie: wszystkie gotowe", rel);
  await N.ustaw(ve, 3); const aft = path.join(H.OUT, "scen_po_odczycie.png"); await N.zrzutPodgladu(ve, aft);
  const [ga, gb] = await Promise.all([N.sygnatura(ref), N.sygnatura(aft)]); let dd = 0; for (let i = 0; i < ga.length; i++) dd += Math.abs(ga[i] - gb[i]); dd /= ga.length;
  c.ok(dd < 10, "odczyt projektu: podgląd w 3 s taki sam jak przed zapisem", { różnica: +dd.toFixed(2) });

  // ---------- eksport MP4 (3 s przez przejście i warstwy) + GIF ----------
  const tB = await ve.evaluate(() => { const t = VE.proj.trans[0]; return t ? VE.clipById(t.b).s : 3; });
  const t0 = Math.max(0, +(tB - 1.5).toFixed(2)), t1 = +(t0 + 3).toFixed(2);
  const e1 = await N.eksport(ve, { fmt: "mp4", t0, t1, res: "480" });
  console.log("  eksport MP4:", e1.sek, "s ·", e1.msg.slice(0, 110));
  c.ok(e1.ok, "eksport MP4 3 s zakończony", e1.msg);
  if (e1.file) {
    const a = N.analizaPliku(e1.file); raport.wyniki.mp4 = { ...a, diffs: undefined, sek: e1.sek };
    const fps = await ve.evaluate(() => VE.proj.fps);
    c.ok(a.codec === "h264" && Math.abs(a.frames - 3 * fps) <= 1 && a.h === 480, "MP4: H.264, 480p, liczba klatek = 3 s × kl./s", { codec: a.codec, w: a.w, h: a.h, frames: a.frames, fps });
    c.ok(a.frozenRun <= 3 && a.czarne === 0, "MP4: brak zamrożeń (≤ 3 klatki bez zmiany pod rząd) i czarnych klatek", { frozenRun: a.frozenRun, czarne: a.czarne });
    // klatka eksportu ≈ podgląd w tej samej chwili
    const n = Math.round(1.5 * fps), ef = N.klatka(e1.file, n, path.join(H.OUT, "scen_eksport_klatka.png"));
    await N.ustaw(ve, t0 + n / fps); const pv = await N.zrzutPodgladu(ve, path.join(H.OUT, "scen_podglad_klatka.png"));
    const [x, y] = await Promise.all([N.sygnatura(ef), N.sygnatura(pv)]); let d = 0; for (let i = 0; i < x.length; i++) d += Math.abs(x[i] - y[i]); d /= x.length;
    c.ok(d < 14, "MP4: klatka eksportu ≈ podgląd w tej samej chwili", { różnica: +d.toFixed(2) });
    shots.push({ file: ef, label: "eksport MP4 klatka " + n }, { file: pv, label: "podgląd w tej chwili" });
  }
  if (!SZYBKO) {
    const e2 = await N.eksport(ve, { fmt: "gif", t0, t1, gw: "320", gf: 10 });
    console.log("  eksport GIF:", e2.sek, "s ·", e2.msg.slice(0, 110));
    c.ok(/Gotowe/.test(e2.msg) && e2.file, "eksport GIF 3 s zakończony", e2.msg);
    if (e2.file) { const a = N.analizaPliku(e2.file); raport.wyniki.gif = { frames: a.frames, w: a.w, h: a.h, frozenRun: a.frozenRun }; c.ok(a.codec === "gif" && a.frames === 30 && a.w === 320, "GIF: 320 px, 30 klatek (3 s × 10)", { codec: a.codec, frames: a.frames, w: a.w }); }
  }

  const dir = N.raportDir("scen");
  await N.arkusz(shots, path.join(dir, "zrzuty.png"), 3, 480);
  N.zapisz(path.join(dir, "raport.json"), raport);
  console.log("  raport:", dir);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
