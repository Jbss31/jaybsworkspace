// Losowe testy Visualizer+ z SEEDEM (ten sam seed = ten sam projekt). Uruchamianie:
//   SEED=12345 bash tests/ve/run.sh losowe      jeden przebieg z podanym seedem (powtórzenie błędu)
//   LOSOWE_N=5 bash tests/ve/run.sh losowe      5 przebiegów z losowymi seedami
//   KROTKO=1 ...                                krótsze odtwarzanie i eksport (szybki zestaw)
// Losowane: bit (tempo i beaty z analizy VE; kontrolnie tempo silnikiem Beat Renamera i z nazwy pliku), liczba klipów 2-6, ścieżek 1-3,
// rozmieszczenie (po kolei / nakładanie), tryb (26) albo preset wbudowany, parametry, krycie, mieszanie, źródło (miks / plik);
// początki, końce i przejścia na beatach, długość przejścia 1/2/4 beaty, rodzaj przejścia losowy.
// Przy błędzie: tests/dane-lokalne/raporty/<data>-losowe-<seed>/ (seed, opis, projekt .jaybsv, zrzuty, log diagnostyczny).
const H = require("./harness"), N = require("./narzedzia"), fs = require("fs"), path = require("path");
const KROTKO = process.env.KROTKO === "1";
const VIS = fs.readFileSync(path.join(H.ROOT, "modules/visualizer/index.html"), "utf8");
const MODES = [...(/<select id="mode"[^>]*>([\s\S]*?)<\/select>/.exec(VIS) || [, ""])[1].matchAll(/value="([a-z0-9]+)"/g)].map(m => m[1]);
const BUILT = (() => { const i = VIS.indexOf("const BUILT={"), j = VIS.indexOf("};", i); try { return new Function("return " + VIS.slice(i + 12, j + 1))() || {}; } catch { return {}; } })(); // presety wbudowane Visualizera
const FXSRC = fs.readFileSync(path.join(H.ROOT, "modules/videoeditor/ve-fx.js"), "utf8");
const TRANS = [...(/const TRN=\[([\s\S]*?)const TRN_ALL/.exec(FXSRC) || [, ""])[1].matchAll(/\["([a-z]+)","[^"]+"\]/g)].map(m => m[1]);
const PARAMS = { sens: [.5, 2], speed: [.5, 2], count: [16, 120, 1], trail: [0, .6], glow: [0, 30, 1], thick: [1, 6, 1], contrast: [80, 150, 1], sat: [60, 180, 1] };
const BLENDS = ["source-over", "source-over", "source-over", "screen", "lighter"];
const tempoMemo = new Map();

function projektZSeeda(seed, an, beatDur) {
  const R = N.rng(seed), P = an.gridP > .2 ? an.gridP : .5, T0 = an.gridP > .2 ? an.gridT0 : 0;
  const B = k => +(T0 + k * P).toFixed(4);
  const nTr = R.int(1, 3), nCl = R.int(2, 6), uklad = nTr === 1 ? "kolejno" : R.pick(["kolejno", "nakladanie"]);
  const maxBeats = Math.max(8, Math.floor(Math.min(beatDur - T0 - 1, KROTKO ? 18 : 30) / P));
  const clips = [], trans = [], opis = [];
  // przydział klipów do ścieżek
  const naTor = Array.from({ length: nTr }, () => []);
  for (let i = 0; i < nCl; i++) naTor[uklad === "kolejno" ? Math.floor(i * nTr / nCl) : R.int(0, nTr - 1)].push(i); // po kolei: kolejne klipy blokami na tej samej ścieżce (styki z przejściami)
  let k = 0;
  for (let t = 0; t < nTr; t++) {
    let b = uklad === "kolejno" ? 0 : R.int(0, 6);
    for (const i of naTor[t]) {
      let len = R.pick([4, 8, 8, 16]); if (b + len > maxBeats) len = Math.max(2, maxBeats - b); if (len < 2 || b >= maxBeats) break;
      const set = {}; let preset = null;
      if (R.chance(.5) && Object.keys(BUILT).length) { preset = R.pick(Object.keys(BUILT)); Object.assign(set, BUILT[preset]); }
      else set.mode = R.pick(MODES);
      const tw = R.int(0, 3); for (const p of R.shuffle(Object.keys(PARAMS)).slice(0, tw)) { const [a, z, st] = PARAMS[p]; set[p] = st ? R.int(a, z) : +R.real(a, z).toFixed(2); }
      const op = R.chance(.6) ? 1 : +R.real(.4, 1).toFixed(2), blend = R.pick(BLENDS), mix = R.chance(.6);
      const c = { i: k++, tr: t, s: B(b), d: +(len * P).toFixed(4), set, op, blend, mix, beats: [b, len], preset };
      clips.push(c);
      opis.push(`klip ${c.i}: ścieżka ${t + 1}, beaty ${b}-${b + len} (${c.s.toFixed(2)}-${(c.s + c.d).toFixed(2)} s), ${preset ? "preset „" + preset + "”" : "tryb " + set.mode}${tw ? ", parametry " + JSON.stringify(Object.fromEntries(Object.entries(set).filter(([x]) => PARAMS[x]))) : ""}, krycie ${Math.round(op * 100)}%, ${blend}, źródło ${mix ? "miks" : "plik"}`);
      // następny klip na tej ścieżce: styk (z przejściem) albo przerwa
      if (uklad === "kolejno") { const prev = clips.length > 1 ? clips[clips.length - 2] : null; if (prev && prev.tr === t && R.chance(.75)) { const d = R.pick([1, 2, 4]) * P, typ = R.pick(TRANS); trans.push({ a: prev.i, b: c.i, type: typ, d: +d.toFixed(4) }); opis.push(`  przejście ${prev.i}→${c.i}: ${typ}, ${Math.round(d / P)} beat(y)`); } }
      b += len + (uklad === "kolejno" ? 0 : R.int(0, 4));
    }
  }
  const end = Math.max(...clips.map(c => c.s + c.d));
  const opisUkladu = `seed ${seed}: ${clips.length} klipów Visualizer+, ${nTr} ścieżk${nTr === 1 ? "a" : "i"}, układ ${uklad === "kolejno" ? "po kolei na ścieżce" : "nakładanie"}, tempo ${(60 / P).toFixed(1)} BPM (beat ${P.toFixed(3)} s, pierwszy ${T0.toFixed(2)} s), czas ${end.toFixed(1)} s`;
  return { seed, clips, trans, nTr, uklad, end: +end.toFixed(3), opis: [opisUkladu, ...opis], P, T0, R };
}

async function przebieg(seed) {
  const c = H.checker("t_losowe seed " + seed); const s = await H.launch(); const ve = s.ve, P = s.page;
  const R0 = N.rng(seed ^ 0x5bd1e995);
  const L = N.lokalne(); const beatInfo = L.beaty.length ? R0.pick(L.beaty) : { path: path.join(H.MEDIA, "beat.wav"), bpm: 120 };
  const fails = [];
  const ok = (cond, msg, extra) => { c.ok(cond, msg, extra); if (!cond) fails.push(msg + (extra !== undefined ? " -> " + JSON.stringify(extra).slice(0, 400) : "")); };
  let spec = null, wynik = { seed, bit: path.basename(beatInfo.path) };
  try {
    const as = await H.importMedia(ve, [beatInfo.path]);
    ok(as[0].state === "ready", "bit wczytany: " + as[0].name, as[0]);
    // analiza tempa kończy się chwilę po wczytaniu pliku (osobno) - czekamy na wynik
    await ve.waitForFunction(() => { const a = [...VE.assets.values()][0]; return a && (a.an || a.anErr); }, null, { timeout: 120000, polling: 250 }).catch(() => { });
    const an = await ve.evaluate(() => { const a = [...VE.assets.values()][0]; return { id: a.id, dur: a.dur, bpm: a.an && a.an.bpm || 0, gridT0: a.an && a.an.gridT0 || 0, gridP: a.an && a.an.gridP || 0, hits: a.an && a.an.hits ? a.an.hits.length : 0 }; });
    // tempo: analiza VE vs nazwa pliku vs Beat Renamer
    if (!tempoMemo.has(beatInfo.path)) tempoMemo.set(beatInfo.path, await N.bpmRenamer(beatInfo.path).catch(() => null));
    const ren = tempoMemo.get(beatInfo.path), nazwa = beatInfo.bpm;
    wynik.tempo = { ve: +an.bpm.toFixed(1), renamer: ren, nazwa, beatowVE: an.hits };
    console.log(`  bit: ${wynik.bit} · tempo VE ${an.bpm.toFixed(1)} · Beat Renamer ${ren} · z nazwy ${nazwa ?? "—"}`);
    if (nazwa) ok(N.zgodneTempo(ren, nazwa, 1.5), "Beat Renamer: tempo zgodne z nazwą pliku", wynik.tempo);
    // analiza VE myli się dla części bitów (znany błąd, osobny test t_bpm) - wtedy siatka z tempa Beat Renamera / nazwy, faza z VE
    const wzor = nazwa || ren, veOk = N.zgodneTempo(an.bpm, wzor, 2);
    if (!veOk) { console.log(`  ℹ analiza VE: ${an.bpm.toFixed(1)} BPM zamiast ${wzor} (znany błąd, test t_bpm) - beaty wg ${nazwa ? "nazwy pliku" : "Beat Renamera"}`); an.gridP = 60 / wzor; }
    wynik.tempo.siatka = veOk ? "VE" : (nazwa ? "nazwa" : "Beat Renamer");
    spec = projektZSeeda(seed, an, an.dur);
    console.log("  " + spec.opis.join("\n  "));
    // budowa projektu: bit na ścieżce audio + klipy Visualizer+ wg opisu
    const built = await ve.evaluate(async ([sp, aid]) => {
      const p = VE.proj; await VE.opAddAsset(aid, 0, null, true);
      const au = p.clips.find(c => c.k === "audio"); VE.trimEnd(au, Math.min(au.s + au.d, sp.end + 2));
      while (p.tracks.filter(t => t.k === "v").length < sp.nTr) VE.newTrack("v");
      const vts = p.tracks.filter(t => t.k === "v").reverse(); // od dołu: Video 1, 2, 3
      const ids = [];
      for (const k of sp.clips) {
        const c = VE.mkViz2(vts[k.tr].id, k.s, k.d, aid); if (k.mix) c.vsrc = "mix";
        c.vz = VE.cleanVz({ op: k.op, blend: k.blend, set: k.set }); p.clips.push(c); ids.push(c.id);
      }
      for (const t of sp.trans) p.trans.push({ id: VE.uid(), a: ids[t.a], b: ids[t.b], type: t.type, d: t.d });
      VE.fixTrans(); VE.commit("losowe"); VE.zoomFit(); VE.rerender();
      return { ids, trans: p.trans.map(t => ({ a: ids.indexOf(t.a), b: ids.indexOf(t.b), d: t.d, type: t.type })), clips: p.clips.length };
    }, [{ ...spec, R: undefined }, an.id]);
    wynik.przejscia = built.trans;
    ok(built.ids.length === spec.clips.length, "projekt zbudowany: " + built.ids.length + " klipów Visualizer+, " + built.trans.length + " przejść", built);
    // zapis / odczyt bez strat (sanitize)
    const rt = await ve.evaluate(() => { const w = JSON.parse(JSON.stringify(VE.wrap())), p2 = VE.sanitize(w); const sig = p => JSON.stringify(p.clips.filter(c => c.k === "viz2").map(c => [c.s, c.d, c.vsrc || "", c.vz.op, c.vz.blend, JSON.stringify(c.vz.set)])); return { same: sig(p2) === sig(VE.proj), trans: [p2.trans.length, VE.proj.trans.length] }; });
    ok(rt.same && rt.trans[0] === rt.trans[1], "zapis/odczyt (sanitize): klipy Visualizer+ i przejścia bez zmian", rt);
    // zakrywanie: pod nieprzezroczystym Visualizer+ (100%, Normalny) nic nie jest liczone
    const cov = await ve.evaluate(end => { const bad = []; for (let i = 0; i <= 40; i++) { const tm = end * i / 40, pl = VE.R.plan(tm); for (let j = 1; j < pl.length; j++) { const it = pl[j]; if (it.kind === "clip" && it.c.k === "viz2" && it.c.vz.op >= .999 && it.c.vz.blend === "source-over") bad.push(+tm.toFixed(2)); } } return bad; }, spec.end);
    ok(!cov.length, "plan klatki: warstwy pod nieprzezroczystym Visualizer+ pominięte", cov.slice(0, 5));
    // odtwarzanie z pomiarem
    const dur = Math.min(spec.end, KROTKO ? 8 : 15);
    const m = await N.graj(ve, 0, dur); const o = N.ocenPlynnosc(m, { skip: 2 });
    wynik.plynnosc = o; wynik.silniki = m.engines.map(e => ({ n: e.name, tryb: e.mode, starty: e.starts, restarty: e.restarts, bledy: e.errs, ostatniBlad: e.lastErr }));
    console.log("  płynność:", JSON.stringify(o), "· silniki:", JSON.stringify(m.engines.map(e => [e.mode, e.starts, e.errs])));
    ok(o.errs === 0, "silniki Visualizer+ bez błędów", m.engines.filter(e => e.errs).map(e => [e.mode, e.lastErr]));
    ok(m.engines.every(e => e.restarts <= 2), "silniki bez pętli restartów (≤ 2 restarty na klip)", m.engines.map(e => [e.mode, e.restarts]));
    ok(o.fpsAvg >= 12, "podgląd ≥ 12 kl./s przy odtwarzaniu (wolne środowisko)", o);
    // zawieszenie: widoczny klip bez żadnej klatki przez > 6 s odtwarzania
    const stoi = {}; for (const smp of m.samples) for (const e of smp.eng) { if (e.lag == null) stoi[e.c] = (stoi[e.c] || 0) + .2; }
    ok(Object.values(stoi).every(x => x < 6), "każdy widoczny Visualizer+ pokazuje klatki (bez zawieszenia > 6 s)", stoi);
    ok(o.maxLag == null || o.maxLag < 7, "opóźnienie obrazu Visualizer+ < 7 s (wolne środowisko; na zwykłym komputerze dużo mniej)", o.maxLag);
    // przewijanie na pauzie: 3 losowe beaty
    const R = spec.R, seeks = [];
    for (let i = 0; i < 3; i++) {
      const t = +(spec.T0 + R.int(0, Math.floor((spec.end - spec.T0) / spec.P) - 1) * spec.P + .01).toFixed(3);
      await N.ustaw(ve, t, 12000);
      const st = await ve.evaluate(t => { const out = []; for (const it of VE.R.plan(t)) for (const c of (it.kind === "clip" ? [it.c] : [it.a, it.b])) if (c.k === "viz2") { const S = VE.VZ.sess.get("pv:" + c.id); out.push({ ok: !!(S && S.last), err: S && S.err || "" }); } return out; }, t);
      seeks.push({ t, st });
    }
    ok(seeks.every(x => x.st.every(y => y.ok && !y.err)), "przewinięcie na 3 beaty: każdy widoczny Visualizer+ ma klatkę (bez błędu)", seeks);
    // eksport fragmentu przez przejście (albo losowy beat)
    const tr = built.trans.length ? R.pick(built.trans) : null;
    // okno eksportu zawsze tam, gdzie widać Visualizer+ (przejście albo wnętrze losowego klipu) - pusty czarny kadr z natury stoi
    let len = KROTKO ? 1 : 2, t0, t1;
    if (tr) { const cb = await ve.evaluate(([i]) => VE.proj.clips.filter(c => c.k === "viz2")[i].s, [tr.b]); t0 = Math.max(0, cb - len / 2); }
    else { const k = R.pick(spec.clips), nb = Math.max(0, Math.floor((k.d - len) / spec.P)); len = Math.min(len, k.d); t0 = k.s + R.int(0, nb) * spec.P; if (t0 + len > k.s + k.d) t0 = k.s + k.d - len; }
    t0 = +t0.toFixed(3); t1 = +(t0 + len).toFixed(3);
    const ex = await N.eksport(ve, { fmt: "mp4", t0, t1, res: "480", timeout: 900000 });
    const fps = await ve.evaluate(() => VE.proj.fps);
    console.log(`  eksport ${t0}-${t1} s${tr ? " (przejście " + tr.type + ")" : ""}: ${ex.sek} s · ${ex.msg.slice(0, 80)}`);
    ok(ex.ok, "eksport MP4 " + len + " s zakończony", ex.msg);
    if (ex.file) {
      const a = N.analizaPliku(ex.file); wynik.eksport = { frames: a.frames, frozenRun: a.frozenRun, sek: ex.sek };
      ok(Math.abs(a.frames - Math.round(len * fps)) <= 1, "eksport: liczba klatek = " + len + " s × " + fps, a.frames);
      // koła nut („808 Wheel” = bass808, „Note Wheel” = notes) z natury stoją, gdy nie rozpoznają nuty (Visualizer) - wtedy tylko informacja
      const tryby = await ve.evaluate(([a, b]) => VE.proj.clips.filter(c => c.k === "viz2" && c.s < b && c.s + c.d > a).map(c => c.vz.set.mode || "spectrum"), [t0, t1]);
      if (a.frozenRun > 6 && tryby.some(m => m === "bass808" || m === "notes")) console.log(`  ℹ eksport: ${a.frozenRun} klatek bez zmiany - w oknie jest koło nut (${tryby.join(", ")}), które stoi bez rozpoznanej nuty (cecha trybu)`);
      else {
        // obraz stoi, bo w dźwięku jest cisza (np. sztuczny bit: same uderzenia, cisza pomiędzy; tryb reaguje tylko na dźwięk) - cecha trybu, nie błąd eksportu
        const fpsE = fps, dB = a.frozenRun > 6 ? N.glosnoscMax(ex.file, a.frozenAt / fpsE, (a.frozenAt + a.frozenRun) / fpsE) : null;
        if (a.frozenRun > 6 && dB !== null && dB <= -60) console.log(`  ℹ eksport: ${a.frozenRun} klatek bez zmiany od klatki ${a.frozenAt} - w tym miejscu w dźwięku jest cisza (${dB} dB), obraz trybu stoi (cecha trybu)`);
        else ok(a.frozenRun <= 6, "eksport: obraz się zmienia (≤ 6 klatek bez zmiany pod rząd)", { klatek: a.frozenRun, od: a.frozenAt, dzwiekMaxDb: dB });
      }
      fs.copyFileSync(ex.file, path.join(H.OUT, `losowe_${seed}.mp4`));
    }
  } catch (e) { ok(false, "wyjątek: " + (e && e.message || e)); }
  if (s.errors.length) fails.push("błędy konsoli: " + s.errors.slice(0, 5).join(" | "));
  wynik.ok = !fails.length; wynik.bledy = fails; wynik.opis = spec ? spec.opis : [];
  if (fails.length) {
    const dir = N.raportDir("losowe-" + seed);
    try { await P.screenshot({ path: path.join(dir, "ekran.png") }); await N.zrzutPodgladu(ve, path.join(dir, "podglad.png")); } catch { }
    try { N.zapisz(path.join(dir, "projekt.jaybsv"), await ve.evaluate(() => JSON.stringify(VE.wrap()))); } catch { }
    try { N.zapisz(path.join(dir, "diagnostyka.json"), await ve.evaluate(() => VE.diag.log())); } catch { }
    N.zapisz(path.join(dir, "OPIS.txt"), [`SEED=${seed}  (powtórzenie: SEED=${seed} bash tests/ve/run.sh losowe)`, `bit: ${wynik.bit}`, "", ...(wynik.opis || []), "", "BŁĘDY:", ...fails, "", "błędy konsoli:", ...s.errors.slice(0, 20)].join("\n"));
    N.zapisz(path.join(dir, "wynik.json"), wynik);
    console.log("  ✗ raport błędu:", dir);
  }
  c.done(s.errors); await s.close();
  return wynik;
}

(async () => {
  const seeds = process.env.SEED ? String(process.env.SEED).split(",").map(x => +x) : Array.from({ length: +process.env.LOSOWE_N || 1 }, () => 1 + Math.floor(Math.random() * 999999));
  console.log("t_losowe: seedy", seeds.join(", "), KROTKO ? "(krótko)" : "", "· tryby:", MODES.length, "· presety:", Object.keys(BUILT).length, "· przejścia:", TRANS.length);
  const all = []; let bad = 0;
  for (const sd of seeds) { console.log(`--- SEED=${sd}`); const w = await przebieg(sd); all.push(w); if (!w.ok) bad++; }
  const dir = N.raportDir("losowe");
  N.zapisz(path.join(dir, "seedy.json"), all);
  console.log(`t_losowe: ${seeds.length - bad}/${seeds.length} seedów OK · ` + all.map(w => `${w.seed}:${w.ok ? "OK" : "BŁĄD"}`).join(" ") + " · raport: " + dir);
  process.exitCode = bad ? 1 : 0;
})().catch(e => { console.error(e); process.exit(2); });
