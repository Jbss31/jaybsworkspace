// Etap e: analiza w tle - długość, BPM, tonacja, typ (pętla / one-shot).
// 1) kopia silnika (modules/sample/sl-dsp.js) daje DOKŁADNIE te same wyniki co Beat Renamer (modules/renamer/index.html) - porównanie w Node;
// 2) odczyt BPM i tonacji z nazwy pliku (zestaw nazw); 3) pliki z ffmpeg o znanym tempie i tonacji: pętle perkusyjne 128 / 90 / 140 / 174 BPM
// (pełne takty), pętle akordowe Am–Dm–E–Am (G# tylko w a-moll) i C–F–G–C, nazwa z BPM i tonacją, kick, długie 808, cisza, uszkodzony plik;
// 4) zapis wyników i brak ponownej analizy po ponownym uruchomieniu; 5) zmieniony plik = analiza od nowa; 6) pauza; 7) sortowanie; 8) PL.
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const FF = process.env.FFMPEG || "ffmpeg";
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-sla-")), DIR = path.join(ROOT, "Analiza");
fs.mkdirSync(DIR, { recursive: true });
const ff = (expr, d, out) => { try { cp.execFileSync(FF, ["-loglevel", "error", "-y", "-f", "lavfi", "-i", `aevalsrc='${expr}':s=44100:d=${d}`, "-ac", "2", "-c:a", "pcm_s16le", path.join(DIR, out)], { stdio: "pipe" }); return true; } catch (e) { console.log("ffmpeg:", String(e.stderr || e).slice(0, 200)); return false; } };
const drums = bpm => { const P = (60 / bpm).toFixed(6), Q = (30 / bpm).toFixed(6); return `0.7*sin(2*PI*55*mod(t,${P}))*exp(-25*mod(t,${P}))+0.25*sin(2*PI*3000*mod(t,${Q}))*exp(-180*mod(t,${Q}))`; };
const chords = (bpm, ch) => {   // akord na takt, uderzany na każdą ćwierćnutę; ch: 4 akordy [bas, t1, t2, t3] w Hz
  const P = 60 / bpm, c = `mod(floor(t/${(4 * P).toFixed(6)}),4)`, env = `exp(-3*mod(t,${P.toFixed(6)}))`;
  const f = k => ch.reduceRight((acc, a, i) => i === ch.length - 1 ? String(a[k]) : `if(eq(${c},${i}),${a[k]},${acc})`, "");
  return `${env}*(0.3*sin(2*PI*(${f(0)})*t)+0.2*sin(2*PI*(${f(1)})*t)+0.2*sin(2*PI*(${f(2)})*t)+0.2*sin(2*PI*(${f(3)})*t))`;
};
const AM = [[110, 220, 261.63, 329.63], [146.83, 293.66, 349.23, 440], [82.41, 329.63, 415.30, 493.88], [110, 220, 261.63, 329.63]];
const CM = [[130.81, 261.63, 329.63, 392], [87.31, 349.23, 440, 523.25], [98, 392, 493.88, 587.33], [130.81, 261.63, 329.63, 392]];
const PLIKI = {   // nazwa: [wyrażenie, długość s, oczekiwane]
  "Drum Loop 01.wav": [drums(128), 7.5, { kind: 2, bpm: 128, key: -1 }],
  "Groove Thing.wav": [drums(90), (60 / 90 * 8).toFixed(6), { kind: 2, bpm: 90 }],
  "Trap Perc Loop.wav": [drums(140), (60 / 140 * 16).toFixed(6), { kind: 2, bpm: 140, key: -1 }],
  "DnB Break.wav": [drums(174), (60 / 174 * 32).toFixed(6), { kind: 2, bpm: 87, key: -1 }],   // zakres Beat Renamera 78-156: DnB = 87
  "Chords Loop.wav": [chords(100, AM), 9.6, { kind: 2, bpm: 100, key: 21 }],
  "Keys Loop.wav": [chords(120, CM), 8, { kind: 2, bpm: 120, key: 0 }],
  "Melody 120 BPM Gm.wav": [chords(120, CM), 8, { kind: 2, bpm: 120, bpmSrc: 2, key: 19, keySrc: 2 }],
  "Kick 01.wav": ["0.9*sin(2*PI*50*t)*exp(-12*t)", 0.4, { kind: 1, bpm: 0, key: 7, keySrc: 3 }],   // punkt c: nuta one-shota (50 Hz = G1)
  "808 Long.wav": ["0.8*sin(2*PI*55*t)*exp(-1.2*t)", 3, { kind: 1, bpm: 0, key: 9, keySrc: 3 }],   // 55 Hz = A1
  "Silence.wav": ["0", 5, { bpm: 0, key: -1, dur: 5 }]
};
for (const [n, [e, d]] of Object.entries(PLIKI)) ff(e, d, n);
fs.writeFileSync(path.join(DIR, "Broken.wav"), Buffer.from("RIFF to nie jest dźwięk ".repeat(80)));

// silnik Beat Renamera wyciągnięty z jego strony (jak tests/ve/narzedzia.js) - do porównania z kopią
function renamer() {
  const src = fs.readFileSync(path.join(H.ROOT, "modules/renamer/index.html"), "utf8");
  const grab = name => { const i = src.search(new RegExp("(async\\s+)?function\\s+" + name + "\\s*\\(")); if (i < 0) throw new Error("brak " + name); let p = src.indexOf("(", i), q = 0; for (; p < src.length; p++) { if (src[p] === "(") q++; else if (src[p] === ")") { q--; if (!q) break; } } let j = src.indexOf("{", p), d = 0, k = j; for (; k < src.length; k++) { const ch = src[k]; if (ch === "{") d++; else if (ch === "}") { d--; if (!d) break; } } return src.slice(i, k + 1); };
  const consts = ["KK_MAJ", "KK_MIN", "TP_MAJ", "TP_MIN"].map(n => src.match(new RegExp("const " + n + "=\\[[^\\]]*\\];"))[0]).join("\n");
  return new Function(`"use strict";const tick=()=>Promise.resolve();const fftCache={};${["getFFT", "normEnv", "dftMag", "foldBpm", "analyzeBPM", "pearson", "analyzeKey", "mg2"].map(grab).join("\n")}${consts};return{analyzeBPM,analyzeKey};`)();
}

(async () => {
  const c = H.checker("t_analiza");
  // 1. kopia = oryginał (bit w bit) na sygnałach testowych
  const R = renamer(), K = require(path.join(H.ROOT, "modules/sample/sl-dsp.js")).SLDSP_WORKER();
  const sr = 22050, sygnal = (len, f) => { const x = new Float32Array(len); for (let i = 0; i < len; i++) x[i] = f(i / sr); return x; };
  const syg = [sygnal(sr * 8, t => Math.sin(2 * Math.PI * 55 * (t % (60 / 128))) * Math.exp(-25 * (t % (60 / 128)))), sygnal(sr * 10, t => Math.sin(2 * Math.PI * 220 * t) * 0.3 + Math.sin(2 * Math.PI * 261.63 * t) * 0.2 + Math.sin(2 * Math.PI * 329.63 * t) * 0.2 * Math.exp(-3 * (t % 0.6)))];
  const rozne = [];
  for (const x of syg) {
    const a = [await R.analyzeBPM(x, sr), await K.analyzeBPM(x, sr)], k1 = await R.analyzeKey(x, sr), k2 = await K.analyzeKey(x, sr);
    if (a[0] !== a[1] || k1.key !== k2.key || k1.alt !== k2.alt || k1.margin !== k2.margin) rozne.push({ a, k1: [k1.key, k1.margin], k2: [k2.key, k2.margin] });
  }
  c.ok(!rozne.length, "kopia silnika = Beat Renamer (BPM i tonacja identyczne)", rozne);

  // ten sam profil / folder danych w obu uruchomieniach (sprawdzenie zapisu wyników)
  const prof = H.MODE === "electron" ? fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-el-")) : null, slDir = H.MODE === "electron" ? null : fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-sl-"));
  const s = await H.launch({ lang: "en", profile: prof, slDir }), sl = s.sl;
  // 2. nazwy plików
  const nazwy = await sl.evaluate(() => {
    const t = [["Dark Loop 140 BPM Am", 140, 21], ["trap_loop_150bpm_F#m", 150, 18], ["Pad BPM90 Cmaj", 90, 0], ["Keys_Loop_128_Ebm", 128, 15], ["Bass F minor 100bpm", 100, 17],
      ["Kick A", 0, -1], ["Vox Chop Bb", 0, 10], ["Synth Loop 85 G#", 85, 8], ["Snare 140", 0, -1], ["Lead CM 120 BPM", 120, 0], ["Pluck 174bpm D#min", 174, 15], ["Hat Loop (172)", 172, -1], ["Riser 2020 FX", 0, -1]];
    return t.map(([n, b, k]) => { const r = SL.ana.parseName(n, ""); return { n, ok: r.bpm === b && r.key === k, bpm: r.bpm, key: r.key }; }).filter(x => !x.ok);
  });
  c.ok(!nazwy.length, "BPM i tonacja z nazwy pliku (13 przypadków)", nazwy);

  // 3. analiza plików: start automatycznie po dodaniu folderu
  const t0 = Date.now();
  await sl.evaluate(async p => SL.lib.add(p), [DIR]); await H.idle(s);
  await sl.waitForFunction(() => SL.ana.total > 0 && SL.ana.done >= SL.ana.total && !SL.ana.busy, null, { timeout: 180000, polling: 200 });
  const tA = (Date.now() - t0) / 1000;
  const wyn = await sl.evaluate(() => Object.fromEntries(SL.samples.map(x => [x.name + "." + x.ext.toLowerCase(), { kind: x.kind, bpm: x.bpm, bpmSrc: x.bpmSrc, key: x.key, keySrc: x.keySrc, unsure: x.unsure, dur: x.dur }])));
  const a = await sl.evaluate(() => ({ n: SL.ana.stats.n, avg: +(SL.ana.stats.ms / SL.ana.stats.n).toFixed(1), errors: SL.ana.errors }));
  console.log(`pomiar: analiza ${a.n} plików: ${tA.toFixed(1)} s, śr. ${a.avg} ms na plik`);
  console.log("wyniki: " + Object.entries(wyn).map(([n, v]) => `${n}: ${v.kind === 2 ? "pętla" : v.kind === 1 ? "one-shot" : "?"} ${v.bpm || "-"} BPM ${v.key >= 0 ? v.key : "-"}${v.unsure ? "?" : ""} ${v.dur} s`).join(" | "));
  for (const [n, [, d, o]] of Object.entries(PLIKI)) {
    const v = wyn[n] || {}, zle = [];
    if (o.kind != null && v.kind !== o.kind) zle.push("typ");
    if (o.bpm != null && Math.abs((v.bpm || 0) - o.bpm) > 0.5) zle.push("bpm");
    if (o.bpmAny && !o.bpmAny.some(b => Math.abs(v.bpm - b) <= 0.5)) zle.push("bpm");
    if (o.key != null && v.key !== o.key) zle.push("tonacja");
    if (o.bpmSrc != null && v.bpmSrc !== o.bpmSrc) zle.push("źródło bpm");
    if (o.keySrc != null && v.keySrc !== o.keySrc) zle.push("źródło tonacji");
    if (Math.abs((v.dur || 0) - d) > 0.02) zle.push("długość");
    c.ok(!zle.length, `${n}: ${zle.length ? zle.join(", ") + " źle" : "dobrze"}`, { wynik: v, oczekiwane: o });
  }
  c.ok(a.errors === 1 && wyn["Broken.wav"] && wyn["Broken.wav"].dur === 0, "uszkodzony plik: jeden błąd, bez długości i BPM", { a, broken: wyn["Broken.wav"] });
  // lista: komórki
  const kom = await sl.evaluate(() => { const k = SL.list.view.findIndex(x => x.name === "Chords Loop"); const r = document.querySelector(`#win .row[data-i="${k}"]`); return r ? [...r.children].slice(1, 7).map(e => e.firstChild && e.firstChild.nodeType === 1 ? e.firstChild.textContent : e.textContent) : null; });   // bez kolumny ★
  c.ok(kom && kom[2] === "loop" && kom[3] === "100" && /^Am\??$/.test(kom[4]) && kom[5] === "9.60 s", "wiersz listy: typ, BPM, tonacja, długość", kom);
  const ana = await sl.evaluate(() => ({ t: document.getElementById("nAna").textContent, b: document.getElementById("bAna").textContent }));
  c.ok(ana.t === "✓", "wskaźnik analizy: gotowe (✓)", ana);
  await H.shot(s.page, "analiza_lista.png");

  // 4. sortowanie po BPM (nieznane na końcu), po tonacji
  await sl.click('#hdr [data-sort="bpm"]'); await s.page.waitForTimeout(150);
  let srt = await sl.evaluate(() => SL.list.view.map(x => x.bpm));
  const znane = srt.filter(b => b), koniec = srt.slice(znane.length);
  c.ok(znane.every((b, i) => !i || znane[i - 1] <= b) && koniec.every(b => !b), "sortowanie po BPM rosnąco, bez BPM na końcu", srt);
  await sl.click('#hdr [data-sort="bpm"]'); await s.page.waitForTimeout(150);
  srt = await sl.evaluate(() => SL.list.view.map(x => x.bpm));
  c.ok(srt[0] === Math.max(...srt) && !srt[srt.length - 1], "malejąco: najszybsze pierwsze, bez BPM nadal na końcu", srt);
  await sl.click('#hdr [data-sort="name"]');

  // 5. diagnostyka
  const dg = await sl.evaluate(() => SL.diag.report());
  c.ok(/Analysis: 11 \/ 11/.test(dg), "raport diagnostyczny: analiza 11 / 11", dg.split("\n").filter(l => /Analysis/.test(l)));
  const err1 = s.errors.slice(); await s.close();

  // 6. ponowne uruchomienie: wyniki z pliku biblioteki, bez ponownej analizy
  const s2 = await H.launch({ lang: "en", slDir, profile: prof });
  await s2.sl.waitForFunction(() => SL.samples.length === 11, null, { timeout: 30000 }); await s2.page.waitForTimeout(1500);
  let st = await s2.sl.evaluate(() => ({ n: SL.ana.stats.n, done: SL.ana.done, total: SL.ana.total, bpm: SL.samples.find(x => x.name === "Drum Loop 01").bpm }));
  c.ok(st.n === 0 && st.done === 11 && st.bpm === 128, "po ponownym uruchomieniu: wyniki od razu, bez ponownej analizy", st);
  // 7. zmieniony plik (inne tempo): sprawdzenie folderu = analiza tylko tego pliku
  ff(drums(100), (60 / 100 * 16).toFixed(6), "Groove Thing.wav");
  await s2.sl.evaluate(() => SL.lib.rescan(null)); await H.idle({ ...s2 });
  await s2.sl.waitForFunction(() => SL.ana.stats.n >= 1 && !SL.ana.busy, null, { timeout: 60000, polling: 200 });
  st = await s2.sl.evaluate(() => ({ n: SL.ana.stats.n, g: SL.samples.find(x => x.name === "Groove Thing") }));
  c.ok(st.n === 1 && st.g.bpm === 100 && Math.abs(st.g.dur - 9.6) < 0.02, "zmieniony plik: policzony od nowa (100 BPM), pozostałe nie", st);
  // 8. pauza: nowy plik czeka, wznowienie go liczy
  await s2.sl.click("#bAna"); await s2.page.waitForTimeout(100);
  c.ok(await s2.sl.evaluate(() => !SL.ana.on && localStorage.getItem("jaybs_sl_ana") === "false" && document.getElementById("bAna").textContent === "▶"), "⏸ wstrzymuje analizę (zapamiętane)");
  ff(drums(128), 7.5, "Drum Loop 02.wav");
  await s2.sl.evaluate(() => SL.lib.rescan(null)); await H.idle({ ...s2 }); await s2.page.waitForTimeout(800);
  st = await s2.sl.evaluate(() => ({ n: SL.ana.stats.n, d2: SL.samples.find(x => x.name === "Drum Loop 02"), t: document.getElementById("nAna").textContent }));
  c.ok(st.n === 1 && st.d2 && !st.d2.bpm && st.t !== "✓", "wstrzymana: nowy plik czeka", st);
  await s2.sl.click("#bAna");
  await s2.sl.waitForFunction(() => SL.ana.stats.n >= 2 && !SL.ana.busy, null, { timeout: 60000, polling: 200 });
  c.ok(await s2.sl.evaluate(() => SL.samples.find(x => x.name === "Drum Loop 02").bpm) === 128, "▶ wznawia: nowy plik policzony (128 BPM)");
  // 9. PL
  await s2.page.evaluate(() => JI18N.hub("pl")); await s2.page.waitForTimeout(400);
  st = await s2.sl.evaluate(() => { const k = SL.list.view.findIndex(x => x.name === "Kick 01"), r = document.querySelector(`#win .row[data-i="${k}"]`); return { hdr: [...document.querySelectorAll("#hdr button")].slice(3, 7).map(b => b.textContent), kick: r && r.children[3].textContent, loop: document.querySelector('#win .row[data-i="0"]').children[3].textContent, ana: document.querySelector("#roAna small").textContent }; });
  c.ok(st.hdr.join() === "Typ,BPM,Tonacja,Długość" && st.kick === "one-shot" && st.ana === "ANALIZA", "PL: nagłówki i typ", st);
  await H.shot(s2.page, "analiza_pl.png");
  const err2 = s2.errors.slice(); await s2.close();
  try { fs.rmSync(ROOT, { recursive: true, force: true }); for (const d of [prof, slDir]) if (d) fs.rmSync(d, { recursive: true, force: true }); } catch { }
  c.done([...err1, ...err2]);
})().catch(e => { console.error(e); try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { } process.exit(2); });
