// Etap 23: Visualizer+ przy przechodzeniu między klipami, przewijaniu, odtwarzaniu od środka i przy błędzie dekodowania dźwięku.
// Projekt: k1 (6 s) | mid (duży plik, przycięty do 8 s) | k3 (6 s), nad każdym klip Visualizer+ (jak dodaje przycisk).
// Uwaga: środowisko testowe jest wolne (2 rdzenie, bez GPU), a silnik Visualizera dzieli wątek z Video Editorem - progi płynności
// sprawdzają tylko brak trwałego zawieszenia (< 8 s); dokładne liczby (zatrzymania, opóźnienie obrazu) są wypisywane.
// Twarde (deterministyczne) sprawdzenia: przygotowanie przed granicą, jedno dekodowanie, powrót na początek, błąd dekodowania, wolny silnik.
const H = require("./harness");
(async () => {
  const c = H.checker("t_vz_przejscia"); const s = await H.launch(); const ve = s.ve, P = s.page;
  // symulacja uszkodzonego dźwięku w k3: dekodowanie pliku o rozmiarze k3 kończy się błędem
  const k3size = require("fs").statSync(H.MEDIA + "/k3.webm").size;
  await ve.evaluate(sz => { const o = BaseAudioContext.prototype.decodeAudioData; window.__badSize = sz; window.__decBad = 0;
    BaseAudioContext.prototype.decodeAudioData = function (raw, ...r) { if (raw && raw.byteLength === window.__badSize && window.__failK3) { window.__decBad++; return Promise.reject(new DOMException("Unable to decode audio data", "EncodingError")); } return o.call(this, raw, ...r); }; }, k3size);
  await H.importMedia(ve, ["k1.webm", "mid.webm", "k3.webm"]);
  const ids = await ve.evaluate(async () => {
    const as = [...VE.assets.values()]; let t = 0;
    for (const a of as) { const cl = await VE.opAddAsset(a.id, t, null, true); if (a.name === "mid.webm") { for (const x of VE.proj.clips.filter(x => x.a === a.id)) x.d = 8; } t += a.name === "mid.webm" ? 8 : a.dur; }
    VE.commit("x");
    // klipy Visualizer+ ze źródłem "plik" nad każdym klipem wideo (sposób sprzed etapu 24, nadal dostępny w panelu)
    for (const v of VE.proj.clips.filter(c => c.k === "video").sort((a, b) => a.s - b.s)) { const tr = VE.pickTrack("v", v.s, v.d, null); const z = VE.mkViz2(tr.id, v.s, v.d, v.a); z.in = v.in; VE.proj.clips.push(z); }
    VE.commit("add");
    VE.VZ.pauseAll(); return VE.proj.clips.filter(c => c.k === "viz2").sort((a, b) => a.s - b.s).map(c => ({ id: c.id, s: c.s, d: c.d }));
  });
  c.ok(ids.length === 3 && Math.abs(ids[1].s - 6.008) < .01 && Math.abs(ids[2].s - 14.008) < .01, "3 klipy Visualizer+ jeden po drugim", ids);
  // odtwarzanie z pomiarem: dla każdej próbki - jak stara jest klatka, którą pokazuje podgląd
  const play = (from, dur) => ve.evaluate(async ([from, dur]) => {
    VE.seek(from); await new Promise(r => setTimeout(r, 400)); VE.play(); const out = []; const t0 = performance.now();
    const firstAt = {}; const sessAt = {};
    while (performance.now() - t0 < dur * 1000) {
      await new Promise(r => setTimeout(r, 100)); const tm = VE.tm;
      for (const z of VE.proj.clips.filter(c => c.k === "viz2")) { if (!sessAt[z.id] && VE.VZ.sess.has("pv:" + z.id)) sessAt[z.id] = tm; const S = VE.VZ.sess.get("pv:" + z.id); if (!firstAt[z.id] && S && S.run && S.run.count > 0 && Math.abs(S.run.start - z.in) < 1e-3) firstAt[z.id] = tm; }
      const c = VE.proj.clips.find(c => c.k === "viz2" && c.s <= tm && tm < c.s + c.d); if (!c) continue;
      const S = VE.VZ.sess.get("pv:" + c.id), r = S && S.run, Ta = c.in + (tm - c.s);
      let age = null, err = r && r.err || (S && S.err) || "";
      let fk = "";
      if (r && !r.err) { const n = Math.floor((Ta - r.start) * r.fps + 1e-6); let b = -1; for (const k of r.frames.keys()) if (k <= n && k > b) b = k; if (b < 0) for (const k of r.frames.keys()) if (b < 0 || k < b) b = k; if (b >= 0) { age = Ta - (r.start + b / r.fps); fk = r.id + "#" + b; } }
      out.push({ tm, id: c.id, age, err, w: r ? r.w : 0, fk });
    }
    VE.pause(); return { out, firstAt, sessAt, level: VE.VZ.pvLevel };
  }, [from, dur]);
  // najdłuższy ciąg próbek bez świeżej klatki (starszej niż 0,6 s albo brak) - miara "zawieszenia"
  // zawieszenie = jak długo podgląd pokazuje tę samą klatkę (albo żadnej), mimo że kursor idzie dalej
  const stall = (o, a, b) => { let mx = 0, st = null, key = null; for (const q of o.filter(q => q.tm >= a && q.tm < b && !q.err)) { if (!q.fk || q.fk === key) { if (st === null) st = q.tm; mx = Math.max(mx, q.tm - st); } else { st = q.tm; key = q.fk; } } return +mx.toFixed(2); };
  const lagInfo = (o, a, b) => { const x = o.filter(q => q.tm >= a && q.tm < b && q.age !== null).map(q => q.age); return x.length ? { śr: +(x.reduce((p, v) => p + v, 0) / x.length).toFixed(2), max: +Math.max(...x).toFixed(2) } : null; };
  const stats = (o, a, b) => { const x = o.filter(q => q.tm >= a && q.tm < b && !q.err); const st = x.filter(q => q.age === null || q.age > .6).length; return { n: x.length, stale: st, pct: x.length ? Math.round(st / x.length * 100) : 0 }; };
  // 1. całość od początku (bez błędu)
  let R1 = await play(0, 20.5);
  const z = ids;
  c.ok(R1.sessAt[z[1].id] !== undefined && R1.sessAt[z[1].id] < z[1].s, "klip 2 przygotowany przed swoim początkiem", { sesja: R1.sessAt[z[1].id], start: z[1].s });
  c.ok(R1.firstAt[z[1].id] !== undefined && R1.firstAt[z[1].id] <= z[1].s + .15, "klip 2 (duży plik): pierwsza klatka gotowa na granicy", { klatka: R1.firstAt[z[1].id], granica: z[1].s });
  c.ok(R1.firstAt[z[2].id] !== undefined && R1.firstAt[z[2].id] <= z[2].s + .15, "klip 3: pierwsza klatka gotowa na granicy", { klatka: R1.firstAt[z[2].id], granica: z[2].s });
  const gr1 = stats(R1.out, z[1].s, z[1].s + 1), gr2 = stats(R1.out, z[2].s, z[2].s + 1), all = stats(R1.out, 0, 20);
  console.log("  pomiar: 1 s po granicy 1→2:", JSON.stringify(gr1), " 1 s po granicy 2→3:", JSON.stringify(gr2), " całość:", JSON.stringify(all), " podgląd:", R1.level);
  const cold = (R1.out.find(q => q.fk) || {}).tm; // pierwsze uruchomienie silnika (ramka + dźwięk + rozbieg)
  console.log("  zimny start (pierwsza klatka po starcie od 0):", cold && cold.toFixed(2), "s");
  c.ok(cold !== undefined && cold < 4, "zimny start silnika < 4 s", cold);
  const st1 = stall(R1.out, cold || 0, 20); console.log("  najdłuższe zatrzymanie obrazu:", st1, "s; opóźnienie obrazu względem dźwięku [s] klip1/klip2/klip3:", JSON.stringify([lagInfo(R1.out, 0, 6), lagInfo(R1.out, 6, 14), lagInfo(R1.out, 14, 20)]));
  if (process.env.DBG) console.log(R1.out.map(q => q.tm.toFixed(1) + ":" + (q.age === null ? "-" : q.age.toFixed(1)) + "/" + q.w + (q.err ? "E" : "")).join(" "));
  c.ok(st1 < 8, "odtwarzanie przez 3 klipy (po zimnym starcie): brak trwałego zawieszenia (ta sama klatka < 8 s; płynność - patrz liczby)", st1);
  const dec1 = await ve.evaluate(() => VE.VZ.pcmStats.decodes);
  c.ok(dec1 === 3, "każdy plik zdekodowany dokładnie raz", dec1);
  // 2. powrót na początek po dłuższej chwili: bez ponownego dekodowania
  await P.waitForTimeout(9000);
  const R2 = await play(0, 4);
  const dec2 = await ve.evaluate(() => VE.VZ.pcmStats.decodes); const s2 = stats(R2.out, 1, 4);
  if (process.env.DBG) console.log("R2", R2.out.map(q => q.tm.toFixed(1) + ":" + q.fk.split(":")[0] + q.fk.replace(/^[^#]*/, "") + ":" + (q.age === null ? "-" : q.age.toFixed(1))).join(" "));
  c.ok(dec2 === 3, "powrót na początek po 9 s: bez ponownego dekodowania", dec2);
  const fut = R2.out.filter(q => q.age !== null && q.age < -.15).length;
  c.ok(fut === 0, "powrót na sam początek: podgląd nie pokazuje klatki z dalszej części (stary błąd: klatka z 3,85 s przez ~4 s)", { próbekZPrzyszłości: fut });
  c.ok(stall(R2.out, 0, 4) < 8 && s2.n > 0, "powrót na sam początek: podgląd działa", { s2, przerwa: stall(R2.out, 0, 4) });
  // 3. start od środka klipu 2
  const R3 = await play(10, 4); const s3 = stats(R3.out, 11.5, 14);
  console.log("  od środka (10 s):", JSON.stringify(s3));
  console.log("  od środka: najdłużej ta sama klatka", stall(R3.out, 10, 14), "s");
  c.ok(s3.n > 0 && stall(R3.out, 10, 14) < 8, "odtwarzanie od środka: brak trwałego zawieszenia (< 8 s)", { s3, przerwa: stall(R3.out, 10, 14) });
  // 4. błąd dekodowania w k3: komunikat zamiast zawieszenia, reszta działa
  await ve.evaluate(() => { window.__failK3 = true; });
  // nowy obiekt File dla k3 (jak ponowne wskazanie) wymusza dekodowanie od nowa
  const pr = await ve.evaluate(async () => { const a = [...VE.assets.values()].find(a => a.name === "k3.webm"); a.file = new File([a.file], a.file.name, { type: a.file.type });
    VE.VZ.pauseAll(); // silniki zamknięte po podmianie pliku (jak po ponownym wskazaniu)
    let m = ""; try { await VE.VZ.pcmOf(a); m = "ok"; } catch (e) { m = e.message; } return { m, d: VE.VZ.pcmStats.decodes, bad: window.__decBad, size: a.file.size, want: window.__badSize }; });
  if (process.env.DBG) console.log("pcm k3 po podmianie:", JSON.stringify(pr));
  const R4 = await play(12.5, 5);
  if (process.env.DBG) console.log("R4", R4.out.map(q => q.tm.toFixed(1) + ":" + q.id.slice(-3) + ":" + (q.age === null ? "-" : q.age.toFixed(1)) + (q.err ? "E" : "")).join(" "), await ve.evaluate(() => ({ bad: window.__decBad, d: VE.VZ.pcmStats.decodes })));
  const e3 = R4.out.filter(q => q.id === z[2].id); const withErr = e3.filter(q => /Nie udało się odczytać dźwięku z pliku „k3\.webm”/.test(q.err));
  c.ok(e3.length > 0 && withErr.length >= e3.length - 3, "uszkodzony dźwięk: klip pokazuje komunikat (bez zawieszenia)", { próbek: e3.length, zKomunikatem: withErr.length, przykład: e3[e3.length - 1] && e3[e3.length - 1].err });
  const s4 = stall(R4.out, 12.5, 14); c.ok(s4 < 8, "przed klipem z błędem podgląd działa normalnie", s4);
  await ve.evaluate(() => { VE.seek(15); VE.rerender(); }); await P.waitForTimeout(300);
  await P.screenshot({ path: H.OUT + "/vz_blad.png" });
  const ret = await play(1, 3); c.ok(stall(ret.out, 1, 4) < 8 && stats(ret.out, 1, 4).n > 0, "po błędzie w klipie 3 klip 1 działa dalej", stall(ret.out, 1, 4));
  // 5. symulacja wolnego komputera (deterministycznie): silnik "nie nadąża" -> mniejszy podgląd + start z wyprzedzeniem, po pauzie pełny
  const slow = await ve.evaluate(async id => {
    VE.seek(2); VE.play(); await new Promise(r => setTimeout(r, 600)); VE.pause();
    const c = VE.proj.clips.find(x => x.id === id), S = VE.VZ.sess.get("pv:" + id), r = S.run;
    const lv0 = VE.VZ.pvLevel; r.t0 -= 5000; r.tFirst = performance.now() - 5000; r.done = false; r.count = 0; const tm = VE.tm, Ta = c.in + (tm - c.s); r.start = Ta - 1.5; // 1,5 s opóźnienia
    VE.VZ.sync(tm, true); const r2 = S.run;
    const res = { lv0, lv1: VE.VZ.pvLevel, nowyRun: r2 !== r, w: r2.w, start: r2.start, Ta };
    // duże opóźnienie (3 s) w trakcie odtwarzania: przeskok do przodu z zapasem 1,5 s na rozbieg, już w mniejszym podglądzie
    const r3 = S.run; r3.start = Ta - 3.2; r3.count = 0; VE.VZ.sync(tm, true); const r4 = S.run;
    res.skok = { nowyRun: r4 !== r3, start: r4.start, w: r4.w };
    // chwilę po przeskoku kursor jest jeszcze PRZED początkiem nowego przebiegu - to nie może cofnąć przeskoku (błąd znaleziony 2026-11-06)
    VE.VZ.sync(tm + .3, true); VE.VZ.sync(tm + 1.0, true); res.poSkoku = { tenSam: S.run === r4, start: S.run.start };
    VE.VZ.sync(tm, false); res.lvPauza = VE.VZ.pvLevel; return res;
  }, z[0].id);
  c.ok(slow.lv1 === slow.lv0 + 1 && !slow.nowyRun, "wolny silnik: podgląd przechodzi na 360 px bez restartu w trakcie odtwarzania", slow);
  c.ok(slow.skok.nowyRun && slow.skok.w === 360 && Math.abs(slow.skok.start - (slow.Ta + 1.5)) < 1e-6, "duże opóźnienie: przeskok do przodu (+1,5 s) w podglądzie 360 px", slow.skok);
  c.ok(slow.poSkoku.tenSam, "po przeskoku kursor przed początkiem przebiegu nie cofa przeskoku (brak drugiego rozbiegu)", slow.poSkoku);
  c.ok(slow.lvPauza === 0, "po pauzie podgląd wraca do pełnej rozdzielczości", slow.lvPauza);
  c.done(s.errors.filter(e => !/Unable to decode/.test(e))); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
