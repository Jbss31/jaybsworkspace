// Etap 28: kilka klipów Visualizer+ naraz - ta sama ścieżka z przejściem (błąd A), osobne ścieżki (błąd B), wyścig w silniku, eksport.
const H = require("./harness"), fs = require("fs"), path = require("path"), cp = require("child_process");
(async () => {
  const c = H.checker("t_vz_wiele"); const s = await H.launch(); const ve = s.ve, P = s.page;
  await H.importMedia(ve, ["beat.wav"]);
  await ve.evaluate(async () => { const a = [...VE.assets.values()][0]; await VE.opAddAsset(a.id, 0, null, true); });
  // pomocnik: zbuduj scenariusz (klipy "miks", różne tryby, żeby obrazy się różniły)
  const setup = sc => ve.evaluate(sc => {
    const P = VE.proj, a = [...VE.assets.values()][0], tr = P.tracks.filter(t => t.k === "v").map(t => t.id); // [Video 3, Video 2, Video 1]
    P.clips = P.clips.filter(c => c.k !== "viz2"); P.trans = []; VE.VZ.pauseAll();
    const mk = (t, s, d, mode) => { const c = VE.mkViz2(t, s, d, a.id); c.vsrc = "mix"; c.vz.set = { mode }; P.clips.push(c); return c; };
    let c1, c2;
    if (sc === "A") { c1 = mk(tr[2], 0, 4, "spectrum"); c2 = mk(tr[2], 4, 4, "scope"); P.trans.push({ id: VE.uid(), a: c1.id, b: c2.id, type: "fade", d: 1 }); VE.fixTrans(); }
    if (sc === "B1") { c1 = mk(tr[2], 0, 4, "spectrum"); c2 = mk(tr[1], 4, 4, "scope"); }
    if (sc === "B2") { c1 = mk(tr[2], 0, 8, "spectrum"); c2 = mk(tr[1], 0, 8, "scope"); }
    VE.commit("t"); return [c1.id, c2.id];
  }, sc);
  // odtwarzanie z pomiarem: dla każdego klipu - przebiegi silnika, błędy, wiek pokazywanej klatki
  const play = (ids, from, dur) => ve.evaluate(async ([ids, from, dur]) => {
    VE.seek(from); await new Promise(r => setTimeout(r, 1500)); const res = {}; for (const id of ids) res[id] = { runs: new Set(), err: "", first: null, ages: [], start: [] };
    VE.play(); const t0 = performance.now();
    while (performance.now() - t0 < dur * 1000) {
      await new Promise(r => setTimeout(r, 100)); const tm = VE.tm;
      for (const id of ids) { const S = VE.VZ.sess.get("pv:" + id), r = S && S.run, o = res[id]; if (!r) continue;
        if (!o.runs.has(r.id)) { o.runs.add(r.id); o.start.push([+tm.toFixed(2), +r.start.toFixed(2)]); } if (r.err) o.err = r.err;
        const n = Math.floor((tm - r.start) * r.fps + 1e-6); let b = -1; for (const k of r.frames.keys()) if (k <= n && k > b) b = k;
        if (b >= 0) { if (o.first === null) o.first = +tm.toFixed(2); o.ages.push([+tm.toFixed(2), +(tm - (r.start + b / r.fps)).toFixed(2)]); } }
    }
    VE.pause(); const out = {}; for (const id of ids) { const o = res[id]; out[id] = { runs: o.runs.size, err: o.err, first: o.first, ages: o.ages, start: o.start, count: (VE.VZ.sess.get("pv:" + id) || {}).run ? VE.VZ.sess.get("pv:" + id).run.count : 0 }; }
    return out;
  }, [ids, from, dur]);
  const ageAt = (ages, a, b) => { const x = ages.filter(q => q[0] >= a && q[0] < b).map(q => q[1]); return x.length ? +Math.max(...x).toFixed(2) : null; };

  // ---- A: ta sama ścieżka, przejście 1 s na granicy 4 s (widoczność: klip 1 do 4,5 s, klip 2 od 3,5 s) ----
  let [a1, a2] = await setup("A");
  const rg = await ve.evaluate(([a, b]) => [VE.VZ.rangeOf(VE.clipById(a)), VE.VZ.rangeOf(VE.clipById(b))], [a1, a2]);
  c.ok(Math.abs(rg[0].hi - 4.5) < 1e-6 && Math.abs(rg[1].lo - 3.5) < 1e-6, "A: zasięg silnika obejmuje przejście (klip 1 do 4,5 s, klip 2 od 3,5 s)", rg);
  let R = await play([a1, a2], 2, 4.5);
  console.log("  A:", JSON.stringify({ k1: { runs: R[a1].runs, err: R[a1].err, count: R[a1].count }, k2: { runs: R[a2].runs, start: R[a2].start, err: R[a2].err, first: R[a2].first } }));
  c.ok(R[a1].runs === 1 && R[a2].runs === 1, "A: każdy klip ma jeden przebieg silnika (bez restartów w przejściu)", { k1: R[a1].runs, k2: R[a2].runs, starty2: R[a2].start });
  c.ok(!R[a1].err && !R[a2].err, "A: brak błędów silnika (wcześniej: „Cannot set properties of null”)", [R[a1].err, R[a2].err]);
  c.ok(R[a2].start.length && Math.abs(R[a2].start[0][1] - 3.5) < .06 && R[a2].start[0][0] < 3.5, "A: klip 2 przygotowany przed przejściem, od początku przejścia (3,5 s)", R[a2].start);
  c.ok(R[a1].count >= Math.floor((4.5 - 2) * 20) - 1, "A: klip 1 liczony do końca przejścia (4,5 s), nie zamrożony na 4,0 s", R[a1].count);
  const agA1 = ageAt(R[a1].ages, 3.6, 4.45), agA2 = ageAt(R[a2].ages, 3.6, 6);
  console.log("  A: najstarsza pokazana klatka w przejściu: klip 1", agA1, "s, klip 2 (od 3,6 s)", agA2, "s");
  c.ok(agA2 !== null && agA2 < 2, "A: klip 2 pokazuje bieżące klatki w przejściu i po nim (wolne środowisko: opóźnienie < 2 s)", agA2);

  // ---- B1: osobne ścieżki, jeden po drugim ----
  let [b1, b2] = await setup("B1");
  R = await play([b1, b2], 2, 4.5);
  c.ok(R[b1].first !== null && R[b2].first !== null && R[b1].runs === 1 && R[b2].runs === 1 && !R[b1].err && !R[b2].err, "B1: osobne ścieżki jeden po drugim - oba działają", { k1: R[b1].first, k2: R[b2].first });
  c.ok(ageAt(R[b1].ages, 2.5, 3.9) < 1 && ageAt(R[b2].ages, 4.6, 6.3) < 1, "B1: oba z bieżącymi klatkami", [ageAt(R[b1].ages, 2.5, 3.9), ageAt(R[b2].ages, 4.6, 6.3)]);

  // ---- B2: osobne ścieżki, nakładające się w czasie ----
  [b1, b2] = await setup("B2");
  const pl = await ve.evaluate(() => VE.R.plan(4).map(i => i.c && i.c.vz && i.c.vz.set.mode));
  c.ok(JSON.stringify(pl) === '["scope"]', "B2: górny Visualizer+ (krycie 100%, Normalny) zakrywa dolny - dolny nie jest liczony", pl);
  R = await play([b1, b2], 2, 4);
  c.ok(R[b1].runs === 0 && R[b2].runs === 1 && ageAt(R[b2].ages, 2.6, 6) < 1, "B2: działa tylko widoczny silnik, z bieżącymi klatkami", { dolny: R[b1].runs, górny: R[b2].runs, opóźnienie: ageAt(R[b2].ages, 2.6, 6) });
  // górny z kryciem 50%: widać oba -> oba liczone
  await ve.evaluate(id => { VE.clipById(id).vz.op = .5; VE.commit("op"); }, b2);
  const pl2 = await ve.evaluate(() => VE.R.plan(4).map(i => i.c.vz.set.mode));
  c.ok(JSON.stringify(pl2) === '["spectrum","scope"]', "B2: górny z kryciem 50% - widać oba, oba w planie", pl2);
  await ve.evaluate(id => { const v = VE.clipById(id).vz; v.op = 1; v.blend = "screen"; VE.commit("bl"); }, b2);
  const pl3 = await ve.evaluate(() => VE.R.plan(4).map(i => i.c.vz.set.mode));
  c.ok(JSON.stringify(pl3) === '["spectrum","scope"]', "B2: górny w trybie „Ekran” - widać oba, oba w planie", pl3);

  // ---- wyścig w silniku: szybkie zlecenia jedno po drugim (jak przy przewijaniu) ----
  const race = await ve.evaluate(async () => {
    const f = document.createElement("iframe"); f.style.cssText = "position:fixed;left:-9999px;width:1280px;height:720px"; f.src = "../visualizer/index.html?vz=1&eng=1"; document.body.appendChild(f);
    const got = []; const h = e => { if (e.source === f.contentWindow && e.data && /^vz-(err|done|frame)$/.test(e.data.type)) got.push([e.data.type, e.data.id, e.data.err || ""]); }; addEventListener("message", h);
    await new Promise(r => { const k = e => { if (e.source === f.contentWindow && e.data.type === "vz-hello") { removeEventListener("message", k); r(); } }; addEventListener("message", k); });
    const d = await VE.VZ.pcmOf([...VE.assets.values()][0]);
    f.contentWindow.postMessage({ type: "vz-pcm", key: "k", sr: d.sr, len: d.len, ch: d.ch }, "*"); await new Promise(r => setTimeout(r, 300));
    for (let i = 1; i <= 6; i++) { f.contentWindow.postMessage({ type: "vz-render", id: i, key: "k", settings: { mode: "spectrum" }, start: i * .5, frames: 20, fps: 20, w: 160, h: 90, warm: .5 }, "*"); f.contentWindow.postMessage({ type: "vz-limit", id: i, max: 100 }, "*"); await new Promise(r => setTimeout(r, i % 2 ? 5 : 40)); }
    const t0 = performance.now(); while (!got.some(g => g[0] === "vz-done" && g[1] === 6) && performance.now() - t0 < 15000) await new Promise(r => setTimeout(r, 50));
    removeEventListener("message", h); f.remove();
    return { errs: got.filter(g => g[0] === "vz-err"), done6: got.some(g => g[0] === "vz-done" && g[1] === 6), frames6: got.filter(g => g[0] === "vz-frame" && g[1] === 6).length };
  });
  c.ok(race.errs.length === 0 && race.done6 && race.frames6 === 20, "silnik: 6 szybkich zleceń po sobie - bez błędów, ostatnie policzone w całości (20 klatek)", race);

  // ---- eksport przez przejście (scenariusz A), 3-5 s ----
  [a1, a2] = await setup("A");
  await ve.evaluate(() => { VE.proj.ioIn = 3; VE.proj.ioOut = 5; });
  for (const f of fs.readdirSync(H.OUT)) if (/\.(mp4|gif)$/.test(f)) fs.unlinkSync(path.join(H.OUT, f));
  await ve.click("#bexp"); await ve.waitForSelector("#xfm"); await ve.selectOption("#xfm", "mp4");
  const sels = await ve.$$(".ovl .mbox select"); await ve.selectOption("#xrg", "io"); await ve.selectOption("#xrs", "480");
  await ve.locator(".ovl .mbox button", { hasText: /Eksportuj/ }).click();
  await ve.waitForFunction(() => !VE.exporting && /zakończony|Błąd|nie powiódł/i.test((document.querySelector(".ovl .mbox") || {}).textContent || ""), null, { timeout: 300000 }).catch(() => {});
  const msg = await ve.evaluate(() => (document.querySelector(".ovl .mbox") || {}).textContent || "");
  const out = fs.readdirSync(H.OUT).filter(f => f.endsWith(".mp4"))[0];
  c.ok(/zakończony/.test(msg) && out, "eksport 3-5 s przez przejście między dwoma Visualizer+ kończy się poprawnie", msg.replace(/\s+/g, " ").slice(0, 120));
  if (out) {
    // klatki w przejściu (3,5-4,5 s) zmieniają się z klatki na klatkę (nie zamrożone, nie napis „liczenie klatek”)
    const raw = cp.execFileSync(H.FF, ["-v", "error", "-i", path.join(H.OUT, out), "-vf", "scale=64:36,format=gray", "-f", "rawvideo", "-"]);
    const fsz = 64 * 36, n = raw.length / fsz, d = []; for (let i = 1; i < n; i++) { let x = 0; for (let k = 0; k < fsz; k++) x += Math.abs(raw[i * fsz + k] - raw[(i - 1) * fsz + k]); d.push(x / fsz); }
    const tr = d.slice(Math.round(.5 * 30), Math.round(1.5 * 30)), frozen = tr.filter(x => x < .05).length;
    console.log("  eksport: klatek", n, "· w przejściu zamrożonych (bez zmiany):", frozen, "/", tr.length);
    c.ok(n === 60 && frozen <= 2, "eksport: w przejściu obraz zmienia się w każdej klatce (60 klatek, ≤ 2 bez zmiany)", { n, frozen });
    cp.execFileSync(H.FF, ["-v", "error", "-y", "-i", path.join(H.OUT, out), "-vf", "select=eq(n\\,30)", "-frames:v", "1", path.join(H.OUT, "przejscie_4s.png")]);
  }
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
