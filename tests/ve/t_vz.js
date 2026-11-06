// Etap 17: klip Visualizer+ w VE - przycisk, podgląd z silnika, okno wyglądu, zapis/odczyt, podział, undo, eksport MP4.
const H = require("./harness"), fs = require("fs"), cp = require("child_process");
(async () => {
  const c = H.checker("t_vz"); const s = await H.launch(); const ve = s.ve, P = s.page;
  await H.importMedia(ve, ["beat.wav"]);
  await ve.evaluate(async () => { const a = [...VE.assets.values()][0]; await VE.opAddAsset(a.id, 0, null, true); VE.seek(1); });
  // 1. przycisk Visualizer+ (prawdziwy klik)
  await ve.click("#bviz2"); await P.waitForTimeout(200);
  let cl = await ve.evaluate(() => VE.proj.clips.filter(c => c.k === "viz2").map(c => ({ id: c.id, a: c.a, s: c.s, d: c.d, in: c.in, vz: c.vz })));
  const aid = await ve.evaluate(() => [...VE.assets.values()][0].id);
  c.ok(cl.length === 1 && cl[0].a === aid && cl[0].s === 0 && Math.abs(cl[0].d - 8) < .05, "Visualizer+ dodany pod klipem audio, źródło = beat.wav", cl);
  const id = cl[0].id;
  // 2. podgląd: silnik w ukrytej ramce oddaje klatki, podgląd nie jest pusty
  const pv = await ve.evaluate(async id => {
    const t0 = performance.now();
    while (performance.now() - t0 < 15000) { VE.rerender(); const S = VE.VZ.sess.get("pv:" + id); if (S && S.run && S.run.frames.size > 0) break; await new Promise(r => setTimeout(r, 150)); }
    await new Promise(r => setTimeout(r, 300)); VE.rerender(); await new Promise(r => setTimeout(r, 200));
    const S = VE.VZ.sess.get("pv:" + id), r = S && S.run;
    const cv = document.getElementById("pv"), g = cv.getContext("2d"), d = g.getImageData(0, 0, cv.width, cv.height).data;
    let mn = 1e9, mx = -1, uniq = new Set(); for (let i = 0; i < d.length; i += 4 * 97) { const v = d[i] + d[i + 1] + d[i + 2]; mn = Math.min(mn, v); mx = Math.max(mx, v); uniq.add(v); }
    return { frames: r ? r.frames.size : 0, w: r && r.w, h: r && r.h, err: r && r.err, spread: mx - mn, uniq: uniq.size, ms: Math.round(performance.now() - t0) };
  }, id);
  c.ok(pv.frames > 0 && !pv.err, "silnik podglądu zwraca klatki", pv);
  c.ok(pv.w === 480 && pv.h === 270, "podgląd 480×270 (projekt 16:9)", pv);
  c.ok(pv.uniq > 8, "podgląd pokazuje obraz Visualizera (nie jednolity)", pv);
  await P.screenshot({ path: H.OUT + "/vz_preview.png" });
  // 3. okno „Zmień wygląd…”: prawdziwy UI Visualizera, zmiana trybu, Zastosuj
  await ve.evaluate(id => VE.selectIds([id]), id); await P.waitForTimeout(150);
  await ve.click("#vzchange"); await ve.waitForSelector("#vzdlg #vzedit");
  let ed = null; for (let i = 0; i < 100 && !ed; i++) { ed = P.frames().find(f => /visualizer\/index\.html\?vz=1/.test(f.url()) && f.parentFrame() && /videoeditor/.test(f.parentFrame().url()) && f.name() !== "" ? false : /visualizer\/index\.html\?vz=1/.test(f.url())); if (!ed) await P.waitForTimeout(100); }
  // ramka edytora: ta, której element <iframe> ma id vzedit
  const edH = await ve.$("#vzedit"); const edF = await edH.contentFrame();
  await edF.waitForSelector("#mode"); await P.waitForTimeout(400);
  const modes = await edF.$$eval("#mode option", o => o.map(x => x.value));
  const target = modes.includes("fireworks") ? "fireworks" : modes[1];
  await edF.selectOption("#mode", target); await P.waitForTimeout(150);
  await P.screenshot({ path: H.OUT + "/vz_dialog.png" });
  await ve.click("#vzok"); await ve.waitForSelector("#vzdlg", { state: "detached", timeout: 6000 }).catch(() => {});
  cl = await ve.evaluate(id => { const c = VE.proj.clips.find(x => x.id === id); return { mode: c.vz.set.mode, n: Object.keys(c.vz.set).length, dlg: !!document.getElementById("vzdlg") }; }, id);
  c.ok(!cl.dlg && cl.mode === target && cl.n > 10, "Zastosuj zapisuje ustawienia Visualizera w klipie", { ...cl, target });
  // 4. Esc w oknie (fokus wewnątrz Visualizera) zamyka bez zmian
  await ve.click("#vzchange"); await ve.waitForSelector("#vzdlg #vzedit");
  const edF2 = await (await ve.$("#vzedit")).contentFrame(); await edF2.waitForSelector("#mode"); await P.waitForTimeout(400);
  await edF2.selectOption("#mode", modes.find(m => m !== target)); await edF2.click("body", { position: { x: 640, y: 360 } }).catch(() => {});
  await P.keyboard.press("Escape"); await P.waitForTimeout(400);
  cl = await ve.evaluate(id => ({ mode: VE.proj.clips.find(x => x.id === id).vz.set.mode, dlg: !!document.getElementById("vzdlg") }), id);
  c.ok(!cl.dlg && cl.mode === target, "Esc zamyka okno wyglądu i nie zmienia klipu", cl);
  // 5. undo / redo zmiany wyglądu
  await ve.evaluate(() => VE.undo()); let m = await ve.evaluate(id => VE.proj.clips.find(x => x.id === id).vz.set.mode, id);
  c.ok(m !== target, "Ctrl+Z cofa zmianę wyglądu", m);
  await ve.evaluate(() => VE.redo()); m = await ve.evaluate(id => VE.proj.clips.find(x => x.id === id).vz.set.mode, id);
  c.ok(m === target, "Ctrl+Y przywraca zmianę wyglądu", m);
  // 6. podział klipu: oba kawałki mają te same ustawienia, ciągłość czasu dźwięku
  await ve.evaluate(id => { VE.selectIds([id]); VE.seek(3); }, id); await ve.click("#bsplit"); await P.waitForTimeout(100);
  const parts = await ve.evaluate(() => VE.proj.clips.filter(c => c.k === "viz2").sort((a, b) => a.s - b.s).map(c => ({ s: c.s, d: c.d, in: c.in, a: c.a, mode: c.vz.set.mode, k: JSON.stringify(c.vz) })));
  c.ok(parts.length === 2 && Math.abs(parts[0].d - 3) < 1e-6 && Math.abs(parts[1].s - 3) < 1e-6 && Math.abs(parts[1].in - 3) < 1e-6, "podział: dwa klipy, drugi zaczyna dźwięk od 3 s", parts.map(p => [p.s, p.d, p.in]));
  c.ok(parts.length === 2 && parts[0].k === parts[1].k && parts[0].a === parts[1].a, "podział: identyczne ustawienia i źródło", null);
  await ve.evaluate(() => VE.undo());
  // 7. zapis i odczyt projektu (.jaybsv)
  const [dl] = await Promise.all([P.waitForEvent("download"), ve.evaluate(() => VE.saveProject())]);
  const fp = H.OUT + "/vz_proj.jaybsv"; await dl.saveAs(fp);
  const J = JSON.parse(fs.readFileSync(fp, "utf8")); const jc = (J.project && J.project.clips || []).filter(x => x.k === "viz2");
  c.ok(jc.length === 1 && jc[0].vz && jc[0].vz.set.mode === target, "plik projektu zawiera klip Visualizer+ z ustawieniami", jc.map(x => x.vz && x.vz.set.mode));
  await ve.evaluate(() => { VE.dirty = false; });
  await ve.setInputFiles("#fproj", fp); await P.waitForTimeout(800);
  const re = await ve.evaluate(() => VE.proj.clips.filter(c => c.k === "viz2").map(c => ({ mode: c.vz.set.mode, a: c.a })));
  c.ok(re.length === 1 && re[0].mode === target, "po otwarciu projektu klip Visualizer+ wraca z ustawieniami", re);
  // projekt nie zawiera mediów: plik offline, ponowne wskazanie tym samym plikiem (jak przeciągnięcie)
  const off = await ve.evaluate(() => [...VE.assets.values()].map(a => ({ n: a.name, off: !!a.offline })));
  c.ok(off.length === 1 && off[0].off, "po otwarciu projektu plik audio czeka na wskazanie (offline)", off);
  await ve.setInputFiles("#fin", H.MEDIA + "/beat.wav");
  await ve.waitForFunction(() => [...VE.assets.values()].every(a => !a.offline && a.state === "ready"), null, { timeout: 20000 }).catch(() => {});
  const rl = await ve.evaluate(() => ({ n: VE.assets.size, ok: [...VE.assets.values()].every(a => !a.offline && a.state === "ready"), same: VE.proj.clips.filter(c => c.k === "viz2").every(c => VE.assets.has(c.a)) }));
  c.ok(rl.n === 1 && rl.ok && rl.same, "ponowne wskazanie pliku podłącza go do klipu Visualizer+", rl);
  // stary projekt bez pola vz (zgodność): sanitize uzupełnia domyślne
  const old = await ve.evaluate(() => { const p = VE.sanitize({ type: "jaybs-video-editor", v: 1, project: { v: 1, w: 1920, h: 1080, fps: 30, tracks: [{ id: "t1", k: "v", n: "Video 1" }], clips: [{ id: "x", k: "viz2", tr: "t1", s: 0, d: 2, a: "", in: 0 }] } }); const c = p.clips.find(x => x.k === "viz2"); return c ? c.vz : "brak"; });
  c.ok(old && old.op === 1 && old.blend === "source-over" && typeof old.set === "object", "klip bez danych vz dostaje bezpieczne wartości domyślne", old);
  // 8. eksport MP4 przez okno eksportu (zakres I-O 1..3 s, 480p)
  await ve.evaluate(async () => { const a = [...VE.assets.values()][0]; await (a.ready || 0); VE.proj.ioIn = 1; VE.proj.ioOut = 3; VE.redraw(); });
  await ve.click("#bexp"); await ve.waitForSelector(".ovl .mbox select");
  const sels = await ve.$$(".ovl .mbox select"); await sels[1].selectOption("io"); await sels[2].selectOption("480"); // [0] = Format (MP4 domyślnie)
  await P.waitForTimeout(100); await ve.locator(".ovl .mbox button", { hasText: /Eksportuj/ }).click();
  const t0 = Date.now();
  await ve.waitForFunction(() => !VE.exporting && document.querySelector(".ovl .mbox") && /zakończony|Gotowe|anulowany|Błąd|błąd|nie powiódł/i.test(document.querySelector(".ovl .mbox").textContent), null, { timeout: 240000 }).catch(() => {});
  const msg = await ve.evaluate(() => (document.querySelector(".ovl .mbox") || {}).textContent || "");
  console.log("  eksport:", ((Date.now() - t0) / 1000).toFixed(1) + " s", msg.replace(/\s+/g, " ").slice(0, 200));
  const out = fs.readdirSync(H.OUT).filter(f => f.endsWith(".mp4")).map(f => H.OUT + "/" + f).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  c.ok(out && Date.now() - fs.statSync(out).mtimeMs < 300000, "plik MP4 powstał", out);
  if (out) {
    const pr = JSON.parse(cp.execFileSync(process.env.FFPROBE || "ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=width,height,nb_read_frames", "-of", "json", out]).toString()).streams[0];
    c.ok(pr.width === 854 && pr.height === 480 && +pr.nb_read_frames === 60, "MP4: 854×480, 60 klatek (2 s × 30)", pr);
    // klatki z Visualizera: obraz się zmienia w czasie i nie jest czarny
    const stats = [10, 30, 50].map(n => { const b = cp.execFileSync(H.FF, ["-v", "error", "-i", out, "-vf", `select=eq(n\\,${n}),scale=64:36,format=gray`, "-frames:v", "1", "-f", "rawvideo", "-"]); let s = 0; for (const x of b) s += x; return { mean: s / b.length, b }; });
    const diff = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]); return d / a.length; };
    c.ok(stats.some(x => x.mean > 3), "klatki eksportu nie są czarne", stats.map(x => x.mean.toFixed(1)));
    c.ok(diff(stats[0].b, stats[1].b) > 0.5 || diff(stats[1].b, stats[2].b) > 0.5, "obraz Visualizera zmienia się w czasie", [diff(stats[0].b, stats[1].b).toFixed(2), diff(stats[1].b, stats[2].b).toFixed(2)]);
    cp.execFileSync(H.FF, ["-v", "error", "-y", "-i", out, "-vf", "select=eq(n\\,30)", "-frames:v", "1", H.OUT + "/vz_export_f30.png"]);
  }
  const sess = await ve.evaluate(() => [...VE.VZ.sess.keys()].filter(k => k.startsWith("ex:")).length);
  c.ok(sess === 0, "po eksporcie sesje silnika eksportu są sprzątnięte", sess);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
