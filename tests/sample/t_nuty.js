// Punkt c: nuta one-shotów (YIN). Pliki z ffmpeg: 808 55 Hz (A), 808 z „glide” 70 -> 49 Hz (G), bas z alikwotami 98 Hz (G), nuta pianina C4 (C),
// kick 50 Hz (G), szum (bez nuty), nazwa „808 C” przy dźwięku A (nazwa wygrywa), nazwa „Sub F#1”; pętla bez nuty. Lista „♪ A”, filtr tonacji
// (Am znajduje 808 w A), ponowne policzenie tylko starych wyników (wersja 1) dla dźwięków, które mogą mieć nutę; nazwy (test w module); PL.
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const FF = process.env.FFMPEG || "ffmpeg";
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-sln-")), DIR = path.join(ROOT, "Nuty");
fs.mkdirSync(DIR, { recursive: true });
const ff = (inp, d, out) => cp.execFileSync(FF, ["-loglevel", "error", "-y", "-f", "lavfi", "-i", inp.startsWith("anoise") ? inp : `aevalsrc='${inp}':s=44100:d=${d}`, "-ac", "1", "-c:a", "pcm_s16le", path.join(DIR, out)], { stdio: "pipe" });
const PLIKI = {
  "808 Long.wav": ["0.8*sin(2*PI*55*t)*exp(-1.2*t)", 2, { key: 9, src: 3 }],
  "808 Glide.wav": ["sin(2*PI*(49*t+0.63*(1-exp(-t/0.03))))*exp(-1.5*t)", 2, { key: 7, src: 3 }],
  "Bass Pluck.wav": ["0.4*(sin(2*PI*98*t)+0.5*sin(2*PI*196*t)+0.33*sin(2*PI*294*t))*exp(-3*t)", 1, { key: 7, src: 3 }],
  "Piano Note.wav": ["0.3*(sin(2*PI*261.63*t)+sin(2*PI*523.26*t)/2+sin(2*PI*784.89*t)/3+sin(2*PI*1046.52*t)/4)*exp(-2*t)", 1.5, { key: 0, src: 3 }],
  "Kick 01.wav": ["0.9*sin(2*PI*50*t)*exp(-12*t)", 0.4, { key: 7, src: 3 }],
  "Snare Noise.wav": ["anoisesrc=d=0.3:c=white:a=0.5", 0.3, { key: -1 }],
  "808 C.wav": ["0.8*sin(2*PI*55*t)*exp(-1.2*t)", 2, { key: 0, src: 5 }],
  "Sub F#1.wav": ["0.8*sin(2*PI*46.25*t)*exp(-1*t)", 2, { key: 6, src: 5 }]
};
for (const [n, [e, d]] of Object.entries(PLIKI)) ff(e, d, n);
ff(`0.7*sin(2*PI*55*mod(t,${(60 / 128).toFixed(6)}))*exp(-25*mod(t,${(60 / 128).toFixed(6)}))`, 7.5, "Drum Loop.wav");

(async () => {
  const c = H.checker("t_nuty");
  const s = await H.launch({ lang: "en" }), sl = s.sl;
  // nazwy: nuta z wielkiej litery jako osobne słowo; nie myli się z tonacją
  const nz = await sl.evaluate(() => [["808 C", -1, 0], ["Bass F#1", -1, 6], ["Sub Bb0", -1, 10], ["Kick A", -1, 9], ["kick a", -1, -1], ["Pad Am", 21, -1], ["Lead C#m 140bpm", 13, -1], ["Vox Chop Bb", 10, -1], ["Hat 01", -1, -1]]
    .map(([n, k, t]) => { const r = SL.ana.parseName(n, ""); return { n, ok: r.key === k && r.note === t, key: r.key, note: r.note }; }).filter(x => !x.ok));
  c.ok(!nz.length, "nuta i tonacja z nazwy (9 przypadków)", nz);

  await sl.evaluate(async p => SL.lib.add(p), [DIR]); await H.idle(s);
  await sl.waitForFunction(() => SL.ana.total === 9 && SL.ana.done === 9 && !SL.ana.busy, null, { timeout: 120000, polling: 200 });
  const w = await sl.evaluate(() => Object.fromEntries(SL.samples.map(x => [x.name + ".wav", { kind: x.kind, key: x.key, src: x.keySrc, unsure: x.unsure, label: SL.ana.keyLabel(x) }])));
  console.log("nuty: " + Object.entries(w).map(([n, v]) => n + " " + (v.label || "-")).join(" | "));
  for (const [n, [, , o]] of Object.entries(PLIKI)) {
    const v = w[n] || {};
    c.ok(v.key === o.key && (o.src == null || v.src === o.src) && (o.key < 0 || v.kind === 1), `${n}: ${o.key < 0 ? "bez nuty" : "nuta " + o.key + (o.src === 5 ? " z nazwy" : "")}`, { wynik: v, oczekiwane: o });
  }
  c.ok(w["Drum Loop.wav"].kind === 2 && w["Drum Loop.wav"].key === -1, "pętla perkusyjna: bez nuty", w["Drum Loop.wav"]);
  c.ok(w["808 Long.wav"].label === "♪ A" && w["808 C.wav"].label === "♪ C", "lista: „♪ A”, „♪ C”", [w["808 Long.wav"].label, w["808 C.wav"].label]);
  const kom = await sl.evaluate(() => { const k = SL.list.view.findIndex(x => x.name === "808 Long"); return document.querySelector(`#win .row[data-i="${k}"]`).children[5].textContent; });
  c.ok(kom === "♪ A", "komórka tonacji w wierszu: „♪ A”", kom);

  // filtr tonacji: Am znajduje one-shoty z nutą A (tonik); C znajduje „808 C” i pianino C
  await sl.evaluate(() => SL.filter.set({ key: 21 }, true));
  let v = await sl.evaluate(() => SL.list.view.map(x => x.name).sort());
  c.ok(v.join() === "808 Long", "filtr Am: one-shot z nutą A", v);
  await sl.evaluate(() => SL.filter.set({ key: 0 }, true));
  v = await sl.evaluate(() => SL.list.view.map(x => x.name).sort());
  c.ok(v.join() === "808 C,Piano Note", "filtr C: „808 C” i pianino C4", v);
  await sl.evaluate(() => SL.filter.clear());
  await H.shot(s.page, "nuty.png");

  // stare wyniki (wersja 1): ponownie liczone tylko dźwięki, które mogą mieć nutę - pętla z tonacją zostaje
  v = await sl.evaluate(() => {
    const mk = (kind, key, dur) => ({ size: 1, mt: 1, meta: { sig: "1:1", ver: 1, kind, key, dur } });
    return [SL.ana.pending(mk(1, -1, 0.5)), SL.ana.pending(mk(2, -1, 8)), SL.ana.pending(mk(0, 21, 3)), SL.ana.pending(mk(0, -1, 10)), SL.ana.pending(mk(1, -1, 0)), SL.ana.pending({ size: 1, mt: 1, meta: { sig: "1:1", ver: 2, kind: 1, key: -1, dur: 0.5 } })];
  });
  c.ok(v.join() === "true,false,false,false,false,false", "wersja 1: liczony ponownie tylko one-shot bez nuty (pętle, tonacje, długie, uszkodzone - nie)", v);
  // poprawka ręczna tonacji na one-shocie = tonacja (bez ♪)
  await sl.evaluate(() => { const s = SL.samples.find(x => x.name === "Kick 01"); SL.tags.key([s], 12); });
  c.ok(await sl.evaluate(() => SL.ana.keyLabel(SL.samples.find(x => x.name === "Kick 01"))) === "Cm", "ręczna tonacja na one-shocie: „Cm” bez ♪");
  // PL: podpowiedź kolumny
  await s.page.evaluate(() => JI18N.hub("pl")); await s.page.waitForTimeout(400);
  c.ok(/„♪” = nuta one-shota/.test(await sl.evaluate(() => document.querySelector('#hdr [data-sort="key"]').title)), "PL: podpowiedź kolumny tonacji (♪)");
  const errs = s.errors.slice(); await s.close();
  try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { }
  c.done(errs);
})().catch(e => { console.error(e); try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { } process.exit(2); });
