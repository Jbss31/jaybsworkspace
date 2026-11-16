// Seria UI, etapy 2-4 (2026-11-07): czytelna oś czasu, układ okna, Inspektor. Prawdziwa mysz tam, gdzie to ma znaczenie.
const H = require("./harness"), N = require("./narzedzia"), path = require("path");
(async () => {
  const c = H.checker("t_ui2"); const s = await H.launch(); const ve = s.ve, P = s.page; const shots = [];
  await P.setViewportSize({ width: 1600, height: 900 }); const wait = ms => P.waitForTimeout(ms || 150);
  await H.importMedia(ve, ["clip.webm", "beat.wav"]);
  await ve.waitForFunction(() => [...VE.assets.values()].every(a => a.state === "ready" && (a.kind !== "audio" || a.an)), null, { timeout: 60000 }).catch(() => { });
  const id = await ve.evaluate(async () => {
    const A = [...VE.assets.values()], v = A.find(a => a.kind === "video"), b = A.find(a => a.kind === "audio");
    VE.proj.clips = []; await VE.opAddAsset(v.id, 0, null, true); await VE.opAddAsset(b.id, 0, null, true);
    const c = VE.proj.clips.find(q => q.k === "video"); VE.select([c.id]); VE.zoomFit(); VE.rebuildBeats(); VE.redraw(); return c.id;
  });
  await ve.waitForFunction(() => VE.grid && VE.grid.length > 2, null, { timeout: 20000 }).catch(() => { });
  // --- etap 2: siatka tylko z bitu, gdy jest plik audio z tempem
  const g = await ve.evaluate(() => { const b = VE.proj.clips.find(q => q.k === "audio" && VE.asset(q).kind === "audio"), bt = new Set(VE.gridTimes(b).map(q => q.t.toFixed(4))); return { klipy: VE.proj.clips.map(q => q.k + ":" + VE.asset(q).kind + ":" + !!(VE.asset(q).an && VE.asset(q).an.gridP)), n: VE.grid.length, zBitu: VE.grid.every(q => bt.has(q.t.toFixed(4))), info: VE.gridInfo }; });
  c.ok(g.n > 2 && g.zBitu && g.info && g.info.bpm > 0, "siatka tempa tylko z pliku audio (bez drugiej siatki z dźwięku filmu); tempo w pasku stanu", g);
  // tryb beatów: przycisk obok „Beaty” przełącza linijka / pod klipami (zapamiętany), „Beaty” nadal włącza / wyłącza
  const m0 = await ve.evaluate(() => VE.TL.beatMode); await ve.click("#bbeatm"); const m1 = await ve.evaluate(() => [VE.TL.beatMode, localStorage.getItem("ve.beatmode"), document.getElementById("bbeatm").textContent]); await ve.click("#bbeatm");
  c.ok(m0 === "ruler" && m1[0] === "tracks" && m1[1] === "tracks" && /pod klipami/.test(m1[2]), "beaty: domyślnie na linijce, przycisk przełącza na „pod klipami” (zapamiętane)", { m0, m1 });
  // motywy jednobarwne: klipy w odcieniach motywu
  const mono = []; const names = await P.evaluate(() => JTHEMES.names);
  for (let i = 0; i < names.length; i++) { await P.evaluate(i => applyTheme(i), i); await wait(60); mono.push(await ve.evaluate(() => { VE.redraw(); return VE.TL.isMono(); })); }
  const exp = names.map(n => /Game Boy|Terminal|Amber/.test(n));
  c.ok(mono.every((m, i) => m === exp[i]), "motywy jednobarwne rozpoznane (Terminal, Game Boy, Amber CRT) - klipy w ich odcieniach", names.filter((n, i) => mono[i]));
  await P.evaluate(() => applyTheme(0)); await wait(100);
  // wysokość ścieżek S/M/L/A
  const hs = {}; for (const m of ["L", "S", "M", "A"]) { await ve.click("#bh" + m); await wait(80); hs[m] = await ve.evaluate(() => [VE.TL.hv, VE.TL.ha, VE.TL.hMode]); }
  c.ok(hs.L[0] === 76 && hs.S[0] === 30 && hs.M[0] === 48 && hs.A[2] === "auto" && hs.A[0] >= 34, "wysokość ścieżek: L 76 / S 30 / M 48 px, A = dopasuj (min. 34 px)", hs);
  // pionowy pasek przewijania: dużo ścieżek + przeciągnięcie
  await ve.evaluate(() => { for (let i = 0; i < 6; i++) VE.proj.tracks.unshift({ id: "tx" + i, k: "v", n: "Video X" + i, mute: false, hide: false, lock: false }); VE.TL.setHMode("M"); VE.redraw(); });
  await wait(150); const tl = await H.box(ve, "#tl"); const vb = await ve.evaluate(() => VE.TL.vsb());
  c.ok(!!vb && vb.w >= 8, "dużo ścieżek: widoczny pionowy pasek przewijania (≥ 8 px)", vb);
  if (vb) { await P.mouse.move(tl.x + vb.x + 4, tl.y + vb.ty + 5); await P.mouse.down(); await P.mouse.move(tl.x + vb.x + 4, tl.y + vb.ty + 60, { steps: 5 }); await P.mouse.up(); }
  const y0 = await ve.evaluate(() => VE.TL.y0); c.ok(y0 > 20, "przeciągnięcie paska przewija ścieżki w pionie", y0);
  await shot("duzo_sciezek");
  await ve.evaluate(() => { VE.proj.tracks = VE.proj.tracks.filter(t => !/^tx/.test(t.id)); VE.TL.y0 = 0; VE.TL.setHMode("auto"); VE.redraw(); }); await wait(250);
  // przyciski w nagłówku ścieżki (nowe położenie) - prawdziwa mysz
  const hb = await ve.evaluate(() => { const r = VE.TL.rows.find(q => !q.sub && q.tr.k === "v"); const b = VE.TL.headBtns(r); return { x: b.x[0] + b.bw / 2, y: b.by + b.bh / 2, id: r.tr.id }; });
  await P.mouse.click(tl.x + hb.x, tl.y + hb.y); await wait();
  const hid = await ve.evaluate(id => VE.trk(id).hide, hb.id); await P.mouse.click(tl.x + hb.x, tl.y + hb.y); await wait();
  c.ok(hid === true && await ve.evaluate(id => !VE.trk(id).hide, hb.id), "przycisk widoczności w nagłówku ścieżki działa (włącz / wyłącz)");
  // --- etap 3: pasek w jednym rzędzie, suwak powiększenia, układy okna, pasek stanu
  const bar = await ve.evaluate(() => { const b = document.getElementById("bar"); return { h: b.offsetHeight, w: b.scrollWidth <= b.clientWidth + 1 }; });
  c.ok(bar.h < 60, "1600 px: pasek narzędzi w jednym rzędzie (grupy PLIK / DODAJ / EDYCJA / WIDOK)", bar);
  const pps0 = await ve.evaluate(() => VE.TL.pps); await ve.locator("#bzsl").fill("950"); await wait(); const pps1 = await ve.evaluate(() => VE.TL.pps);
  c.ok(pps1 > pps0 * 1.5, "suwak powiększenia na pasku osi czasu", { pps0, pps1 });
  await ve.click("#bzfit"); await ve.click("#blay1"); await wait(200); const t1 = await ve.evaluate(() => [document.getElementById("tlwrap").offsetHeight, innerHeight, localStorage.getItem("ve.tlh")]);
  await ve.click("#blay2"); await wait(200); const t2 = await ve.evaluate(() => document.getElementById("tlwrap").offsetHeight);
  c.ok(t1[0] > t1[1] * .45 && t2 < 260 && +t1[2] > 0, "układy okna: duża oś czasu / duży podgląd (wysokość zapamiętana)", { duza: t1, mala: t2 });
  await ve.click("#blay1"); await wait(150);
  await ve.evaluate(id => VE.select([id]), id); await wait(400);
  const st = await ve.evaluate(() => ["st1", "st2", "st3"].map(i => document.getElementById(i).textContent));
  c.ok(/1 klip zaznaczony/.test(st[0]) && /Snap: /.test(st[1]) && /BPM/.test(st[2]), "pasek stanu: zaznaczenie, przyciąganie / beaty, tempo", st);
  // --- etap 4: Inspektor - podsumowania sekcji, karty efektów (wł./wył., kolejność)
  await ve.evaluate(id => { const c = VE.clipById(id); c.fx = []; c.kf.sc = [{ t: 0, v: 1, e: "s" }, { t: 1, v: 1.2, e: "s" }]; VE.commit("t"); VE.inspect(); }, id); await wait();
  const sums = await ve.evaluate(() => Object.fromEntries([...document.querySelectorAll("#insp .ih")].map(h => { const sm = h.querySelector(".sum"); return [h.textContent.replace(sm ? sm.textContent : "", "").trim(), sm ? sm.textContent : ""]; })));
  // sekcja „Dźwięk” tylko, gdy film ma ścieżkę dźwięku (w programie: odczyt ffmpeg; clip.webm jej nie ma - w Chromium harness dawniej zgłaszał, że ma)
  const hasA = await ve.evaluate(id => !!VE.asset(VE.clipById(id)).hasA, id);
  c.ok(sums.Tempo === "1×" && /◆ Skala/.test(sums.Transformacja || "") && (hasA ? /100 %/.test(sums["Dźwięk"] || "") : !("Dźwięk" in sums)), "nagłówki sekcji z podsumowaniem (Tempo 1×, Transformacja ◆ Skala, Dźwięk 100 % - gdy film ma dźwięk)", { hasA, sums });
  await ve.evaluate(id => { const c = VE.clipById(id), K = Object.keys(VEFX.FXD).filter(k => k !== "fade"); c.fx.push({ type: K[0], amt: .5, col: "#ffffff", p: {} }, { type: K[1], amt: .8, col: "#ffffff", p: {} }); c.kf.fa1 = [{ t: 0, v: .2, e: "l" }, { t: 1, v: .9, e: "l" }]; VE.commit("fx"); VE.secOpen["sec:Efekty klipu"] = true; VE.inspect(); }, id); await wait();
  await ve.locator("#insp .fxcard input[type=checkbox]").first().uncheck(); await wait();
  const off = await ve.evaluate(id => { const c = VE.clipById(id); return { off: c.fx.map(f => !!f.off), sum: [...document.querySelectorAll("#insp .ih")].find(h => /Efekty klipu/.test(h.textContent)).querySelector(".sum").textContent, zapis: VE.sanitize(JSON.parse(JSON.stringify(VE.wrap()))).clips.find(q => q.id === id).fx.map(f => !!f.off) }; }, id);
  c.ok(off.off.join() === "true,false" && off.sum === "1 / 2" && off.zapis.join() === "true,false", "karta efektu: wyłączenie (bez usuwania, zapisane w projekcie), nagłówek „1 / 2”", off);
  const t0 = await ve.evaluate(id => VE.clipById(id).fx.map(f => f.type), id);
  await ve.locator("#insp .fxcard >> nth=1").locator("button", { hasText: "▴" }).click(); await wait();
  const sw = await ve.evaluate(id => { const c = VE.clipById(id); return { t: c.fx.map(f => f.type), fa0: (c.kf.fa0 || []).length, fa1: (c.kf.fa1 || []).length }; }, id);
  c.ok(sw.t[0] === t0[1] && sw.t[1] === t0[0] && sw.fa0 === 2 && sw.fa1 === 0, "▴: efekty zamienione kolejnością razem z klatkami siły", { t0, sw });
  await shot("inspektor"); await ve.evaluate(() => { JI18N.setLang("en"); VE.inspect(); }); await wait(300); await shot("en"); await ve.evaluate(() => JI18N.setLang("pl"));

  async function shot(n) { const f = path.join(H.OUT, "ui2_" + n + ".png"); await P.screenshot({ path: f }); shots.push({ file: f, label: n }); }
  const dir = N.raportDir("ui2"); await N.arkusz(shots, path.join(dir, "zrzuty.png"), 2, 800); console.log("  raport:", dir);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
