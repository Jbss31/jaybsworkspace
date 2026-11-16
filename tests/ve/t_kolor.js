// 2026-11-16: rozszerzona korekcja kolorów (ekspozycja, brylancja, światła, cienie, punkt czerni, jaskrawość, tinta, wyrazistość, ostrość)
// + drobiazgi z tej samej prośby: stała szerokość przełącznika beatów w pasku osi, przyciski „♪” (automatyka z rytmu / LFO).
const H = require("./harness"), fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
(async () => {
  const c = H.checker("t_kolor");
  const D = path.join(os.tmpdir(), "jaybs-kolor"); fs.mkdirSync(D, { recursive: true });
  // plansza: 8 jednolitych pól 80×360 (szarości, barwy, kolor skóry)
  const COLS = [[20, 20, 20], [128, 128, 128], [235, 235, 235], [200, 60, 50], [60, 160, 80], [50, 80, 200], [180, 150, 120], [90, 110, 100]];
  const plansza = path.join(D, "plansza.png");
  cp.execFileSync(H.FF, ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=640x360", "-vf", COLS.map((q, i) => `drawbox=x=${i * 80}:y=0:w=80:h=360:color=0x${q.map(v => v.toString(16).padStart(2, "0")).join("")}:t=fill`).join(","), "-frames:v", "1", plansza]);
  const s = await H.launch(); const ve = s.ve, P = s.page;
  await H.importMedia(ve, [plansza, "beat.wav"]);
  const id = await ve.evaluate(async () => { const A = [...VE.assets.values()], img = A.find(a => a.kind === "image"), au = A.find(a => a.kind === "audio"); VE.proj.w = 640; VE.proj.h = 360; await VE.opAddAsset(img.id, 0, null, true); await VE.opAddAsset(au.id, 0, null, true); const v = VE.proj.clips.find(c => c.k === "image"); v.tf.fit = "fill"; VE.commit("t"); VE.zoomFit(); VE.select([v.id]); VE.seek(1); return v.id; });
  await P.waitForTimeout(300);
  // 1. inspektor: 14 suwaków w kolejności aplikacji Zdjęcia
  const sl = await ve.evaluate(() => { const h = [...document.querySelectorAll("#insp .ih")].find(h => /^Kolor/.test(h.textContent.trim())); const b = h.nextElementSibling; if (getComputedStyle(b).display === "none") h.click(); return [...b.querySelectorAll(".irow > label, .irow > span:first-child")].map(e => e.textContent.trim()).filter(Boolean); });
  const chce = ["Ekspozycja", "Brylancja", "Światła", "Cienie", "Kontrast", "Jasność", "Punkt czerni", "Nasycenie", "Jaskrawość", "Temperatura", "Tinta", "Ostrość", "Wyrazistość", "Odcień"];
  c.ok(chce.every((n, i) => sl.indexOf(n) >= 0 && (i === 0 || sl.indexOf(n) > sl.indexOf(chce[i - 1]))), "sekcja „Kolor”: 14 suwaków w kolejności jak w aplikacji Zdjęcia", sl.slice(0, 20));
  // 2. każdy suwak koloru daje obraz zgodny ze wzorem odniesienia (przez prawdziwe rysowanie klipu)
  const proba = cc => ve.evaluate(async ([id, cc, COLS]) => {
    const c = VE.clipById(id); c.cc = Object.assign(VE.CC0(), cc); c.kf = {}; const W = 640, Hh = 360, cv = document.createElement("canvas"); cv.width = W; cv.height = Hh; const g = cv.getContext("2d", { willReadFrequently: true });
    VE.R.render(g, 1, W, Hh); const got = COLS.map((q, i) => [...g.getImageData(i * 80 + 40, 180, 1, 1).data].slice(0, 3)), ref = COLS.map(q => VE.GRADE.refPixel(cc, q));
    return { max: Math.max(...got.flatMap((p, i) => p.map((v, j) => Math.abs(v - ref[i][j])))), zm: Math.max(...got.flatMap((p, i) => p.map((v, j) => Math.abs(v - COLS[i][j])))), got, ref };
  }, [id, cc, COLS]);
  const P1 = { exp: 40, "exp-": -50, bril: 80, "bril-": -70, hil: -80, shd: 70, blk: 60, "blk-": -60, vib: 80, "vib-": -70, tin: 70, "tin-": -100 }, wyn = {};
  for (const k in P1) { const key = k.replace("-", ""); wyn[k] = await proba({ [key]: P1[k] }); }
  const zle = Object.entries(wyn).filter(([k, r]) => r.max > 5 || r.zm < 8).map(([k, r]) => [k, r.max, r.zm]);
  c.ok(!zle.length, "każdy nowy suwak koloru zmienia obraz zgodnie ze wzorem (różnica ≤ 5 poziomów na 255)", zle.length ? zle : Object.entries(wyn).map(([k, r]) => [k, r.max]));
  const mix = await proba({ exp: -24, bril: 38, hil: 22, shd: 77, blk: -41, vib: 45, tin: 29 });
  c.ok(mix.max <= 6, "kilka suwaków naraz (przepis „Vintage Polaroid”): obraz zgodny ze wzorem", { max: mix.max, got: mix.got[3], ref: mix.ref[3] });
  // kierunki: ekspozycja +/− rozjaśnia / przyciemnia szarość; cienie + podnoszą ciemne bardziej niż jasne; światła − ściągają jasne; czerń i biel zostają
  const sz = k => wyn[k].got[1][0], cz = k => wyn[k].got[0][0], bi = k => wyn[k].got[2][0];
  c.ok(sz("exp") > 150 && sz("exp-") < 110 && cz("shd") - 20 > bi("shd") - 235 && bi("hil") < 225 && cz("hil") <= 24 && cz("blk") < 12 && cz("blk-") > 35 && cz("bril") > 22 && bi("bril") <= 235, "kierunki suwaków: ekspozycja, cienie, światła, punkt czerni, brylancja", { exp: [sz("exp"), sz("exp-")], shd: [cz("shd"), bi("shd")], hil: [cz("hil"), bi("hil")], blk: [cz("blk"), cz("blk-")], bril: [cz("bril"), sz("bril"), bi("bril")] });
  const zielen = wyn["tin-"].got[1], magenta = wyn.tin.got[1], vs = wyn.vib.got, sat = p => Math.max(...p) - Math.min(...p);
  c.ok(zielen[1] > zielen[0] + 20 && magenta[1] < magenta[0] - 15 && sat(vs[7]) > sat(COLS[7]) * 1.4 && sat(vs[3]) < sat(COLS[3]) * 1.25, "tinta: − zieleń, + magenta; jaskrawość mocniej nasyca blade kolory niż już nasycone", { zielen, magenta, blady: [sat(COLS[7]), sat(vs[7])], mocny: [sat(COLS[3]), sat(vs[3])] });
  // 3. wyrazistość i ostrość: płaskie pole bez zmian, krawędź mocniejsza, brzeg kadru bez obwódki; podgląd (mały) ≈ eksport (duży)
  const usm = await ve.evaluate(async id => {
    const c = VE.clipById(id), out = {}, rd = (W, Hh, cc) => { c.cc = Object.assign(VE.CC0(), cc); const cv = document.createElement("canvas"); cv.width = W; cv.height = Hh; const g = cv.getContext("2d", { willReadFrequently: true }); VE.R.render(g, 1, W, Hh); return g; };
    for (const k of ["def", "shp"]) {
      const W = 1920, Hh = 1080, g = rd(W, Hh, { [k]: 80 }), px = x => g.getImageData(x, 540, 1, 1).data[0], e = 240; // krawędź pól 20 | 128 przy x = 240
      let lo = 255, hi = 0; for (let x = e - 40; x < e; x++)lo = Math.min(lo, px(x)); for (let x = e; x < e + 40; x++)hi = Math.max(hi, px(x));
      out[k] = { plaskie: [px(120), px(360)], lo, hi, brzeg: [px(0), g.getImageData(360, 0, 1, 1).data[0], g.getImageData(360, 1079, 1, 1).data[0], px(1919)] };
      const gs = rd(640, 360, { [k]: 80 }), small = document.createElement("canvas"); small.width = 640; small.height = 360; const sg = small.getContext("2d", { willReadFrequently: true }); sg.imageSmoothingQuality = "high"; sg.drawImage(g.canvas, 0, 0, 640, 360);
      const a = sg.getImageData(0, 170, 640, 20).data, b = gs.getImageData(0, 170, 640, 20).data; let df = 0, mx = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i] - b[i]); df += d; if (d > mx) mx = d; } out[k].skala = { sr: +(df / (a.length / 4)).toFixed(2), mx };
    }
    const t = (cc, n) => { const g = rd(1920, 1080, cc); g.getImageData(0, 0, 1, 1); const t0 = performance.now(); for (let i = 0; i < n; i++) { VE.R.render(g, 1, 1920, 1080); } g.getImageData(0, 0, 1, 1); return +((performance.now() - t0) / n).toFixed(1); };
    out.ms = { bez: t({}, 6), kolory: t({ exp: -24, bril: 38, hil: 22, shd: 77, blk: -41, vib: 45, tin: 29 }, 6), ostrosc: t({ def: 50, shp: 50 }, 6), wszystko: t({ exp: -24, bril: 38, hil: 22, shd: 77, blk: -41, vib: 45, tin: 29, def: 29, shp: 16, con: -24, sat: -17, tmp: 20 }, 6) };
    c.cc = VE.CC0(); return out;
  }, id);
  console.log(`  Kolor w programie, 1080p: klip bez korekcji ${usm.ms.bez} ms · nowe suwaki koloru ${usm.ms.kolory} ms · wyrazistość + ostrość ${usm.ms.ostrosc} ms · pełny styl ${usm.ms.wszystko} ms`);
  for (const k of ["def", "shp"]) { const u = usm[k];
    c.ok(Math.abs(u.plaskie[0] - 20) <= 2 && Math.abs(u.plaskie[1] - 128) <= 2 && u.lo < 20 - (k === "def" ? 4 : 2) + 0 && u.hi > 128 + (k === "def" ? 12 : 6), (k === "def" ? "wyrazistość" : "ostrość") + ": płaskie pola bez zmian, przy krawędzi ciemne ciemniejsze i jasne jaśniejsze", u);
    c.ok(Math.abs(u.brzeg[0] - 20) <= 3 && Math.abs(u.brzeg[1] - 128) <= 3 && Math.abs(u.brzeg[2] - 128) <= 3 && Math.abs(u.brzeg[3] - 90) <= 3, (k === "def" ? "wyrazistość" : "ostrość") + ": brzeg kadru bez jasnej / ciemnej obwódki", u.brzeg);
    c.ok(u.skala.sr < 2.5, (k === "def" ? "wyrazistość" : "ostrość") + ": podgląd w małym rozmiarze wygląda jak eksport w dużym (średnia różnica < 2,5 poziomu)", u.skala); }
  // 4. klatki kluczowe, zapis / odczyt, stary projekt, reset
  const kf = await ve.evaluate(id => {
    const c = VE.clipById(id); c.cc = VE.CC0(); c.kf = { exp: [{ t: 0, v: -100, e: "l" }, { t: 2, v: 100, e: "l" }] }; const v = [VE.val(c, "exp", 0), VE.val(c, "exp", 1), VE.val(c, "exp", 2)]; const defs = VE.kfDefs(c).map(d => d[0]);
    const cv = document.createElement("canvas"); cv.width = 640; cv.height = 360; const g = cv.getContext("2d", { willReadFrequently: true }); const px = t => { VE.R.render(g, t, 640, 360); return g.getImageData(120, 180, 1, 1).data[0]; }; const p = [px(0.02), px(1), px(1.98)];
    c.kf = {}; c.cc = Object.assign(VE.CC0(), { exp: 30, def: 40, shp: 20, tin: -15 });
    const w = JSON.parse(JSON.stringify(VE.wrap())), p2 = VE.sanitize(w).clips.find(x => x.k === "image");
    const old = JSON.parse(JSON.stringify(w)); old.project.clips.forEach(x => { if (x.cc) x.cc = { bri: 10, con: 0, sat: 0, hue: 0, tmp: 0 }; }); const p3 = VE.sanitize(old).clips.find(x => x.k === "image");
    const bad = JSON.parse(JSON.stringify(w)); bad.project.clips.forEach(x => { if (x.cc) Object.assign(x.cc, { exp: 999, def: -50, shp: "x", vib: -1e9 }); }); const p4 = VE.sanitize(bad).clips.find(x => x.k === "image");
    return { v, p, defs: ["exp", "bril", "hil", "shd", "blk", "vib", "tin", "def", "shp"].every(k => defs.includes(k)), rt: p2.cc, old: p3.cc, bad: p4.cc };
  }, id);
  c.ok(kf.v.join() === "-100,0,100" && kf.p[0] < kf.p[1] - 30 && kf.p[1] < kf.p[2] - 30 && kf.defs, "klatki kluczowe nowych suwaków animują obraz (ekspozycja −100 → +100)", { v: kf.v, p: kf.p });
  c.ok(kf.rt.exp === 30 && kf.rt.def === 40 && kf.rt.shp === 20 && kf.rt.tin === -15 && kf.old.bri === 10 && kf.old.exp === 0 && kf.old.shp === 0 && kf.bad.exp === 100 && kf.bad.def === 0 && kf.bad.shp === 0 && kf.bad.vib === -100, "zapis / odczyt zachowuje nowe pola; stary projekt dostaje zera; błędne wartości sprowadzane do zakresu", { rt: kf.rt, old: kf.old, bad: kf.bad });
  const stary = await ve.evaluate(id => { const c = VE.clipById(id); c.cc = Object.assign(VE.CC0(), { bri: 10, con: 20, sat: -30, tmp: 15 }); const n0 = VE.GRADE.count(); const cv = document.createElement("canvas"); cv.width = 640; cv.height = 360; const g = cv.getContext("2d", { willReadFrequently: true }); VE.R.render(g, 1, 640, 360); return { n0, n1: VE.GRADE.count(), has: VE.GRADE.has(c.cc) }; }, id);
  c.ok(stary.n1 === stary.n0 && !stary.has, "klip z samymi dawnymi suwakami idzie dawną drogą (nowy filtr nie jest używany — wygląd starych projektów bez zmian)", stary);
  await ve.evaluate(id => { const c = VE.clipById(id); c.cc = Object.assign(VE.CC0(), { exp: 30, shp: 50, bri: 5 }); c.kf = { shd: [{ t: 0, v: 5, e: "l" }] }; VE.select([id]); VE.inspect(); }, id); await P.waitForTimeout(100);
  await ve.evaluate(() => { const h = [...document.querySelectorAll("#insp .ih")].find(h => /^Kolor/.test(h.textContent.trim())); if (getComputedStyle(h.nextElementSibling).display === "none") h.click(); });
  await ve.locator("#insp button", { hasText: "Resetuj kolor" }).click(); await P.waitForTimeout(150);
  const rs = await ve.evaluate(id => { const c = VE.clipById(id); return { cc: Object.values(c.cc).filter(v => v).length, kf: Object.keys(c.kf).length }; }, id);
  c.ok(rs.cc === 0 && rs.kf === 0, "„Resetuj kolor” zeruje także nowe suwaki i ich klatki kluczowe", rs);
  // 5. pasek osi: przełącznik „linijka / pod klipami” ma stałą szerokość - nic obok się nie przesuwa
  const geo = () => ve.evaluate(() => { const q = id => { const r = document.getElementById(id).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width)]; }; return { m: q("bbeatm"), mini: q("tlmini"), zs: q("bzsl"), zf: q("bzfit"), t: document.getElementById("bbeatm").textContent }; });
  const g0 = await geo(); await ve.click("#bbeatm"); await P.waitForTimeout(150); const g1 = await geo(); await ve.click("#bbeatm"); await P.waitForTimeout(100);
  c.ok(g0.t !== g1.t && ["m", "mini", "zs", "zf"].every(k => g0[k].join() === g1[k].join()), "pasek osi: zmiana „linijka” ↔ „pod klipami” nie zmienia położenia ani szerokości mapy projektu i powiększenia", { g0, g1 });
  // 6. automatyka z rytmu (LFO): przycisk „♪” przy suwaku i w pasku edytora krzywych
  await ve.evaluate(id => { VE.select([id]); VE.inspect(); const h = [...document.querySelectorAll("#insp .ih")].find(h => /^Transformacja/.test(h.textContent.trim())); if (getComputedStyle(h.nextElementSibling).display === "none") h.click(); }, id); await P.waitForTimeout(150);
  const nb = await ve.evaluate(() => [...document.querySelectorAll("#insp .irow")].filter(r => [...r.querySelectorAll("button.kfb")].some(b => b.textContent === "♪")).length);
  await ve.evaluate(() => { const r = [...document.querySelectorAll("#insp .irow")].find(r => /Skala/.test(r.textContent) && r.querySelector("button.kfb")); [...r.querySelectorAll("button.kfb")].find(b => b.textContent === "♪").click(); });
  await ve.waitForSelector(".ovl .mbox", { timeout: 5000 }); const t1 = await ve.evaluate(() => document.querySelector(".ovl .mbox").textContent.slice(0, 60));
  await ve.locator(".ovl .mbox button", { hasText: "Anuluj" }).click(); await P.waitForTimeout(150);
  c.ok(nb >= 5 && /Automatyka z rytmu/.test(t1) && /Skala/.test(t1), "przycisk „♪” przy suwaku otwiera „Automatykę z rytmu” dla tego suwaka", { nb, t1 });
  await ve.evaluate(id => { VE.CRV.open(VE.clipById(id), "rot"); }, id); await P.waitForTimeout(250);
  const widac = await ve.evaluate(() => { const b = document.getElementById("crvlfo"), r = b.getBoundingClientRect(); return r.width > 20 && r.height > 8; });
  await ve.click("#crvlfo"); await ve.waitForSelector(".ovl .mbox", { timeout: 5000 }); const t2 = await ve.evaluate(() => document.querySelector(".ovl .mbox").textContent.slice(0, 60));
  await ve.locator(".ovl .mbox button", { hasText: "Anuluj" }).click(); await ve.evaluate(() => VE.CRV.close());
  c.ok(widac && /Automatyka z rytmu/.test(t2) && /Obrót/.test(t2), "przycisk „♪ LFO / rytm…” w pasku edytora krzywych otwiera ją dla parametru z krzywej", { widac, t2 });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
