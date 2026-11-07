// Seria C, etap C2 (2026-11-07): linia automatyki na klipie (ve-kln.js) + klatki kluczowe głośności (podgląd i eksport).
// Prawdziwa mysz: przeciągnięcie linii bez klatek, Ctrl+klik = punkt, przeciągnięcie punktu, menu parametru, niezaznaczony klip przesuwa się jak dotąd.
// Eksport: ton 440 Hz z głośnością 1→0 (liniowo, 0-2 s), 0 (skok, 2-4 s), 1 (4-6 s) - poziom dźwięku zmierzony w pliku wynikowym.
const H = require("./harness"), N = require("./narzedzia"), fs = require("fs"), path = require("path"), cp = require("child_process");
(async () => {
  const c = H.checker("t_linia"); const s = await H.launch({ sciezki: true }); const ve = s.ve, P = s.page; const shots = [];
  const ton = path.join(H.OUT, "ton440.wav");
  if (!fs.existsSync(ton)) cp.execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=440:d=8,volume=0.5", "-ar", "48000", "-ac", "2", ton]);
  await H.importMedia(ve, [ton]);
  const tl = await H.box(ve, "#tl"), at = (x, y) => [tl.x + x, tl.y + y], wait = ms => P.waitForTimeout(ms || 150);
  const id = await ve.evaluate(async () => {
    const p = VE.proj; p.clips = []; p.trans = []; const a = [...VE.assets.values()][0];
    const cl = await VE.opAddAsset(a.id, 0, null, true); const c = cl[0]; c.d = 6; VE.commit("t"); VE.select([c.id]); VE.snap = false; VE.TL.pps = 100; VE.TL.t0 = 0; VE.redraw(); return c.id; // ton nie ma rytmu - bez przyciągania do „beatów”
  });
  await wait(300);
  const G = () => ve.evaluate(id => { const c = VE.clipById(id), g = VE.KLN.clipGeom(c); return { g, key: VE.KLN.keyOf(c), vol: c.vol, kf: (c.kf.vol || []).map(q => [+q.t.toFixed(3), +q.v.toFixed(3)]) }; }, id);
  const yAt = (id, t) => ve.evaluate(([id, t]) => { const c = VE.clipById(id), g = VE.KLN.clipGeom(c), [lo, hi] = VE.KLN.range(c, VE.KLN.keyOf(c)); return { x: VE.TL.tx(t), y: g.bot - (VE.val(c, VE.KLN.keyOf(c), t) - lo) / (hi - lo) * (g.bot - g.top) }; }, [id, t]);
  let g = await G();
  c.ok(g.key === "vol" && g.g && g.g.bot - g.g.top > 10, "klip audio: linia głośności na klipie", g);
  await shotTl("audio_linia");
  // 1. przeciągnięcie linii bez klatek w górę = głośność całego klipu
  let p = await yAt(id, 3); await P.mouse.move(...at(p.x, p.y)); await P.mouse.down(); await P.mouse.move(...at(p.x, p.y - 8), { steps: 5 }); await P.mouse.up(); await wait();
  g = await G(); c.ok(g.vol > 1.05 && !g.kf.length, "przeciągnięcie linii (bez klatek) w górę: głośność klipu rośnie, bez klatek", g.vol);
  await ve.evaluate(() => VE.undo()); await wait();
  // 2. Ctrl+klik = punkt (2 s i 4 s), punkt na 4 s przeciągnięty w dół do ~0
  for (const t of [2, 4]) { p = await yAt(id, t); await P.keyboard.down("Control"); await P.mouse.click(...at(p.x, p.y)); await P.keyboard.up("Control"); await wait(); }
  g = await G(); c.ok(g.kf.length === 2 && g.kf[0][0] === 2 && g.kf[1][0] === 4 && g.kf.every(q => Math.abs(q[1] - 1) < 1e-3), "Ctrl+klik na linii: 2 punkty (2 s, 4 s) z wartością linii (100 %)", g.kf);
  p = await yAt(id, 4); await P.mouse.move(...at(p.x, p.y)); await P.mouse.down(); await P.keyboard.down("Shift"); await P.mouse.move(...at(p.x + 30, g.g.bot + 20), { steps: 8 }); await P.keyboard.up("Shift"); await P.mouse.up(); await wait();
  g = await G(); c.ok(g.kf[1][0] === 4 && g.kf[1][1] < 0.02, "przeciągnięcie punktu w dół z Shift: głośność ~0 %, czas bez zmian", g.kf);
  const gain = await ve.evaluate(id => [1, 3, 5].map(t => +VE.R.gainAt(VE.clipById(id), t).toFixed(3)), id);
  c.ok(gain[0] === 1 && Math.abs(gain[1] - 0.5) < 0.05 && gain[2] < 0.02, "podgląd: głośność odtwarzania idzie za krzywą (1 s: 100 %, 3 s: ~50 %, 5 s: 0 %)", gain);
  await shotTl("punkty");
  // 3. Delete na zaznaczonym punkcie
  p = await yAt(id, 2); await P.mouse.click(...at(p.x, p.y)); await wait(); await P.keyboard.press("Delete"); await wait();
  g = await G(); c.ok(g.kf.length === 1 && g.kf[0][0] === 4 && await ve.evaluate(id => !!VE.clipById(id), id), "klik w punkt + Delete: usuwa punkt, klip zostaje", g.kf);
  // 4. eksport: dokładna krzywa głośności, poziom dźwięku w pliku
  await ve.evaluate(id => { const c = VE.clipById(id); c.vol = 1; c.kf.vol = [{ t: 0, v: 1, e: "l" }, { t: 2, v: 0, e: "h" }, { t: 4, v: 1, e: "s" }]; VE.commit("env"); }, id);
  const env = await ve.evaluate(() => VE.audioItems(0, 6).map(i => ({ n: i.env ? i.env.length : 0, vol: i.vol, pierwsze: i.env && i.env.slice(0, 3), ostatnie: i.env && i.env.slice(-3) })));
  c.ok(env.length === 1 && env[0].n >= 4 && env[0].vol === 1, "eksport: obwiednia głośności w elemencie miksu", env);
  const e = await N.eksport(ve, { fmt: "mp4", t0: 0, t1: 6, res: "480" });
  c.ok(e.ok, "eksport MP4 z automatyką głośności", e.msg);
  if (e.file) {
    const raw = cp.execFileSync("ffmpeg", ["-v", "error", "-i", e.file, "-vn", "-ac", "1", "-ar", "8000", "-f", "f32le", "-"], { maxBuffer: 1 << 26 });
    const f = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), rms = (a, b) => { let x = 0, n = 0; for (let i = Math.floor(a * 8000); i < Math.min(f.length, Math.floor(b * 8000)); i++) { x += f[i] * f[i]; n++; } return n ? Math.sqrt(x / n) : 0; };
    const ref = rms(4.6, 5.8), w = [[0.2, 0.4], [0.9, 1.1], [1.6, 1.8], [2.3, 3.7], [4.6, 5.8]].map(([a, b]) => +(rms(a, b) / ref).toFixed(3));
    console.log("  poziom (względem 4,6-5,8 s):", JSON.stringify(w), "ref RMS", ref.toFixed(4));
    c.ok(ref > 0.02 && Math.abs(w[0] - 0.85) < 0.08 && Math.abs(w[1] - 0.5) < 0.08 && Math.abs(w[2] - 0.15) < 0.08 && w[3] < 0.02, "eksport: głośność 0-2 s maleje liniowo (85 % → 50 % → 15 %), 2-4 s cisza, 4-6 s pełna", w);
  }
  // 5. menu parametru na klipie wideo (kolor): wybór „Skala”
  const sid = await ve.evaluate(() => { const p = VE.proj, vt = p.tracks.filter(t => t.k === "v"), cl = VE.mkSolid(vt[vt.length - 1].id, 0, 6, "#3060ff"); cl.name = "kol"; p.clips.push(cl); VE.commit("s"); VE.select([cl.id]); VE.redraw(); return cl.id; });
  await wait(200);
  const ch = await ve.evaluate(id => { const c = VE.clipById(id), r = VE.TL.rows.find(q => q.tr.id === c.tr && !q.sub); const x0 = VE.TL.tx(c.s); return { x: x0 + VE.KLN.labelW.get(id) + 20, y: r.y + 2 + 7, key: VE.KLN.keyOf(c) }; }, sid);
  await P.mouse.click(...at(ch.x, ch.y)); await wait(250);
  const items = await ve.evaluate(() => [...document.querySelectorAll("#ctx button")].map(b => b.textContent.trim())), menuOn = await ve.evaluate(() => !document.querySelector("#ctx").hidden);
  c.ok(ch.key === "alpha" && items.length > 5 && menuOn, "klip wideo: domyślnie Krycie; klik w ◆▾ otwiera listę parametrów", { key: ch.key, items: items.slice(0, 6) });
  await shotTl("menu");
  await ve.locator("#ctx button", { hasText: "Skala" }).click(); await wait();
  c.ok(await ve.evaluate(id => VE.KLN.keyOf(VE.clipById(id)), sid) === "sc", "wybór „Skala” z menu: linia pokazuje Skalę");
  // 6. niezaznaczony klip: przeciągnięcie w środku (tam, gdzie linia) przesuwa klip, a nie linię
  await ve.evaluate(() => { VE.select([]); VE.redraw(); }); await wait();
  p = await yAt(id, 3); const s0 = await ve.evaluate(id => VE.clipById(id).s, id);
  await P.mouse.move(...at(p.x, p.y)); await P.mouse.down(); await P.mouse.move(...at(p.x + 100, p.y), { steps: 8 }); await P.mouse.up(); await wait();
  const s1 = await ve.evaluate(id => ({ s: VE.clipById(id).s, kf: VE.clipById(id).kf.vol.map(q => q.v) }), id);
  c.ok(s1.s - s0 > 0.5 && s1.kf.join() === "1,0,1", "niezaznaczony klip: przeciąganie przesuwa klip (linia bez zmian)", { s0, s1 });
  // 7. zapis i odczyt projektu: klatki głośności zostają
  const rt = await ve.evaluate(id => { const o = VE.sanitize(JSON.parse(JSON.stringify(VE.wrap()))); const c = o.clips.find(q => q.id === id); return c && c.kf.vol ? c.kf.vol.length : -1; }, id);
  c.ok(rt === 3, "zapis / odczyt projektu: klatki głośności zachowane", rt);
  // 8. EN
  await ve.evaluate(() => { JI18N.setLang("en"); VE.select([VE.proj.clips[0].id]); VE.redraw(); }); await wait(300); await shotTl("en");
  await ve.evaluate(() => JI18N.setLang("pl"));

  async function shotTl(n) { const f = path.join(H.OUT, "kln_" + n + ".png"); await ve.locator("#tlwrap").screenshot({ path: f }); shots.push({ file: f, label: n }); }
  const dir = N.raportDir("linia"); await N.arkusz(shots, path.join(dir, "zrzuty.png"), 2, 700); console.log("  raport:", dir);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
