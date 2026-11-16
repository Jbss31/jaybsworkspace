// Tempo bitów użytkownika (tests/dane-lokalne/audio/jaybs-beaty): nazwa pliku vs silnik Beat Renamera vs analiza Video Editora (siatka beatów na osi).
const H = require("./harness"), N = require("./narzedzia"), path = require("path");
(async () => {
  const c = H.checker("t_bpm"); const L = N.lokalne();
  if (!L.beaty.length) { console.log("  ℹ brak bitów w tests\\dane-lokalne\\audio\\jaybs-beaty - test pominięty"); c.done([]); return; }
  const s = await H.launch(); const ve = s.ve;
  await H.importMedia(ve, L.beaty.map(b => b.path));
  await ve.waitForFunction(() => [...VE.assets.values()].every(a => a.an || a.anErr), null, { timeout: 300000, polling: 500 }).catch(() => { });
  const an = await ve.evaluate(() => Object.fromEntries([...VE.assets.values()].map(a => [a.name, a.an ? +a.an.bpm.toFixed(1) : null])));
  // siatka beatów: jaka część wyraźnych uderzeń leży blisko linii siatki (±60 ms) - na początku i w ostatniej ćwierci utworu (rozjeżdżanie)
  const siatka = await ve.evaluate(() => Object.fromEntries([...VE.assets.values()].map(a => {
    const an = a.an; if (!an || !an.gridP) return [a.name, null];
    const near = h => { const k = Math.round((h - an.gridT0) / an.gridP), d = Math.abs(h - (an.gridT0 + k * an.gridP)); return d <= .06 || Math.abs(d - an.gridP / 2) <= .06; }; // także na ósemkach
    const q = an.dur / 4, A = an.hits.filter(h => h < q), B = an.hits.filter(h => h >= 3 * q);
    const f = L => L.length ? +(L.filter(near).length / L.length).toFixed(2) : null;
    return [a.name, { pocz: f(A), koniec: f(B) }];
  })));
  // ścieżka z programu: dźwięk 11 025 Hz mono s16 z ffmpeg (jak converter/media.js peaks) -> ta sama analiza
  const cpx = require("child_process"), prog = {};
  for (const b of L.beaty.slice(0, 4)) {
    const raw = cpx.execFileSync("ffmpeg", ["-v", "error", "-i", b.path, "-ac", "1", "-ar", "11025", "-f", "s16le", "-"], { maxBuffer: 1 << 28 });
    prog[path.basename(b.path)] = await ve.evaluate(async b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const an = await VE.analyzePcm16(u, 11025); return an ? +an.bpm.toFixed(1) : null; }, raw.toString("base64"));
  }
  const tab = [];
  for (const b of L.beaty) {
    const n = path.basename(b.path), ren = await N.bpmRenamer(b.path), v = an[n];
    tab.push({ plik: n, nazwa: b.bpm, renamer: ren, ve: v });
    console.log(`  ${n.padEnd(36)} nazwa ${String(b.bpm ?? "—").padStart(4)} · Beat Renamer ${String(ren).padStart(5)} · VE ${String(v).padStart(5)}${b.bpm && !N.zgodneTempo(v, b.bpm) ? "  ← VE inne" : ""}`);
    if (b.bpm) c.ok(N.zgodneTempo(ren, b.bpm, 1.5), "Beat Renamer zgodny z nazwą: " + n, { nazwa: b.bpm, ren });
  }
  const zle = tab.filter(t => t.nazwa && !N.zgodneTempo(t.ve, t.nazwa));
  for (const t of tab) t.siatka = siatka[t.plik];
  console.log("  siatka (część uderzeń na siatce: początek / ostatnia ćwierć):", tab.map(t => t.siatka ? t.siatka.pocz + "/" + t.siatka.koniec : "—").join("  "));
  const dryf = tab.filter(t => t.siatka && t.siatka.pocz > .3 && t.siatka.koniec < t.siatka.pocz - .25);
  c.ok(!dryf.length, "siatka beatów nie rozjeżdża się do końca utworu (ostatnia ćwierć ≈ początek)", dryf.map(t => [t.plik, t.siatka]));
  console.log("  ścieżka programu (11 025 Hz, ffmpeg):", JSON.stringify(prog));
  c.ok(Object.entries(prog).every(([n, v]) => { const b = L.beaty.find(x => path.basename(x.path) === n); return N.zgodneTempo(v, b.bpm || v, 1.5); }), "analiza z dźwięku programu (11 025 Hz) też zgodna z nazwą", prog);
  c.ok(!zle.length, `analiza VE (siatka beatów): ${tab.length - zle.length}/${tab.length} bitów z poprawnym tempem (także pół/podwójne)`, zle.map(t => [t.plik, t.nazwa, t.ve]));
  N.zapisz(path.join(N.raportDir("bpm"), "tempo.json"), tab);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
