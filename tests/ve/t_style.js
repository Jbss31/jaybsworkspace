// 2026-11-15: gotowe style obrazu (jedno kliknięcie), panel boczny nie wraca na górę przy zaznaczaniu klipów, przeciąganie ścieżek myszą.
const H = require("./harness"), fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
(async () => {
  const c = H.checker("t_style");
  const D = path.join(os.tmpdir(), "jaybs-style"); fs.mkdirSync(D, { recursive: true });
  const foto = path.join(D, "foto.png");
  cp.execFileSync(H.FF, ["-v", "error", "-y", "-f", "lavfi", "-i", "gradients=s=640x360:c0=0x2a4d8f:c1=0xffb070:x0=0:y0=0:x1=0:y1=360:d=1", "-vf", "drawbox=x=60:y=200:w=120:h=140:color=0x2f8f3f:t=fill,drawbox=x=250:y=110:w=140:h=180:color=0xe0a880:t=fill,drawbox=x=290:y=90:w=60:h=40:color=0x402818:t=fill,drawbox=x=460:y=220:w=120:h=110:color=0xc02030:t=fill,drawbox=x=470:y=40:w=70:h=70:color=0xfff4c0:t=fill", "-frames:v", "1", foto]);
  const s = await H.launch(); const ve = s.ve, P = s.page;
  await H.importMedia(ve, [foto, "beat.wav"]);
  const ids = await ve.evaluate(async () => {
    const A = [...VE.assets.values()], img = A.find(a => a.kind === "image"), au = A.find(a => a.kind === "audio"); VE.proj.w = 640; VE.proj.h = 360;
    await VE.opAddAsset(img.id, 0, null, true); await VE.opAddAsset(img.id, 6, null, true); await VE.opAddAsset(au.id, 0, null, true);
    const v = VE.proj.clips.filter(c => c.k === "image").sort((a, b) => a.s - b.s); v.forEach(c => { c.tf.fit = "fill"; });
    VE.commit("t"); VE.zoomFit(); VE.select([v[0].id]); VE.seek(1); return { v: v.map(c => c.id), a: VE.proj.clips.find(c => c.k === "audio").id, n: VE.LOOKS.length };
  });
  await P.waitForTimeout(300);
  const otworz = () => ve.evaluate(() => { const h = [...document.querySelectorAll("#insp .ih")].find(h => /^Gotowe style/.test(h.textContent.trim())), g = document.querySelector("#insp .lkgrid"); if (h && (!g || g.offsetParent === null)) h.click(); });
  // 1. sekcja i jedno kliknięcie
  await otworz(); await P.waitForTimeout(150);
  const btn = await ve.evaluate(() => [...document.querySelectorAll("#insp .lkgrid button")].map(b => b.dataset.look));
  c.ok(btn.length === ids.n + 1 && btn[0] === "" && ids.n >= 20, "inspektor: sekcja „Gotowe style” — „Bez stylu” + " + ids.n + " stylów", btn);
  await ve.evaluate(id => { const c = VE.clipById(id); const Dd = VEFX.FXD.blur; c.fx.push({ type: "blur", amt: .1, col: "#ffffff", p: {} }); VE.commit("własny"); VE.inspect(); }, ids.v[0]);
  await otworz(); await ve.click('#insp .lkgrid button[data-look="polaroid"]'); await P.waitForTimeout(200);
  const g = id => ve.evaluate(id => { const c = VE.clipById(id); return { look: c.look || "", cc: c.cc, fx: c.fx.map(f => [f.type, f.amt, !!f.lk]) }; }, id);
  const a1 = await g(ids.v[0]);
  c.ok(a1.look === "polaroid" && a1.cc.tmp === 20 && a1.cc.shd === 77 && a1.cc.blk === -41 && a1.cc.con === -24 && a1.fx.length === 2 && a1.fx[0][0] === "blur" && !a1.fx[0][2] && a1.fx[1][0] === "grain" && a1.fx[1][2], "kliknięcie „Vintage Polaroid”: kolory według przepisu + efekt stylu; własny efekt klipu zostaje", a1);
  const on = await ve.evaluate(() => { const b = document.querySelector('#insp .lkgrid button.on'); const h = [...document.querySelectorAll("#insp .ih")].find(h => /^Gotowe style/.test(h.textContent.trim())); return { on: b && b.dataset.look, sum: h.textContent }; });
  c.ok(on.on === "polaroid" && /Vintage Polaroid/.test(on.sum), "wybrany styl jest zaznaczony i widać go w nagłówku sekcji", on);
  // 2. zamiana stylu podmienia efekty stylu, 3. „Bez stylu”
  await otworz(); await ve.click('#insp .lkgrid button[data-look="noir"]'); await P.waitForTimeout(150);
  const a2 = await g(ids.v[0]);
  c.ok(a2.look === "noir" && a2.cc.sat === -100 && a2.cc.tmp === 0 && a2.cc.shd === 0 && a2.cc.blk === 0 && a2.fx.map(f => f[0]).join() === "blur,grain,vignette", "zamiana na „Noir”: efekty poprzedniego stylu znikają, nowe wchodzą, kolory od nowa", a2);
  await otworz(); await ve.click('#insp .lkgrid button[data-look=""]'); await P.waitForTimeout(150);
  const a3 = await g(ids.v[0]);
  c.ok(a3.look === "" && a3.cc.sat === 0 && a3.cc.con === 0 && a3.fx.length === 1 && a3.fx[0][0] === "blur", "„Bez stylu”: kolory wyzerowane, efekty stylu usunięte, własny efekt zostaje", a3);
  // 4. kilka klipów naraz, jedno cofnięcie
  const m = await ve.evaluate(ids => { VE.select(ids.v); const n = VE.applyStyle(ids.v.map(VE.clipById), "lata90"); const l1 = ids.v.map(id => VE.clipById(id).look); VE.undo(); const l2 = ids.v.map(id => VE.clipById(id).look || ""); const au = VE.applyStyle([VE.clipById(ids.a)], "noir"); return { n, l1, l2, au }; }, ids);
  c.ok(m.n === 2 && m.l1.join() === "lata90,lata90" && m.l2.join() === "," && m.au === 0, "styl na kilka klipów naraz, jedno Ctrl+Z; klip audio pomijany", m);
  // 5. zapis / odczyt
  const rt = await ve.evaluate(ids => { VE.applyStyle([VE.clipById(ids.v[0])], "vhs"); const w = JSON.parse(JSON.stringify(VE.wrap())); const p2 = VE.sanitize(w), q = p2.clips.find(c => c.look); w.project.clips.forEach(c => { if (c.look) c.look = "<zły id>"; }); const p3 = VE.sanitize(w); VE.undo(); return { look: q && q.look, lk: q && q.fx.filter(f => f.lk).length, bad: p3.clips.filter(c => c.look).length }; }, ids);
  c.ok(rt.look === "vhs" && rt.lk === 2 && rt.bad === 0, "zapis / odczyt projektu zachowuje styl; błędna nazwa stylu jest odrzucana", rt);
  // 6. każdy styl zmienia obraz; tablica podglądów do obejrzenia
  const sheet = await ve.evaluate(async ids => {
    const cl = VE.clipById(ids.v[0]); cl.fx = []; const W = 320, Hh = 180, cols = 5, L = [["", "Bez stylu"], ...VE.LOOKS.map(x => [x[0], x[1]])], rows = Math.ceil(L.length / cols);
    const S = document.createElement("canvas"); S.width = cols * W; S.height = rows * (Hh + 22); const sg = S.getContext("2d"); sg.fillStyle = "#111"; sg.fillRect(0, 0, S.width, S.height); sg.font = "14px Arial"; sg.textBaseline = "middle";
    const one = document.createElement("canvas"); one.width = W; one.height = Hh; const og = one.getContext("2d", { willReadFrequently: true }); let base = null; const out = [];
    for (let i = 0; i < L.length; i++) {
      VE.applyStyle([cl], L[i][0]); VE.rerender(); await new Promise(r => setTimeout(r, 60)); VE.R.render(og, 1, W, Hh);
      const d = og.getImageData(0, 0, W, Hh).data; if (!base) base = d.slice(); let df = 0; for (let k = 0; k < d.length; k += 16) df += Math.abs(d[k] - base[k]) + Math.abs(d[k + 1] - base[k + 1]) + Math.abs(d[k + 2] - base[k + 2]);
      out.push([L[i][0], +(df / (d.length / 16) / 3).toFixed(1)]);
      const x = (i % cols) * W, y = Math.floor(i / cols) * (Hh + 22); sg.drawImage(one, x, y); sg.fillStyle = "#eee"; sg.fillText(L[i][1], x + 6, y + Hh + 11);
    }
    VE.applyStyle([cl], ""); return { out, url: S.toDataURL("image/png") };
  }, ids);
  fs.writeFileSync(path.join(H.OUT, "style_tablica.png"), Buffer.from(sheet.url.split(",")[1], "base64"));
  c.ok(sheet.out.slice(1).every(x => x[1] > 3) && sheet.out[0][1] === 0, "każdy styl wyraźnie zmienia obraz (średnia różnica > 3 poziomy); tablica podglądów zapisana", sheet.out);
  // 7. panel boczny: przewinięcie zostaje przy innym klipie tego samego rodzaju i po zmianie w panelu; inny rodzaj = od góry
  const sc = await ve.evaluate(async ids => {
    const I = document.getElementById("insp"), W = ms => new Promise(r => setTimeout(r, ms));
    VE.select([ids.v[0]]); await W(60); for (const h of I.querySelectorAll(".ih")) { const b = h.parentNode; if (b && b.classList.contains("shut")) h.click(); } await W(60);
    [...I.querySelectorAll(".ih")].forEach(h => { if (h.nextElementSibling && getComputedStyle(h.nextElementSibling).display === "none") h.click(); }); await W(60);
    const max = I.scrollHeight - I.clientHeight; I.scrollTop = Math.min(260, max); const y0 = I.scrollTop;
    VE.select([ids.v[1]]); await W(80); const y1 = I.scrollTop;
    VE.inspect(); await W(40); const y2 = I.scrollTop;
    VE.applyStyle([VE.clipById(ids.v[1])], "pastel"); await W(80); const y3 = I.scrollTop; VE.undo(); await W(40);
    I.scrollTop = Math.min(260, I.scrollHeight - I.clientHeight); VE.select([ids.a]); await W(80); const y4 = I.scrollTop;
    return { max, y0, y1, y2, y3, y4 };
  }, ids);
  c.ok(sc.max > 100 && sc.y0 > 50 && sc.y1 === sc.y0 && sc.y2 === sc.y0 && Math.abs(sc.y3 - sc.y0) <= 2, "panel boczny nie skacze na górę: inny klip tego samego rodzaju, odświeżenie panelu, zmiana stylu", sc);
  c.ok(sc.y4 === 0, "inny rodzaj klipu (audio): panel zaczyna od góry", sc);
  // 8. przeciąganie ścieżek myszą
  await ve.evaluate(() => { VE.select([]); while (VE.proj.tracks.filter(t => t.k === "v").length < 3) VE.newTrack("v"); VE.commit("trk"); VE.redraw(); }); await P.waitForTimeout(250);
  const rows = () => ve.evaluate(() => { const r = document.getElementById("tl").getBoundingClientRect(); return { order: VE.proj.tracks.map(t => t.id + ":" + t.k), rows: VE.TL.rows.filter(q => !q.sub).map(q => ({ id: q.tr.id, k: q.tr.k, y: r.top + q.y + q.h / 2, h: q.h })), x: r.left + 30 }; });
  const r0 = await rows(), vs = r0.rows.filter(q => q.k === "v"), as = r0.rows.filter(q => q.k === "a");
  const drag = async (y1, y2) => { await P.mouse.move(r0.x, y1); await P.mouse.down(); await P.mouse.move(r0.x, (y1 + y2) / 2, { steps: 4 }); await P.mouse.move(r0.x, y2, { steps: 4 }); const dr = await ve.evaluate(() => VE.TL.trkDrop && { id: VE.TL.trkDrop.id, after: VE.TL.trkDrop.after }); await P.mouse.up(); await P.waitForTimeout(150); return dr; };
  const last = vs[vs.length - 1], first = vs[0];
  const d1 = await drag(last.y, first.y - first.h * .3);
  const r1 = await rows(), v1 = r1.order.filter(x => x.endsWith(":v")).map(x => x.split(":")[0]);
  c.ok(d1 && d1.id === first.id && d1.after === false && v1[0] === last.id && v1.length === vs.length && r1.order.filter(x => x.endsWith(":a")).join() === r0.order.filter(x => x.endsWith(":a")).join(), "przeciągnięcie nagłówka najniższej ścieżki wideo na samą górę zmienia kolejność (ścieżki audio bez zmian)", { d1, przed: r0.order, po: r1.order });
  const tr = await ve.evaluate(ids => ids.v.map(id => VE.clipById(id).tr).join(), ids);
  const u = await ve.evaluate(() => { VE.undo(); return VE.proj.tracks.map(t => t.id + ":" + t.k); });
  c.ok(u.join() === r0.order.join() && tr.length > 0, "klipy zostają na swojej ścieżce; Ctrl+Z przywraca kolejność", { u, tr });
  // wideo przeciągnięte w obszar audio: zostaje wśród ścieżek wideo (na dole); zwykłe kliknięcie nagłówka niczego nie przestawia
  const d2 = await drag(first.y, as[as.length - 1].y);
  const r2 = await rows(), v2 = r2.order.filter(x => x.endsWith(":v")).map(x => x.split(":")[0]), kinds = r2.order.map(x => x.split(":")[1]).join("");
  c.ok(v2[v2.length - 1] === first.id && kinds === r0.order.map(x => x.split(":")[1]).join(""), "ścieżka wideo upuszczona na ścieżkach audio ląduje na dole wideo — rodzaje ścieżek się nie mieszają", { d2, po: r2.order });
  await ve.evaluate(() => VE.undo()); await P.waitForTimeout(100);
  await P.mouse.click(r0.x, vs[1].y); await P.waitForTimeout(150);
  const r3 = await rows(); const selT = await ve.evaluate(() => VE.selTrack);
  c.ok(r3.order.join() === r0.order.join() && selT === vs[1].id, "zwykłe kliknięcie nagłówka tylko zaznacza ścieżkę", { selT });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
