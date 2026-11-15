// 2026-11-15 (seria E): pasek postępu utworu + licznik czasu ({czas} / {długość} / {pozostało}).
const H = require("./harness");
(async () => {
  const c = H.checker("t_postep"); const s = await H.launch(); const ve = s.ve, P = s.page;
  // pusty projekt: przycisk nic nie dodaje
  await ve.click("#bprog"); await P.waitForTimeout(150);
  c.ok(await ve.evaluate(() => VE.proj.clips.length === 0), "pusty projekt: „Postęp” niczego nie dodaje (jest komunikat)", null);
  await H.importMedia(ve, ["beat.wav"]);
  await ve.evaluate(async () => { const a = [...VE.assets.values()][0]; await VE.opAddAsset(a.id, 0, null, true); VE.proj.w = 1280; VE.proj.h = 720; VE.commit("t"); });
  await ve.click("#bprog"); await P.waitForTimeout(200);
  const a = await ve.evaluate(() => { const b = VE.proj.clips.find(c => c.bar), t = VE.proj.clips.find(c => c.k === "text"), au = VE.proj.clips.find(c => c.k === "audio"); return { bar: b && { k: b.k, s: b.s, d: b.d, bar: b.bar, tr: b.tr }, txt: t && { txt: t.txt, s: t.s, d: t.d, tr: t.tr }, d: au.d, sel: [...VE.sel].length, tracks: VE.proj.tracks.filter(t => t.k === "v").length }; });
  c.ok(a.bar && a.bar.k === "solid" && a.bar.s === 0 && Math.abs(a.bar.d - a.d) < 1e-6 && a.txt && a.txt.txt === "{czas} / {długość}" && a.bar.tr !== a.txt.tr, "„Postęp” dodaje pasek i licznik na całą długość utworu, na dwóch ścieżkach", a);
  // rysunek: w 1/4 utworu wypełnione ok. 25% szerokości paska (margines 3%)
  const mierz = t => ve.evaluate(async t => {
    VE.seek(t); VE.rerender(); await new Promise(r => setTimeout(r, 120));
    const W = 1280, Hh = 720, cv = document.createElement("canvas"); cv.width = W; cv.height = Hh; const g = cv.getContext("2d"); VE.R.render(g, t, W, Hh);
    const b = VE.proj.clips.find(c => c.bar), y = Math.round(b.bar.y * Hh), row = g.getImageData(0, y, W, 1).data; const hex = b.col, R = parseInt(hex.slice(1, 3), 16), G = parseInt(hex.slice(3, 5), 16), B = parseInt(hex.slice(5, 7), 16);
    let fill = 0, track = 0; for (let x = 0; x < W; x++) { const r = row[x * 4], gg = row[x * 4 + 1], bb = row[x * 4 + 2]; if (Math.abs(r - R) + Math.abs(gg - G) + Math.abs(bb - B) < 24) fill++; else if (r + gg + bb > 90) track++; }
    return { fill, track, top: [...g.getImageData(W / 2, 100, 1, 1).data].slice(0, 3) };
  }, t);
  const d = a.d, m0 = await mierz(0), m1 = await mierz(d / 4), m2 = await mierz(d * .75), m3 = await mierz(d - .02);
  const full = 1280 * .94;
  c.ok(Math.abs(m1.fill - full * .25) < 14 && Math.abs(m2.fill - full * .75) < 14 && m3.fill > full - 12 && m0.fill < 16, "wypełnienie paska rośnie z czasem utworu: 25% → 75% → 100%", { m0, m1, m2, m3, full });
  c.ok(m1.track > full * .6 && m1.top.every(v => v < 12), "widać tor paska (jaśniejszy, półprzezroczysty); reszta kadru nie jest zakryta", m1);
  // pola czasu
  const tok = await ve.evaluate(d => ({ a: VE.fillTokens("{czas} / {długość}", null, 65.4), b: VE.fillTokens("{pozostało}", null, 2), c: VE.fillTokens("{czas}", null, -5), e: VE.fillTokens("{CZAS} {dlugosc}", null, d + 30), f: VE.fillTokens("{czas} {tytuł}", null, 3) }), d);
  const mss = x => Math.floor(x / 60) + ":" + String(Math.floor(x) % 60).padStart(2, "0");
  c.ok(tok.a === mss(Math.min(d, 65.4)) + " / " + mss(d) && tok.b === "-" + mss(Math.ceil(d - 2)) && tok.c === "0:00" && tok.e === mss(d) + " " + mss(d), "pola {czas} {długość} {pozostało}: minuty:sekundy, w granicach utworu", { tok, d });
  // bit oznaczony i przesunięty: zakres paska = bit
  const r = await ve.evaluate(() => { const au = VE.proj.clips.find(c => c.k === "audio"); au.beat = true; au.s = 2; au.d = 4; const b = VE.proj.clips.find(c => c.bar); const r1 = VE.progRange(b); b.bar.ref = "clip"; const r2 = VE.progRange(b); b.bar.ref = "auto"; au.s = 0; au.d = b.d; return { r1, r2, bd: b.d }; });
  c.ok(r.r1[0] === 2 && r.r1[1] === 6 && r.r2[0] === 0 && Math.abs(r.r2[1] - r.bd) < 1e-6, "zakres: klip oznaczony „Bit” albo długość samego paska", r);
  // inspektor + zapis / odczyt
  const bid = await ve.evaluate(() => { const b = VE.proj.clips.find(c => c.bar); VE.select([b.id]); VE.inspect(); return b.id; }); await P.waitForTimeout(150);
  const ins = await ve.evaluate(() => [...document.querySelectorAll("#insp .ih")].map(h => h.textContent.trim()));
  c.ok(ins.some(t => /^Pasek postępu/.test(t)) && !ins.some(t => /^Kolor tła/.test(t)), "inspektor: sekcja „Pasek postępu” (zakres, położenie, grubość, margines, kolory)", ins);
  const rt = await ve.evaluate(bid => { const b = VE.proj.clips.find(c => c.id === bid); b.bar.h = .05; b.bar.bg = "#112233"; const wrap = pr => ({ type: "jaybs-video-editor", project: pr, assets: [] }); const cp = () => JSON.parse(JSON.stringify(VE.proj)); const only = pr => { pr.clips = pr.clips.filter(c => c.bar); return pr; };
    const p2 = VE.sanitize(wrap(only(cp()))); const q = p2.clips.find(c => c.bar);
    const bp = only(cp()); bp.clips[0].bar = { y: 9, h: "x", m: -1, bg: "red", bga: 5, ref: "zły" }; const bad = VE.sanitize(wrap(bp)).clips[0]; return { q: q && q.bar, bad: bad && bad.bar }; }, bid);
  c.ok(rt.q && rt.q.h === .05 && rt.q.bg === "#112233" && rt.bad && rt.bad.y === 1 && rt.bad.h === .012 && rt.bad.m === 0 && rt.bad.bg === "#ffffff" && rt.bad.bga === 1 && rt.bad.ref === "auto", "zapis / odczyt projektu zachowuje pasek; błędne wartości są poprawiane", rt);
  await ve.evaluate(d => { VE.seek(d * .6); VE.rerender(); }, d); await P.waitForTimeout(300);
  await P.screenshot({ path: require("path").join(H.OUT, "postep.png") });
  // cofnięcie usuwa oba klipy
  const u = await ve.evaluate(() => { VE.undo(); const n1 = VE.proj.clips.filter(c => c.bar).length; VE.undo(); VE.undo(); return { n1, n: VE.proj.clips.filter(c => c.bar || c.k === "text").length }; });
  c.ok(u.n === 0, "Ctrl+Z usuwa pasek i licznik", u);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
