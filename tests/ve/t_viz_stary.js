// 2026-11-12: usunięty prosty klip „Visualizer” - stare projekty dostają Visualizer+ (silnik Jaybs Audio Visualizera);
// Visualizer+ dostał pozycję / skalę / obrót / krycie z klatkami (Inspektor → Transformacja).
const H = require("./harness");
(async () => {
  const c = H.checker("t_viz_stary"); const s = await H.launch(); const ve = s.ve, P = s.page;
  await H.importMedia(ve, ["beat.wav"]);
  // 1. przycisk prostego Visualizera usunięty, Visualizer+ jest
  const ui = await ve.evaluate(() => ({ old: !!document.getElementById("bviz"), plus: !!document.getElementById("bviz2"), op: typeof VE.opAddViz, draw: typeof VE.R.drawViz }));
  c.ok(!ui.old && ui.plus && ui.op === "undefined" && ui.draw === "undefined", "pasek: tylko „Visualizer+” (prosty Visualizer usunięty)", ui);
  // 2. stary projekt z 5 klipami prostego Visualizera (wszystkie tryby) -> Visualizer+ z odpowiednim trybem
  const r = await ve.evaluate(() => {
    const a = [...VE.assets.values()][0], P = VE.proj, tv = P.tracks.find(t => t.k === "v").id;
    const modes = ["bars", "mirror", "wave", "circle", "dots"];
    const clips = modes.map((m, i) => ({ id: "v" + i, k: "viz", tr: tv, s: i * 2, d: 2, in: 1.5, speed: 1, name: i ? "Mój viz" : "Visualizer", tf: { x: .3, y: .6, sc: .5, rot: 10, alpha: .8 }, kf: i === 0 ? { alpha: [{ t: 0, v: 0 }, { t: 1, v: 1 }] } : {}, viz: { mode: m, c1: "#112233", c2: "#445566", inten: 1.7, a: a.id, blend: "lighter" } }));
    const o = VE.wrap(); o.project.clips = clips; o.project.trans = [];
    const pr = VE.sanitize(o);
    return pr.clips.map(c => ({ k: c.k, a: c.a === a.id, in: c.in, name: c.name, mode: c.vz && c.vz.set.mode, c1: c.vz && c.vz.set.c1, c2: c.vz && c.vz.set.c2, inten: c.vz && c.vz.set.inten, blend: c.vz && c.vz.blend, tf: [c.tf.x, c.tf.y, c.tf.sc, c.tf.rot, c.tf.alpha], kf: Object.keys(c.kf), viz: "viz" in c }));
  });
  c.ok(r.length === 5 && r.every(x => x.k === "viz2" && x.a && x.in === 1.5 && !x.viz), "stary projekt: 5 klipów Visualizer → Visualizer+ (ten sam dźwięk i początek źródła)", r);
  c.ok(JSON.stringify(r.map(x => x.mode)) === '["spectrum","spectrum","scope","radial","led"]', "tryby: Słupki/Lustrzane → Spectrum, Fala → Oscilloscope, Koło → Radial, Kropki → LED Bars", r.map(x => x.mode));
  c.ok(r.every(x => x.c1 === "#112233" && x.c2 === "#445566" && x.inten === 1.7 && x.blend === "lighter"), "kolory, intensywność i mieszanie przeniesione", r[0]);
  c.ok(JSON.stringify(r[0].tf) === "[0.3,0.6,0.5,10,0.8]" && r[0].kf.includes("alpha") && r[0].name === "Visualizer+" && r[1].name === "Mój viz", "transformacja, klatki kluczowe i własna nazwa zachowane", { tf: r[0].tf, kf: r[0].kf, n: [r[0].name, r[1].name] });
  // 3. Visualizer+ z transformacją: nie zakrywa warstw pod spodem, rysowany mniejszy (narożnik kadru = tło)
  const t3 = await ve.evaluate(async () => {
    const a = [...VE.assets.values()][0], P = VE.proj, tv = P.tracks.filter(t => t.k === "v").map(t => t.id);
    P.clips = P.clips.filter(c => c.k !== "viz2"); P.bg = "#000000";
    const sol = VE.mkClip("solid", tv[tv.length - 1], 0, 6, { col: "#ff0000", name: "tło" }); P.clips.push(sol);
    const z = VE.mkViz2(tv[0], 0, 6, a.id); P.clips.push(z); VE.commit("t");
    const full = VE.R.plan(2).length;
    z.tf.sc = .4; z.tf.x = .25; z.tf.y = .25; VE.commit("t");
    const small = VE.R.plan(2).length, cover = VE.R.vzCover(z, 2);
    return { full, small, cover, id: z.id };
  });
  c.ok(t3.full === 1 && t3.small === 2 && t3.cover === false, "Visualizer+ w całym kadrze zakrywa warstwy pod spodem; zmniejszony - nie (warstwa pod spodem rysowana)", t3);
  await ve.evaluate(() => { VE.seek(2); });
  await ve.waitForFunction(id => { const s = VE.VZ.sess.get("pv:" + id); return s && s.last; }, t3.id, { timeout: 30000 }).catch(() => {});
  const px = await ve.evaluate(() => { VE.rerender(); const cv = document.getElementById("pv"), g = cv.getContext("2d"), w = cv.width, h = cv.height; const p = (x, y) => Array.from(g.getImageData(Math.round(x * w), Math.round(y * h), 1, 1).data.slice(0, 3)); return { prawyDol: p(.9, .9), lewyGora: p(.25, .25) }; });
  c.ok(px.prawyDol[0] > 200 && px.prawyDol[1] < 40, "zmniejszony Visualizer+: poza nim widać czerwoną warstwę spod spodu", px);
  // 4. Inspektor: Transformacja dla Visualizer+, jeden suwak krycia (w panelu Visualizer+)
  const insp = await ve.evaluate(id => { VE.selectIds([id]); VE.inspect(); const t = document.querySelector("#insp") || document.body; return { tf: /Transformacja/.test(t.textContent), posX: /Pozycja X/.test(t.textContent), skala: /Skala/.test(t.textContent), krycie: [...t.querySelectorAll(".il")].filter(e => e.textContent.trim() === "Krycie").length, kadr: /Kadrowanie/.test(t.textContent) }; }, t3.id);
  c.ok(insp.tf && insp.posX && insp.skala && insp.krycie === 1 && !insp.kadr, "Inspektor Visualizer+: Transformacja (pozycja, skala, obrót), jeden suwak krycia, bez kadrowania", insp);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
