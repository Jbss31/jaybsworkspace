// 2026-11-15 (seria F): kopiuj / wklej wygląd, presety efektów, ostatnie projekty.
const H = require("./harness");
(async () => {
  const c = H.checker("t_styl"); const s = await H.launch(); const ve = s.ve, P = s.page;
  await ve.evaluate(() => { try { localStorage.removeItem("ve.fxPresets"); localStorage.removeItem("ve.recent"); } catch { } });
  await H.importMedia(ve, ["k1.webm", "k2.webm"]);
  // trzy klipy wideo po kolei + dwa napisy
  const ids = await ve.evaluate(async () => {
    const A = [...VE.assets.values()]; await VE.opAddAsset(A[0].id, 0, null, true); await VE.opAddAsset(A[1].id, 7, null, true); await VE.opAddAsset(A[0].id, 14, null, true);
    const v = VE.proj.clips.filter(c => c.k === "video").sort((a, b) => a.s - b.s); v[2].d = 1.5;
    const tv = VE.proj.tracks.filter(t => t.k === "v").map(t => t.id);
    const t1 = VE.mkText(tv[1] || VE.newTrack("v").id, 0, 3), t2 = VE.mkText(t1.tr, 4, 3); t2.txt = "DRUGI"; VE.proj.clips.push(t1, t2);
    // źródło wyglądu: klip 1
    const a = v[0]; Object.assign(a.tf, { x: .3, y: .7, sc: .5, rot: 12, alpha: .8, cl: .1 }); Object.assign(a.cc, { bri: 20, sat: -40 });
    const D = VEFX.FXD, k = Object.keys(D).filter(x => x !== "fade")[0], p = {}; (D[k].ps || []).forEach(q => p[q[0]] = q[5]); if (D[k].sel) p[D[k].sel[0]] = 0;
    a.fx.push({ type: k, amt: .6, col: D[k].col || "#ffffff", p });
    a.kf.sc = [{ t: 0, v: .5, e: "l" }, { t: 1, v: .9, e: "l" }, { t: 4, v: .4, e: "l" }]; a.kf.fa0 = [{ t: 0, v: 0, e: "l" }, { t: 1, v: 1, e: "l" }]; a.kf.vol = [{ t: 0, v: 1, e: "l" }, { t: 1, v: .2, e: "l" }];
    Object.assign(t1, { font: "Georgia", size: .2, col: "#ff0000", style: "outline", anim: "none", x: .2, y: .3 });
    VE.commit("t"); return { v: v.map(c => c.id), t: [t1.id, t2.id], fx: k };
  });
  // 1. kopiuj wygląd z klipu 1, wklej wszystko na klipy 2 i 3
  const r1 = await ve.evaluate(ids => {
    VE.select([ids.v[0]]); const ok = VE.opCopyLook(); VE.select([ids.v[1], ids.v[2]]); const n = VE.pasteLook();
    const g = id => { const c = VE.clipById(id); return { tf: c.tf, cc: c.cc, fx: c.fx.map(f => [f.type, f.amt]), kf: Object.fromEntries(Object.entries(c.kf).map(([k, a]) => [k, a.map(q => q.t)])), d: c.d, a: c.a, txt: c.txt }; };
    return { ok, n, a: g(ids.v[0]), b: g(ids.v[1]), c3: g(ids.v[2]) };
  }, ids);
  c.ok(r1.ok && r1.n === 2 && r1.b.tf.x === .3 && r1.b.tf.sc === .5 && r1.b.tf.rot === 12 && r1.b.tf.cl === .1 && r1.b.cc.bri === 20 && r1.b.cc.sat === -40 && r1.b.fx.length === 1 && r1.b.fx[0][0] === ids.fx && r1.b.fx[0][1] === .6, "wklej wygląd: położenie, kadr, kolory i efekty z klipu 1 na dwa zaznaczone klipy", r1.b);
  c.ok(JSON.stringify(r1.b.kf.sc) === "[0,1,4]" && JSON.stringify(r1.b.kf.fa0) === "[0,1]" && !r1.b.kf.vol, "klatki kluczowe wyglądu idą razem z nim; głośność nie jest wyglądem", r1.b.kf);
  c.ok(JSON.stringify(r1.c3.kf.sc) === "[0,1]" && r1.c3.d === 1.5, "krótszy klip: klatki kluczowe za jego końcem są pomijane; długość klipu bez zmian", r1.c3);
  // jedno cofnięcie
  const u = await ve.evaluate(ids => { VE.undo(); const c = VE.clipById(ids.v[1]); return { x: c.tf.x, fx: c.fx.length, kf: Object.keys(c.kf).length }; }, ids);
  c.ok(u.x === .5 && u.fx === 0 && u.kf === 0, "Ctrl+Z cofa wklejenie wyglądu na wszystkich klipach naraz", u);
  // 2. okno „Wklej wygląd”: tylko kolory
  await ve.evaluate(ids => { VE.select([ids.v[1]]); VE.opPasteLook(); }, ids); await ve.waitForSelector(".ovl input[data-part]");
  const parts = await ve.evaluate(() => [...document.querySelectorAll(".ovl input[data-part]")].map(x => x.dataset.part));
  await ve.uncheck('.ovl input[data-part="tf"]'); await ve.uncheck('.ovl input[data-part="fx"]');
  await ve.locator(".ovl .mbox button", { hasText: /^Wklej$/ }).click(); await P.waitForTimeout(150);
  const r2 = await ve.evaluate(ids => { const c = VE.clipById(ids.v[1]); return { x: c.tf.x, bri: c.cc.bri, fx: c.fx.length }; }, ids);
  c.ok(parts.join() === "tf,cc,fx" && r2.x === .5 && r2.bri === 20 && r2.fx === 0, "okno „Wklej wygląd”: wybór części — wklejone same kolory", { parts, r2 });
  // 3. napisy: wygląd napisu bez zmiany treści; wygląd wideo nie wkleja się na napis
  const r3 = await ve.evaluate(ids => {
    VE.select([ids.t[1]]); const n0 = VE.pasteLook();           // w schowku wygląd wideo
    VE.select([ids.t[0]]); VE.opCopyLook(); VE.select([ids.t[1], ids.v[2]]); const n = VE.pasteLook(["look"]);
    const t = VE.clipById(ids.t[1]); return { n0, n, font: t.font, size: t.size, col: t.col, style: t.style, txt: t.txt, x: t.x };
  }, ids);
  c.ok(r3.n0 === 0 && r3.n === 1 && r3.font === "Georgia" && r3.size === .2 && r3.col === "#ff0000" && r3.style === "outline" && r3.txt === "DRUGI" && r3.x === .5, "napisy: czcionka, rozmiar, kolory i styl — treść i (tu) położenie bez zmian; wygląd wideo nie trafia na napis", r3);
  // menu pod prawym przyciskiem
  const menu = await ve.evaluate(ids => { VE.showCtx(300, 300, { c: VE.clipById(ids.v[0]), k: "clip" }, 0); const t = [...document.querySelectorAll("#ctx button")].map(b => b.textContent); VE.hideCtx(); return t; }, ids);
  c.ok(menu.some(t => /^Kopiuj wygląd/.test(t)) && menu.some(t => /^Wklej wygląd/.test(t)), "menu klipu: „Kopiuj wygląd” i „Wklej wygląd…”", menu);
  // 4. presety efektów: zapis z okna, lista, dodanie do innego klipu, usunięcie
  await ve.evaluate(ids => { VE.select([ids.v[0]]); VE.inspect(); }, ids); await P.waitForTimeout(150);
  await ve.evaluate(() => { const b = [...document.querySelectorAll("#insp .ih")].find(h => /^Efekty klipu/.test(h.textContent.trim())); const f = document.getElementById("fxpre"); if (b && (!f || f.offsetParent === null)) b.click(); }); await P.waitForTimeout(150);
  await ve.selectOption("#fxpre", "save"); await ve.waitForSelector("#fxprn"); await ve.fill("#fxprn", "Mój look");
  await ve.locator(".ovl .mbox button", { hasText: /^Zapisz$/ }).click(); await P.waitForTimeout(200);
  const pr = await ve.evaluate(() => ({ list: VE.fxPresets().map(p => [p.name, p.fx.length, !!p.cc]), opts: [...document.querySelectorAll("#fxpre option")].map(o => o.textContent) }));
  c.ok(pr.list.length === 1 && pr.list[0][0] === "Mój look" && pr.list[0][1] === 1 && pr.list[0][2] && pr.opts.some(t => /Mój look \(1 \+ kolory\)/.test(t)), "preset zapisany z okna (efekty + kolory) i widoczny na liście", pr);
  const ap = await ve.evaluate(ids => { const c = VE.clipById(ids.v[2]); c.fx = []; c.cc = VE.CC0(); VE.select([ids.v[2]]); const n = VE.fxPresetApply([c], "Mój look"); const n2 = VE.fxPresetApply([c], "Mój look"); return { n, n2, fx: c.fx.map(f => [f.type, f.amt]), bri: c.cc.bri, txt: VE.fxPresetApply([VE.clipById(ids.t[0])], "Mój look") }; }, ids);
  c.ok(ap.n === 1 && ap.fx.length === 2 && ap.fx[0][0] === ids.fx && ap.fx[0][1] === .6 && ap.bri === 20 && ap.txt === 0, "preset dopisuje efekty do klipu i ustawia kolory; nie działa na napisy", ap);
  const bad = await ve.evaluate(ids => { localStorage.setItem("ve.fxPresets", JSON.stringify([{ name: "Zły", fx: [{ type: "nie-ma-takiego", amt: 5 }, { type: ids.fx, amt: 99, col: "x", p: { zzz: 1 } }], cc: { bri: 9999, hue: "abc" } }, "śmieć", { name: 5 }])); const c = VE.clipById(ids.v[1]); c.fx = []; const n = VE.fxPresetApply([c], "Zły"); return { n, fx: c.fx.map(f => [f.type, f.amt, f.col]), bri: c.cc.bri, list: VE.fxPresets().length }; }, ids);
  c.ok(bad.n === 1 && bad.list === 1 && bad.fx.length === 1 && bad.fx[0][0] === ids.fx && bad.fx[0][1] === 1 && /^#[0-9a-f]{6}$/i.test(bad.fx[0][2]) && bad.bri === 100, "uszkodzony zapis presetów: nieznane efekty pominięte, wartości sprowadzone do zakresu", bad);
  const del = await ve.evaluate(() => { VE.fxPresetSave(VE.proj.clips.find(c => c.k === "video"), "A"); VE.fxPresetDelete("Zły"); return VE.fxPresets().map(p => p.name); });
  c.ok(del.join() === "A", "usuwanie presetu", del);
  // 5. ostatnie projekty: zapis dopisuje, lista w oknie „Nowy projekt”, otwarcie przywraca projekt
  const dl = H.MODE === "electron" ? null : P.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await ve.evaluate(() => { VE.proj.name = "Bit numer 1"; VE.saveProject(); }); if (dl) { const d = await dl; if (d) await d.cancel().catch(() => { }); }
  await P.waitForTimeout(200);
  const rc = await ve.evaluate(() => { const n0 = VE.proj.clips.length; const a = VE.recents().map(r => [r.name, r.n]); VE.newProj(1280, 720, 30, "Pusty"); return { a, n0, now: VE.proj.clips.length }; });
  c.ok(rc.a.length === 1 && rc.a[0][0] === "Bit numer 1" && rc.a[0][1] === rc.n0 && rc.now === 0, "zapis projektu dopisuje go do „Ostatnich projektów”", rc);
  await ve.click("#bnew"); await ve.waitForSelector("#nrec");
  const opt = await ve.evaluate(() => [...document.querySelectorAll("#nrec option")].map(o => o.textContent));
  await ve.selectOption("#nrec", "0"); await ve.locator(".ovl .mbox button", { hasText: "Otwórz ostatni" }).click(); await P.waitForTimeout(500);
  const ot = await ve.evaluate(() => ({ name: VE.proj.name, n: VE.proj.clips.length, assets: VE.assets.size, ovl: !!document.querySelector(".ovl") }));
  c.ok(opt.length === 2 && /^Bit numer 1 · \d\d\.\d\d\.\d{4} \d\d:\d\d · \d+×\d+ · \d+:\d\d$/.test(opt[1]) && ot.name === "Bit numer 1" && ot.n === rc.n0 && !ot.ovl, "okno „Nowy projekt”: lista z datą i długością; „Otwórz ostatni” wczytuje projekt", { opt, ot });
  const lim = await ve.evaluate(() => { const cur = VE.proj.name; for (let i = 0; i < 12; i++) { VE.proj.name = "P" + i; VE.recentAdd(); } VE.proj.name = "P11"; VE.recentAdd(); VE.proj.name = cur; const a = VE.recents(); return { n: a.length, first: a[0].name, dup: a.filter(r => r.name === "P11").length }; });
  c.ok(lim.n === 8 && lim.first === "P11" && lim.dup === 1, "lista trzyma 8 ostatnich, bez powtórzeń tej samej nazwy", lim);
  await ve.evaluate(() => { try { localStorage.removeItem("ve.fxPresets"); localStorage.removeItem("ve.recent"); } catch { } });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
