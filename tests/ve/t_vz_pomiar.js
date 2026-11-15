// 2026-11-15: pomiar podglądu Visualizera+ (plan „szybszy podgląd”, etap 1) i sprawdzenie stopni podglądu (etap 2).
// Dla kilku trybów: ile klatek na sekundę dochodzi z silnika, ile trwa policzenie klatki, jakie jest obciążenie silnika
// (1 = ledwo nadąża za czasem rzeczywistym) i na jaki stopień (480 px@20 / 640 px@30 / 960 px@30) podgląd sam przechodzi.
// Liczby zależą od komputera - test sprawdza tylko zasady (brak błędów, stopień nie rośnie przy przeciążeniu); wyniki idą do pomiary.txt.
const H = require("./harness"), fs = require("fs"), path = require("path");
const VIS = fs.readFileSync(path.join(__dirname, "..", "..", "modules", "visualizer", "index.html"), "utf8");
const ALL = [...(/<select id="mode"[^>]*>([\s\S]*?)<\/select>/.exec(VIS) || [, ""])[1].matchAll(/value="([a-z0-9]+)"/g)].map(m => m[1]);
const CHCE = (process.env.VZ_TRYBY || "spectrum,radial,scope,fireworks,vortex,vapor,pillars,plasma,dvd,tunnel").split(",").filter(m => ALL.includes(m));
const TRYBY = CHCE.length >= 3 ? CHCE : ALL.slice(0, 6);
(async () => {
  const c = H.checker("t_vz_pomiar"); const s = await H.launch(); const ve = s.ve, P = s.page;
  await H.importMedia(ve, ["beat.wav"]);
  await ve.evaluate(async () => { const a = [...VE.assets.values()][0]; await VE.opAddAsset(a.id, 0, null, true); VE.seek(0); });
  await ve.click("#bviz2"); await P.waitForTimeout(200);
  const id = await ve.evaluate(() => VE.proj.clips.find(c => c.k === "viz2").id);
  // jeden przebieg: odtwarzanie T sekund od 0,5 s; zwraca stan silnika na końcu
  const graj = (tryb, T) => ve.evaluate(async ([id, tryb, T]) => {
    const c = VE.proj.clips.find(x => x.id === id); if (tryb) { c.vz.set = { ...c.vz.set, mode: tryb }; VE.commit("tryb"); }
    VE.pause(); VE.seek(.5); VE.rerender();
    const t0 = performance.now(); let S = null;
    while (performance.now() - t0 < 15000) { VE.rerender(); S = VE.VZ.sess.get("pv:" + id); if (S && S.run && S.run.frames.size > 0 && S.run.mode === (c.vz.set.mode || "")) break; await new Promise(r => setTimeout(r, 100)); }
    const puts0 = VE.VZ.puts || 0; let rafs = 0, on = true; const tick = () => { if (on) { rafs++; requestAnimationFrame(tick); } }; requestAnimationFrame(tick);
    VE.play(); const p0 = performance.now(); let got0 = null, r0 = null, maxLag = 0;
    while (performance.now() - p0 < T * 1000) {
      await new Promise(r => setTimeout(r, 100)); const r = VE.VZ.sess.get("pv:" + id).run;
      if (r !== r0) { r0 = r; got0 = { n: r.got || 0, at: performance.now() }; }
      if (r.tFirst) { const Ta = VE.tm, head = r.start + r.count / r.fps; if (!r.done) maxLag = Math.max(maxLag, Ta - head); }
    }
    const r = VE.VZ.sess.get("pv:" + id).run, dt = (performance.now() - got0.at) / 1000; on = false;
    const out = { tryb: r.mode, w: r.w, h: r.h, fps: r.fps, stopien: r.tier, dec: r.decLoad != null ? +r.decLoad.toFixed(2) : null, n: r.msN || 0, ms: r.msAvg != null ? +r.msAvg.toFixed(1) : null,
      obc: r.msAvg != null ? +(r.msAvg * r.fps / 1000).toFixed(2) : null, opoznienie: +Math.max(0, maxLag).toFixed(2), ekran: Math.round(rafs / T), wgrania: +(((VE.VZ.puts || 0) - puts0) / T).toFixed(1),
      nastepny: VE.VZ.tier.get(r.mode) || 0, poziom: VE.VZ.pvLevel, err: r.err || "" };
    VE.pause(); await new Promise(r => setTimeout(r, 150)); return out;
  }, [id, tryb, T]);
  const wyniki = [];
  for (const tryb of TRYBY) {
    await ve.evaluate(() => { VE.VZ.tier.clear(); VE.VZ.tierCap.clear(); VE.VZ.pvLevel = 0; });
    const a = await graj(tryb, 3.5);            // stopień 0 (jak dotąd): 480 px, 20 kl./s
    let b = null, d = null;
    if (a.nastepny > 0) { b = await graj(null, 3.5); if (b.nastepny > b.stopien) d = await graj(null, 3.5); }
    wyniki.push({ tryb, a, b, d });
    const op = x => x ? `${x.w} px @ ${x.fps}: klatka ${x.ms} ms, obciążenie ${Math.round(x.obc * 100)}%, opóźnienie ${x.opoznienie} s` : "";
    console.log(`  Visualizer+ ${tryb}: ${op(a)}` + (b ? ` → ${op(b)}` : "") + (d ? ` → ${op(d)}` : "") + ` · ekran ${a.ekran} kl./s`);
  }
  const wsz = wyniki.flatMap(w => [w.a, w.b, w.d].filter(Boolean));
  c.ok(wsz.length >= TRYBY.length && wsz.every(x => !x.err && x.n > 20 && x.ms != null), "każdy tryb oddaje klatki i czas klatki silnika (bez błędów)", wsz.filter(x => x.err || !(x.n > 20)));
  c.ok(wyniki.every(w => w.a.w === 480 && w.a.fps === 20 && w.a.stopien === 0), "pierwsze odtwarzanie trybu: stopień 0 (480 px, 20 kl./s) — jak dotąd", wyniki.map(w => [w.tryb, w.a.w, w.a.fps]));
  c.ok(wsz.every(x => x.dec == null || (x.nastepny > x.stopien) === (x.dec < .38 && x.stopien < 2 && x.poziom === 0)) && wsz.every(x => x.nastepny <= x.stopien + 1), "stopień rośnie tylko, gdy silnik ma zapas (obciążenie po 30 klatkach < 38%), i tylko o jeden", wsz.map(x => [x.tryb, x.stopien, x.dec, x.nastepny]));
  c.ok(wyniki.every(w => !w.b || (w.b.w === 640 && w.b.fps === 30)) && wyniki.every(w => !w.d || (w.d.w === 960 && w.d.fps === 30)), "kolejne stopnie: 640 px @ 30, potem 960 px @ 30", wyniki.filter(w => w.b).map(w => [w.tryb, w.b.w, w.b.fps, w.d && w.d.w]));
  c.ok(wsz.every(x => x.wgrania <= x.fps + 3), "klatka Visualizera+ wgrywana do podglądu tylko raz (nie przy każdym odświeżeniu ekranu)", wsz.map(x => [x.tryb, x.wgrania, x.ekran]));
  // wymuszone przeciążenie: stopień wraca niżej i nie rośnie
  const dol = await ve.evaluate(async id => {
    const c = VE.proj.clips.find(x => x.id === id), m = c.vz.set.mode || ""; VE.VZ.tier.set(m, 2); VE.VZ.pvLevel = 0;
    VE.pause(); VE.seek(.5); VE.rerender(); const t0 = performance.now(); let S;
    while (performance.now() - t0 < 15000) { VE.rerender(); S = VE.VZ.sess.get("pv:" + id); if (S && S.run && S.run.tier === 2 && S.run.frames.size) break; await new Promise(r => setTimeout(r, 100)); }
    const r = S.run, w = r.w;
    window.dispatchEvent(new MessageEvent("message", { data: { type: "vz-frame", id: r.id, n: 9999, w: r.w, h: r.h, buf: new ArrayBuffer(8), ms: 500 } })); // nie z ramki silnika: ignorowane
    const obce = r.frames.has(9999);
    VE.play(); await new Promise(r => setTimeout(r, 400)); { const q = VE.VZ.sess.get("pv:" + id).run; q.msN = 40; q.msAvg = 60; q.tierSet = false; } await new Promise(r => setTimeout(r, 900)); VE.pause(); // 60 ms na klatkę przy 30 kl./s = obciążenie 180%
    const t1 = VE.VZ.tier.get(m), cap = VE.VZ.tierCap.get(m);
    VE.VZ.tierMax = 0; VE.seek(1.2); VE.rerender(); await new Promise(r => setTimeout(r, 400)); VE.rerender(); await new Promise(r => setTimeout(r, 300));
    const r2 = VE.VZ.sess.get("pv:" + id).run; const out = { w, obce, t1, cap, w0: r2.w, fps0: r2.fps }; VE.VZ.tierMax = 2; VE.VZ.tier.clear(); VE.VZ.tierCap.clear(); return out;
  }, id);
  c.ok(dol.w === 960 && !dol.obce, "wiadomość spoza ramki silnika jest ignorowana", dol);
  c.ok(dol.t1 === 1 && dol.cap === 1, "przeciążony silnik (obciążenie > 85%): stopień o jeden niżej i bez ponownych prób w górę", dol);
  c.ok(dol.w0 === 480 && dol.fps0 === 20, "wyłącznik stopni (tierMax = 0): podgląd wraca do 480 px @ 20", dol);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
