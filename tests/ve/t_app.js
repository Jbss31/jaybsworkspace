// Test PRAWDZIWEJ aplikacji (Electron 33 w środowisku Claude, Playwright _electron, xvfb-run): main.js + preload.js + hub + Video Editor.
// Okna zapisu i pobierania są podmienione (zapis do katalogu wyników testów). Pomijany, gdy brak Electrona.
// Uruchamianie: bash tests/ve/run.sh t_app
const H = require("./harness"), N = require("./narzedzia"), fs = require("fs"), path = require("path"), os = require("os");
(async () => {
  const c = H.checker("t_app");
  if (!N.maElectron()) { console.log("  ℹ brak Electrona w środowisku testowym (" + N.ELECTRON + ") - test pominięty"); c.done([]); return; }
  const a = await N.launchApp({ lang: "pl" }); const P = a.page; const shots = [];
  const shot = async n => { const f = path.join(H.OUT, "app_" + n + ".png"); await P.screenshot({ path: f }); shots.push({ file: f, label: n }); return f; };
  try {
    const v = await a.app.evaluate(() => ({ e: process.versions.electron, c: process.versions.chrome }));
    console.log("  Electron", v.e, "· Chromium", v.c);
    c.ok(/^33\./.test(v.e), "Electron 33 (jak w package.json)", v);
    c.ok(await P.title() === "Jaybs Workspace" && await P.locator("[data-open]").count() >= 7, "start: hub z kafelkami modułów");
    // otwarcie Video Editora z kafelka
    await P.click('[data-open="videoeditor"]');
    const ve = await N.veFrame(P);
    await ve.waitForSelector(".ovl .mbox", { timeout: 20000 });
    await ve.locator(".ovl .mbox button", { hasText: "Utwórz" }).click();
    await ve.waitForFunction(() => window.VE && !document.querySelector(".ovl"), null, { timeout: 10000 });
    c.ok(true, "Video Editor otwarty z huba, okno „Nowy projekt” → Utwórz");
    // pliki: Playwright nie podaje ścieżek ze znakami spoza ASCII - bit kopiowany pod prostą nazwą (treść ta sama)
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-app-"));
    const vid = N.wybierz("video", 2, { maxMB: 12, maxDur: 12, withAudio: true }).files;
    const bt = N.lokalne().beaty[0]; let beat = bt ? path.join(tmp, "bit_" + (bt.bpm || "x") + "bpm" + path.extname(bt.path)) : path.join(H.MEDIA, "beat.wav"); if (bt) fs.copyFileSync(bt.path, beat);
    const img = N.wybierz("image", 1).files;
    await ve.setInputFiles("#fin", [...vid, beat, ...img]);
    await ve.waitForFunction(n => { const x = [...VE.assets.values()]; return x.length >= n && x.every(q => q.state === "ready" || q.state === "err"); }, vid.length + 1 + img.length, { timeout: 180000 });
    const as = await ve.evaluate(() => [...VE.assets.values()].map(x => ({ n: x.name, st: x.state, path: !!x.path, kind: x.kind })));
    c.ok(as.every(x => x.st === "ready"), "import przez prawdziwe pole pliku: wszystkie gotowe", as);
    c.ok(as.every(x => x.path), "preload: program zna ścieżki plików (webUtils.getPathForFile) - potrzebne do dźwięku w eksporcie", as);
    // przeciągnięcie pierwszego pliku z panelu MEDIA na oś (prawdziwa mysz)
    // (lista MEDIA rysuje się po imporcie - czekamy na nią; jedna ponowna próba, gdy pierwsza trafi w przerysowanie listy)
    await ve.waitForFunction(n => document.querySelectorAll(".pit").length >= n, as.length, { timeout: 15000 }).catch(() => { }); await P.waitForTimeout(800);
    let nAfterDrag = 0;
    for (let proba = 0; proba < 2 && !nAfterDrag; proba++) {
      const src = await ve.locator(".pit").first().boundingBox(), tl = await ve.locator("#tl").boundingBox(); if (!src || !tl) { await P.waitForTimeout(800); continue; }
      await P.mouse.move(src.x + 20, src.y + 15); await P.mouse.down(); await P.mouse.move(tl.x + 200, tl.y + 60, { steps: 12 }); await P.mouse.move(tl.x + 210, tl.y + 62, { steps: 3 }); await P.mouse.up();
      await P.waitForTimeout(600); nAfterDrag = await ve.evaluate(() => VE.proj.clips.length);
    }
    c.ok(nAfterDrag >= 1, "przeciągnięcie z MEDIA na oś czasu dodaje klip", nAfterDrag);
    await ve.evaluate(async () => { const x = [...VE.assets.values()]; let t = VE.projDur(); for (const q of x.slice(1)) { const cl = await VE.opAddAsset(q.id, q.kind === "audio" ? 0 : t, null, true); if (q.kind !== "audio" && cl) t = cl[0].s + cl[0].d; } VE.zoomFit(); });
    if (!process.env.BEZ_BEATOW) { // BEZ_BEATOW=1: pominięcie (porównanie ze starszą wersją programu bez siatki beatów)
    // beaty na osi: siatka tempa widoczna w widoku całego projektu (wcześniej dopiero po mocnym przybliżeniu), przycisk „Beaty” ją ukrywa
    await ve.waitForFunction(() => VE.grid && VE.grid.length, null, { timeout: 60000 }).catch(() => { });
    await ve.evaluate(() => { VE.zoomFit(); VE.redraw(); }); await P.waitForTimeout(300);
    const bt1 = await ve.evaluate(() => ({ grid: (VE.grid || []).length, shown: (VE.TL.gridShown || []).length, pps: +VE.TL.pps.toFixed(1), every: VE.TL.gridEvery }));
    await ve.click("#bbeat"); await P.waitForTimeout(250); const bt2 = await ve.evaluate(() => (VE.TL.gridShown || []).length);
    await ve.click("#bbeat"); await P.waitForTimeout(250); const bt3 = await ve.evaluate(() => (VE.TL.gridShown || []).length);
    c.ok(bt1.grid > 0 && bt1.shown > 0 && bt2 === 0 && bt3 === bt1.shown, "beaty na osi widoczne w widoku całego projektu; przycisk „Beaty” ukrywa i pokazuje", { bt1, wył: bt2, wł: bt3 });
    await shot("beaty_caly_projekt");
    await ve.evaluate(() => { VE.TL.pps = 120; VE.TL.t0 = 2; VE.redraw(); }); await P.waitForTimeout(250);
    const bt4 = await ve.evaluate(() => ({ every: VE.TL.gridEvery, shown: VE.TL.gridShown.length })); await shot("beaty_przyblizone");
    c.ok(bt4.every === 1 && bt4.shown > 10, "po przybliżeniu widać każdy beat", bt4);
    // przesunięcie klipu z beatami prawdziwą myszą: beaty i siatka idą za klipem od razu po puszczeniu (wcześniej zostawały w starym miejscu)
    {
      await ve.evaluate(() => { VE.TL.pps = 40; VE.TL.t0 = 0; VE.redraw(); }); await P.waitForTimeout(250);
      const pr = await ve.evaluate(() => { const c = VE.proj.clips.find(q => q.k === "audio" && !q.mute && (VE.assets.get(q.a) || {}).an && VE.assets.get(q.a).an.gridP && VE.assets.get(q.a).kind === "audio"); if (!c) return null; const r = VE.TL.rows.find(q => q.tr && q.tr.id === c.tr); return r && { id: c.id, s: c.s, x: VE.TL.tx(c.s + Math.min(1, c.d / 2)), y: r.y + r.h / 2, g0: VE.grid[0].t, b0: VE.beats.length ? VE.beats[0] : null, n: VE.grid.length }; });
      const tlb = await ve.locator("#tl").boundingBox();
      if (pr && tlb) {
        await P.mouse.move(tlb.x + pr.x, tlb.y + pr.y); await P.mouse.down(); await P.mouse.move(tlb.x + pr.x + 200, tlb.y + pr.y, { steps: 15 }); await P.mouse.up(); await P.waitForTimeout(400);
        // linie siatki tego klipu (inne klipy z dźwiękiem też mają tempo): stare miejsca znikają, nowe są na osi
        const po = await ve.evaluate(([id, s0]) => { const c = VE.clipById(id), nowe = VE.gridTimes(c).slice(0, 8).map(q => q.t), dt = c.s - s0, stare = nowe.map(t => t - dt);
          const inne = VE.proj.clips.filter(q => q !== c).flatMap(q => VE.gridTimes(q).map(x => x.t)), jest = t => VE.grid.some(g => Math.abs(g.t - t) < 1e-3);
          return { s: c.s, dt, noweNaOsi: nowe.filter(jest).length, n: nowe.length, stareNaOsi: stare.filter(t => jest(t) && !inne.some(x => Math.abs(x - t) < 1e-3)).length }; }, [pr.id, pr.s]);
        c.ok(po.dt > 1 && po.n > 0 && po.noweNaOsi === po.n && po.stareNaOsi === 0, "po przesunięciu klipu myszą beaty i siatka przesuwają się razem z nim", { przed: pr, po });
        await shot("beaty_po_przesunieciu");
        await ve.evaluate(() => VE.undo()); await P.waitForTimeout(200);
        const cof = await ve.evaluate(id => { const c = VE.clipById(id), t = VE.gridTimes(c).slice(0, 8).map(q => q.t); return { s: c.s, ok: t.every(x => VE.grid.some(g => Math.abs(g.t - x) < 1e-3)) }; }, pr.id);
        c.ok(Math.abs(cof.s - pr.s) < 1e-6 && cof.ok, "cofnięcie przesunięcia przywraca beaty na miejsce", cof);
      } else c.ok(false, "przesunięcie klipu z beatami: nie znaleziono klipu audio z siatką", pr);
    }
    await ve.evaluate(() => { VE.zoomFit(); VE.redraw(); }); // widok jak przed tym krokiem (odtwarzanie dalej w tych samych warunkach co wcześniej)
    }
    await ve.click("#bviz2"); await P.waitForTimeout(300);
    const vz = await ve.evaluate(() => VE.proj.clips.filter(x => x.k === "viz2").map(x => ({ mix: x.vsrc === "mix", s: x.s, d: x.d, dur: VE.projDur() })));
    c.ok(vz.length === 1 && vz[0].mix && Math.abs(vz[0].d - vz[0].dur) < .05, "przycisk Visualizer+: jeden klip „miks” na całą oś", vz);
    await ve.evaluate(id => { const x = VE.proj.clips.find(q => q.k === "viz2"); x.vz.op = .7; x.vz.set = { mode: "radial" }; VE.commit("t"); }, null);
    // odtwarzanie spacją z klawiatury, tryb diagnostyczny Ctrl+Shift+D
    await ve.locator("#tl").click({ position: { x: 5, y: 5 } }); await ve.evaluate(() => VE.seek(0));
    await P.keyboard.press("Control+Shift+D"); await P.waitForTimeout(200);
    c.ok(await ve.evaluate(() => !!document.getElementById("diag") && !document.getElementById("diag").hidden), "Ctrl+Shift+D otwiera panel diagnostyki");
    await ve.evaluate(() => VE.diag.reset());
    await P.keyboard.press("Space");
    const lagi = []; for (let i = 0; i < 20; i++) { await P.waitForTimeout(250); const e = await ve.evaluate(() => VE.diag.data(1000).engines[0]); if (e && e.lag != null) lagi.push(e.lag); } // pomiar co 0,25 s przez 5 s
    const d = await ve.evaluate(() => VE.diag.data(5000)); await shot("odtwarzanie_diagnostyka");
    if (process.env.DBG) console.log("  zdarzenia:", JSON.stringify(await ve.evaluate(() => VE.diag.events().slice(-25))), JSON.stringify(await ve.evaluate(() => { const S = [...VE.VZ.sess.values()].map(s => ({ k: s.key, run: s.run && { start: s.run.start, count: s.run.count, got: s.run.got, err: s.run.err, limit: s.run.limit, t: Math.round(performance.now() - s.run.t0) }, audio: [...s.audio.keys()], err: s.err })); return S; })));
    await P.keyboard.press("Space"); await P.waitForTimeout(300);
    const pl = await ve.evaluate(() => [VE.isPlaying(), VE.tm]);
    console.log("  odtwarzanie (Electron):", JSON.stringify({ fps: d.frames.fps, avgDt: d.frames.avgDt, maxDt: d.frames.maxDt, silnik: d.engines.map(e => [e.state, e.fps, e.lag, e.restarts, e.errs]) }));
    c.ok(!pl[0] && pl[1] > 4, "Spacja: start i pauza odtwarzania", pl);
    c.ok(d.frames.avgDt > 0 && d.frames.avgDt < 60, "podgląd w Electronie płynny (średni odstęp klatek < 60 ms)", d.frames);
    // wolne środowisko testowe: silnik może przeskoczyć do przodu (zaprojektowane w etapie 23) - liczy się, że pokazuje klatki i bez błędów
    c.ok(d.engines.length === 1 && d.engines[0].errs === 0 && lagi.length >= 4 && lagi.slice().sort((a, b) => a - b)[lagi.length >> 1] < 4 && d.engines[0].restarts <= 2, "Visualizer+ w Electronie liczy klatki (bez błędów; opóźnienie obrazu, mediana pomiarów co 0,25 s, < 4 s - środowisko bez GPU)", { lagi, silnik: d.engines });
    const diagTxt = await ve.evaluate(() => document.querySelector("#diag pre").textContent);
    c.ok(/Klatki\/s/.test(diagTxt) && /Visualizer\+/.test(diagTxt) && /Dźwięk/.test(diagTxt) && /Pamięć/.test(diagTxt), "panel diagnostyki: kl./s, Visualizer+, dźwięk, pamięć", diagTxt.slice(0, 200));
    for (const f of fs.readdirSync(H.OUT)) if (/^jaybs-ve-diag-.*\.json$/.test(f) || f.endsWith(".jaybsv")) fs.unlinkSync(path.join(H.OUT, f));
    await ve.click("#diagsave"); await P.waitForTimeout(1500);
    const logs = fs.readdirSync(H.OUT).filter(f => /^jaybs-ve-diag-.*\.json$/.test(f));
    let log = null; try { log = JSON.parse(fs.readFileSync(path.join(H.OUT, logs[0]), "utf8")); } catch { }
    c.ok(log && log.kind === "diag-log" && log.project && log.events.length && log.frames.length, "„Zapisz log”: plik JSON z danymi, zdarzeniami, klatkami i projektem", logs);
    await P.keyboard.press("Control+Shift+D"); await P.waitForTimeout(150);
    c.ok(await ve.evaluate(() => document.getElementById("diag").hidden), "Ctrl+Shift+D zamyka panel");
    // cofnij / ponów z klawiatury
    const h0 = await ve.evaluate(() => [VE.hi, VE.proj.clips.length]);
    await P.keyboard.press("Control+z"); const h1 = await ve.evaluate(() => [VE.hi, VE.proj.clips.length]); await P.keyboard.press("Control+y"); const h2 = await ve.evaluate(() => [VE.hi, VE.proj.clips.length]);
    c.ok(h1[0] === h0[0] - 1 && h2[0] === h0[0] && h2[1] === h0[1], "Ctrl+Z / Ctrl+Y", [h0, h1, h2]);
    // zapis projektu Ctrl+S (pobieranie podmienione) i odczyt
    await P.keyboard.press("Control+s"); await P.waitForTimeout(1500);
    const pj = fs.readdirSync(H.OUT).filter(f => f.endsWith(".jaybsv"));
    let pjo = null; try { pjo = JSON.parse(fs.readFileSync(path.join(H.OUT, pj[0]), "utf8")); } catch { }
    c.ok(pjo && pjo.type === "jaybs-video-editor" && pjo.project.clips.length === h0[1] && pjo.project.assets.every(x => x.path), "Ctrl+S zapisuje projekt (.jaybsv ze ścieżkami plików)", pj);
    if (pj[0]) {
      await ve.evaluate(() => { VE.dirty = false; }); await ve.setInputFiles("#fproj", path.join(H.OUT, pj[0])); await P.waitForTimeout(1000);
      const ld = await ve.evaluate(() => ({ n: VE.proj.clips.length, off: [...VE.assets.values()].filter(x => x.offline).length }));
      c.ok(ld.n === h0[1], "odczyt zapisanego projektu", ld);
      await ve.setInputFiles("#fin", [...vid, beat, ...img]);
      await ve.waitForFunction(() => [...VE.assets.values()].every(x => !x.offline && x.state === "ready"), null, { timeout: 120000 }).catch(() => { });
      c.ok(await ve.evaluate(() => [...VE.assets.values()].every(x => !x.offline && x.state === "ready")), "wskazanie plików po odczycie");
    }
    // eksport MP4 i GIF przez prawdziwe okno eksportu i main.js (ffmpeg z systemu - w programie ffmpeg-static)
    const e1 = await N.eksport(ve, { fmt: "mp4", t0: 1, t1: 3, res: "480" });
    console.log("  eksport MP4:", e1.sek, "s ·", e1.msg.slice(0, 100));
    c.ok(e1.ok, "eksport MP4 2 s (Electron, main.js)", e1.msg);
    if (e1.file) { const x = N.analizaPliku(e1.file); c.ok(x.codec === "h264" && x.audio === "aac" && x.frames === 60 && x.frozenRun <= 3, "MP4: H.264 + dźwięk AAC, 60 klatek, bez zamrożeń", { codec: x.codec, audio: x.audio, frames: x.frames, frozenRun: x.frozenRun }); shots.push({ file: N.klatka(e1.file, 30, path.join(H.OUT, "app_mp4_k30.png")), label: "eksport MP4 klatka 30" }); }
    const e2 = await N.eksport(ve, { fmt: "gif", t0: 1, t1: 3, gw: "320", gf: 10 });
    c.ok(/Gotowe/.test(e2.msg) && e2.file, "eksport GIF 2 s (Electron)", e2.msg);
    const dl = await a.app.evaluate(() => globalThis.__dlg);
    c.ok(dl.filter(x => x[0] === "save").length >= 2 && dl.some(x => x[0] === "save" && /\.gif$/.test(x[1])), "okno zapisu wywołane dla MP4 i GIF (z rozszerzeniem .gif)", dl);
    // język i motyw z huba, F2
    await P.evaluate(() => JI18N.hub("en")); await P.waitForTimeout(400);
    const en = await ve.evaluate(() => [document.getElementById("bexp").textContent.trim(), document.getElementById("bimp").textContent.trim()]);
    c.ok(en[0] === "Export" && /Import/.test(en[1]), "język EN z huba: przyciski VE po angielsku", en);
    await shot("en");
    await P.evaluate(() => JI18N.hub("pl")); await P.waitForTimeout(300);
    const th0 = await ve.evaluate(() => document.body.dataset.theme); await ve.locator("#tl").click({ position: { x: 5, y: 5 } }); await P.keyboard.press("F8"); await P.waitForTimeout(300);
    const th1 = await ve.evaluate(() => document.body.dataset.theme);
    c.ok(th1 !== th0, "F8 w Video Editorze zmienia motyw (przez hub)", [th0, th1]);
    await P.keyboard.press("F2"); await P.waitForTimeout(400);
    c.ok(await P.evaluate(() => document.getElementById("t-hub").classList.contains("on")), "F2 wraca do huba");
    await shot("hub_po_F2");
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch (e) { c.ok(false, "wyjątek: " + (e && e.message || e)); try { await shot("wyjatek"); } catch { } }
  c.ok(!a.main.length, "proces główny bez błędów", a.main.slice(0, 5));
  const dir = N.raportDir("app"); await N.arkusz(shots, path.join(dir, "zrzuty.png"), 2, 720); console.log("  raport:", dir);
  c.done(a.errors); await a.close();
})().catch(e => { console.error(e); process.exit(2); });
