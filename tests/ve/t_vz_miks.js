// Etap 24: Visualizer+ ze źródłem „Cała oś czasu (miks)” - jeden długi klip na całej osi.
// Projekt: k1 (0-6 s, ton 200 Hz) | k2 (6-12 s, 400 Hz) | k3 (12-18 s, 600 Hz) - wideo z dźwiękiem.
const H = require("./harness"), fs = require("fs"), cp = require("child_process");
(async () => {
  const c = H.checker("t_vz_miks"); const s = await H.launch(); const ve = s.ve, P = s.page;
  await H.importMedia(ve, ["k1.webm", "k2.webm", "k3.webm"]);
  await ve.evaluate(async () => { const as = [...VE.assets.values()]; let t = 0; for (const a of as) { await VE.opAddAsset(a.id, t, null, true); t += a.dur; } VE.seek(2); });
  // 1. przycisk Visualizer+: jeden klip, miks, cała długość osi
  await ve.click("#bviz2"); await P.waitForTimeout(200);
  let z = await ve.evaluate(() => VE.proj.clips.filter(c => c.k === "viz2").map(c => ({ id: c.id, s: c.s, d: c.d, vsrc: c.vsrc, a: c.a, dur: VE.projDur() })));
  c.ok(z.length === 1 && z[0].vsrc === "mix" && z[0].s === 0 && Math.abs(z[0].d - z[0].dur) < 1e-6 && z[0].a, "Visualizer+: jeden klip, źródło „Cała oś czasu (miks)”, od 0 do końca osi", z);
  const id = z[0].id;
  await ve.evaluate(id => VE.selectIds([id]), id); await P.waitForTimeout(150);
  const selv = await ve.evaluate(() => { const s = [...document.querySelectorAll("#insp select")].find(x => [...x.options].some(o => o.value === "__mix")); return s ? { v: s.value, t: s.options[s.selectedIndex].textContent, n: s.options.length } : null; });
  c.ok(selv && selv.v === "__mix" && /Cała oś czasu \(miks\)/.test(selv.t) && selv.n === 5, "panel: „Źródło dźwięku” = Cała oś czasu (miks), do wyboru też pliki", selv);
  // 2. miks podąża za osią: dominujący ton w każdym fragmencie
  const tones = () => ve.evaluate(async () => {
    const c = VE.proj.clips.find(x => x.k === "viz2"); const w = VE.VZ.mixWin(c, 0); const m = VE.VZ.mixPcm(w[0], w[1], VE.VZ.mixSig()); const d = await m.p;
    const g = (x, i0, n, f) => { const k = 2 * Math.cos(2 * Math.PI * f / d.sr); let a = 0, b = 0; for (let i = 0; i < n; i++) { const v = x[i0 + i] + k * a - b; b = a; a = v; } return Math.sqrt(a * a + b * b - k * a * b) / n; };
    const at = t => { const i0 = Math.round((t - w[0]) * d.sr), n = 4800; const e = [200, 400, 600].map(f => g(d.ch[0], i0, n, f)); let rms = 0; for (let i = 0; i < n; i++) rms += d.ch[0][i0 + i] ** 2; return { e: e.map(v => +v.toFixed(4)), rms: +Math.sqrt(rms / n).toFixed(4) }; };
    return { w, len: d.len, t: [0.1, 1, 3, 9, 15, 17.5].map(t => ({ t, ...at(t) })) };
  });
  let T = await tones();
  const dom = x => [200, 400, 600][x.e.indexOf(Math.max(...x.e))];
  c.ok(dom(T.t[2]) === 200 && dom(T.t[3]) === 400 && dom(T.t[4]) === 600, "miks: w 3 s słychać klip 1 (200 Hz), w 9 s klip 2 (400 Hz), w 15 s klip 3 (600 Hz)", T.t.map(x => [x.t, dom(x)]));
  // 3. wyciszenie klipu 2 -> cisza w 6-12 s; głośność 50 % -> poziom o połowę; fade-in 2 s -> cicho na początku
  await ve.evaluate(() => { const v = VE.proj.clips.filter(c => c.k === "audio").sort((a, b) => a.s - b.s); v[1].mute = true; v[0].vol = .5; v[0].fi = 2; VE.commit("t"); });
  const T2 = await tones();
  c.ok(T2.t[3].rms < 1e-4, "wyciszony klip 2: w miksie cisza", T2.t[3].rms);
  c.ok(Math.abs(T2.t[2].rms / T.t[2].rms - .5) < .03, "głośność 50 % w klipie 1: poziom o połowę", { przed: T.t[2].rms, po: T2.t[2].rms });
  c.ok(T2.t[0].rms < T2.t[2].rms * .15 && T2.t[1].rms > T2.t[2].rms * .35 && T2.t[1].rms < T2.t[2].rms * .65, "fade-in 2 s: na początku cicho, w 1 s około połowy", [T2.t[0].rms, T2.t[1].rms, T2.t[2].rms]);
  await ve.evaluate(() => { const v = VE.proj.clips.filter(c => c.k === "audio").sort((a, b) => a.s - b.s); v[1].mute = false; v[0].vol = 1; v[0].fi = 0; const tr = VE.proj.tracks.find(t => t.id === v[2].tr); tr.mute = true; VE.commit("t"); });
  const T3 = await tones();
  c.ok(T3.t[2].rms < 1e-4 && T3.t[3].rms < 1e-4 && T3.t[4].rms < 1e-4, "wyciszona ścieżka audio: dźwięk jej klipów znika z miksu", [T3.t[2].rms, T3.t[3].rms, T3.t[4].rms]);
  await ve.evaluate(() => { for (const t of VE.proj.tracks) t.mute = false; VE.commit("t"); });
  // 4. odtwarzanie przez całą oś: jeden silnik, bez restartów na granicach klipów
  const R1 = await ve.evaluate(async id => {
    VE.seek(0); await new Promise(r => setTimeout(r, 1500)); const ids = new Set(); const out = []; const runs = []; VE.play(); const t0 = performance.now();
    while (performance.now() - t0 < 18500) { await new Promise(r => setTimeout(r, 100)); const S = VE.VZ.sess.get("pv:" + id), r = S && S.run; if (!r) continue; if (!ids.has(r.id)) runs.push({ id: r.id, key: r.key, w: r.w, start: +r.start.toFixed(2), tm: +VE.tm.toFixed(2) }); ids.add(r.id); const tm = VE.tm, n = Math.floor((tm - r.start) * r.fps + 1e-6); let b = -1; for (const k of r.frames.keys()) if (k <= n && k > b) b = k; out.push({ tm, fk: b >= 0 ? r.id + "#" + b : "", age: b >= 0 ? tm - (r.start + b / r.fps) : null }); }
    VE.pause(); return { runs: [...ids], info: runs, out, sess: [...VE.VZ.sess.keys()].filter(k => k.startsWith("pv:")).length };
  }, id);
  let mx = 0, st = null, key = null; for (const q of R1.out) { if (!q.fk || q.fk === key) { if (st === null) st = q.tm; mx = Math.max(mx, q.tm - st); } else { st = q.tm; key = q.fk; } }
  const ages = R1.out.filter(q => q.age !== null).map(q => q.age);
  if (process.env.DBG) console.log(JSON.stringify(R1.info));
  console.log("  odtwarzanie 0-18 s: przebiegów silnika", R1.runs.length, "· najdłużej ta sama klatka", mx.toFixed(2), "s · opóźnienie obrazu śr.", (ages.reduce((a, b) => a + b, 0) / ages.length).toFixed(2), "s, max", Math.max(...ages).toFixed(2), "s");
  // twarde: granice klipów nie zmieniają źródła dźwięku silnika (jedno okno miksu); restarty mogą wynikać tylko z przeskoków przy wolnym silniku
  const keys = [...new Set(R1.info.map(x => x.key))];
  c.ok(keys.length === 1 && R1.info.every(x => Math.abs(x.start - 6.008) > .05 && Math.abs(x.start - 12.016) > .05), "granice klipów MP4 nie restartują silnika (jedno okno miksu, żaden start na granicy)", { keys, starty: R1.info.map(x => x.start) });
  // płynność zależy od szybkości środowiska (tu silnik bywa wolniejszy niż czas rzeczywisty) - próg tylko na trwałe zawieszenie, liczby wypisane wyżej
  c.ok(mx < 8, "brak trwałego zawieszenia (ta sama klatka < 8 s; płynność - patrz liczby)", mx);
  // 5. edycja w pauzie: przeciąganie klipu = wiele zmian, miks przeliczony raz po ustaniu edycji
  const ed = await ve.evaluate(async () => {
    VE.seek(9); VE.rerender(); await new Promise(r => setTimeout(r, 800)); // klip Visualizer+ widoczny (w pauzie)
    const v = VE.proj.clips.filter(c => c.k === "audio").sort((a, b) => a.s - b.s)[2]; const r0 = VE.VZ.mixStats.renders;
    for (let i = 0; i < 8; i++) { v.vol = 1 - i * .05; VE.rerender(); await new Promise(r => setTimeout(r, 60)); }
    const mid = VE.VZ.mixStats.renders - r0; await new Promise(r => setTimeout(r, 900)); VE.rerender(); await new Promise(r => setTimeout(r, 300));
    return { wTrakcie: mid, poUstaniu: VE.VZ.mixStats.renders - r0 };
  });
  c.ok(ed.wTrakcie === 0 && ed.poUstaniu === 1, "edycja dźwięku na osi: miks przeliczony raz, po ustaniu zmian", ed);
  // 6. długi klip (> 6 min): okna miksu po 5 min z zakładką
  const win = await ve.evaluate(() => { const c = { s: 10, d: 700 }; return [0, 299, 310, 650].map(T => VE.VZ.mixWin(c, 10 + T)); });
  c.ok(JSON.stringify(win) === JSON.stringify([[7, 370], [7, 370], [307, 670], [607, 710]]), "długi klip: okna miksu 5 min + 3 s rozbiegu + 1 min zakładki", win);
  // 7. przełączenie źródła w panelu: plik i z powrotem miks (+ cofanie)
  await ve.evaluate(id => VE.selectIds([id]), id); await P.waitForTimeout(100);
  const sel = await ve.evaluateHandle(() => [...document.querySelectorAll("#insp select")].find(x => [...x.options].some(o => o.value === "__mix")));
  const k2id = await ve.evaluate(() => [...VE.assets.values()].find(a => a.name === "k2.webm").id);
  await sel.asElement().selectOption(k2id); await P.waitForTimeout(100);
  let src = await ve.evaluate(id => { const c = VE.proj.clips.find(x => x.id === id); return { vsrc: c.vsrc || null, a: c.a }; }, id);
  c.ok(src.vsrc === null && src.a === k2id, "panel: wybór pliku k2.webm ustawia źródło na plik", src);
  await ve.evaluate(() => VE.undo()); src = await ve.evaluate(id => { const c = VE.proj.clips.find(x => x.id === id); return { vsrc: c.vsrc || null }; }, id);
  c.ok(src.vsrc === "mix", "Ctrl+Z przywraca źródło „miks”", src);
  // 8. zapis i odczyt projektu + zgodność ze starymi projektami
  const [dl] = await Promise.all([P.waitForEvent("download"), ve.evaluate(() => VE.saveProject())]);
  const fp = H.OUT + "/miks.jaybsv"; await dl.saveAs(fp); const J = JSON.parse(fs.readFileSync(fp, "utf8"));
  const jz = J.project.clips.find(x => x.k === "viz2");
  c.ok(jz.vsrc === "mix", "plik projektu: klip Visualizer+ ma źródło „mix”", jz.vsrc);
  const back = await ve.evaluate(j => { const p = VE.sanitize(j); return p.clips.find(x => x.k === "viz2").vsrc || null; }, J);
  delete jz.vsrc; const old = await ve.evaluate(j => { const p = VE.sanitize(j); const c = p.clips.find(x => x.k === "viz2"); return { vsrc: c.vsrc || null, a: c.a }; }, J);
  c.ok(back === "mix" && old.vsrc === null && old.a, "odczyt: „mix” zostaje; stary projekt (bez pola) = źródło plik jak dawniej", { back, old });
  // 9. eksport przez granicę klipów (5-8 s) z miksem
  await ve.evaluate(() => { VE.proj.ioIn = 5; VE.proj.ioOut = 8; VE.redraw(); });
  for (const f of fs.readdirSync(H.OUT)) if (f.endsWith(".mp4")) fs.unlinkSync(H.OUT + "/" + f);
  await ve.click("#bexp"); await ve.waitForSelector(".ovl .mbox select");
  const sels = await ve.$$(".ovl .mbox select"); await sels[1].selectOption("io"); await sels[2].selectOption("480"); // [0] = Format (MP4 domyślnie)
  await ve.locator(".ovl .mbox button", { hasText: /Eksportuj/ }).click();
  await ve.waitForFunction(() => !VE.exporting && document.querySelector(".ovl .mbox") && /zakończony|Błąd|błąd|nie powiódł/i.test(document.querySelector(".ovl .mbox").textContent), null, { timeout: 240000 }).catch(() => {});
  const msg = await ve.evaluate(() => (document.querySelector(".ovl .mbox") || {}).textContent || "");
  const out = fs.readdirSync(H.OUT).filter(f => f.endsWith(".mp4"))[0];
  c.ok(/zakończony/.test(msg) && out, "eksport 5-8 s (przez granicę klipów) z miksem kończy się poprawnie", msg.replace(/\s+/g, " ").slice(0, 120));
  if (out) {
    const pr = JSON.parse(cp.execFileSync(process.env.FFPROBE || "ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames", "-of", "json", H.OUT + "/" + out]).toString()).streams[0];
    c.ok(+pr.nb_read_frames === 90, "MP4: 90 klatek (3 s × 30)", pr);
  }
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
