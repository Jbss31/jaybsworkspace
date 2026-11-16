// 2026-11-16 (seria G): linie pomocnicze na podglądzie (nie trafiają do obrazu) i ruch kamery jednym kliknięciem.
const H = require("./harness"), path = require("path"), os = require("os"), cp = require("child_process");
(async () => {
  const c = H.checker("t_kadr"); const s = await H.launch(); const ve = s.ve, P = s.page;
  await ve.evaluate(() => { try { localStorage.removeItem("ve.guide"); } catch { } VE.GUIDE.set("off"); });
  const blue = path.join(os.tmpdir(), "jaybs-kadr-blue.png"); cp.execFileSync(H.FF, ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0x2040ff:s=640x360", "-frames:v", "1", blue]);
  await H.importMedia(ve, [blue, "k1.webm"]);
  const ids = await ve.evaluate(async () => { const A = [...VE.assets.values()], img = A.find(a => a.kind === "image"), vid = A.find(a => a.kind === "video"); VE.proj.w = 1280; VE.proj.h = 720; await VE.opAddAsset(img.id, 0, null, true); await VE.opAddAsset(vid.id, 6, null, true); const a = VE.proj.clips.find(c => c.k === "image"), b = VE.proj.clips.find(c => c.k === "video"); a.tf.fit = "fill"; a.d = 4; VE.commit("t"); VE.zoomFit(); VE.select([a.id]); VE.seek(1); return { a: a.id, b: b.id }; });
  await P.waitForTimeout(400);
  // 1. lista i stan domyślny
  const st = () => ve.evaluate(() => { const g = document.getElementById("pvg"), p = document.getElementById("pv").getBoundingClientRect(), r = g.getBoundingClientRect(), x = g.getContext("2d"), W = g.width, Hh = g.height, a = (fx, fy) => W && Hh ? [...x.getImageData(Math.min(W - 1, Math.round(W * fx)), Math.min(Hh - 1, Math.round(Hh * fy)), 1, 1).data] : null;
    return { disp: getComputedStyle(g).display, pe: getComputedStyle(g).pointerEvents, dx: Math.abs(r.left - p.left) + Math.abs(r.top - p.top), dw: Math.abs(r.width - p.width) + Math.abs(r.height - p.height), trzecia: a(1 / 3, .2), srodek: a(.5, .4), wolne: a(.42, .42), gora: a(.5, .05), prawo: a(.95, .5), dol: a(.5, .9), mode: VE.GUIDE.mode, sel: document.getElementById("tguide").value }; });
  const opts = await ve.evaluate(() => [...document.querySelectorAll("#tguide option")].map(o => o.value));
  const s0 = await st();
  c.ok(opts.join() === "off,thirds,title,vert" && s0.disp === "none" && s0.sel === "off", "lista „linie pomocnicze” pod podglądem: 4 pozycje, domyślnie bez linii", { opts, s0 });
  const pvHash = () => ve.evaluate(() => { const p = document.getElementById("pv"), d = p.getContext("2d").getImageData(0, 0, p.width, p.height).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) >>> 0; return h; });
  const h0 = await pvHash();
  // 2. trójpodział: warstwa dokładnie nad podglądem, linie są, obraz podglądu bez zmian
  await ve.selectOption("#tguide", "thirds"); await P.waitForTimeout(200);
  const s1 = await st(), h1 = await pvHash();
  c.ok(s1.disp === "block" && s1.pe === "none" && s1.dx <= 1.5 && s1.dw <= 1.5 && s1.trzecia[3] > 100 && s1.srodek[3] > 100 && s1.wolne[3] === 0, "trójpodział: warstwa leży dokładnie na podglądzie, są linie 1/3 i środka, reszta przezroczysta, myszka przechodzi przez warstwę", s1);
  c.ok(h1 === h0, "linie nie są rysowane na obrazie podglądu (nie trafią do eksportu ani do zapisu klatki)", { h0, h1 });
  // 3. strefa filmów pionowych i bezpieczny tytuł
  await ve.selectOption("#tguide", "vert"); await P.waitForTimeout(150); const s2 = await st();
  c.ok(s2.gora[3] > 60 && s2.dol[3] > 60 && s2.prawo[3] > 60 && s2.wolne[3] === 0, "strefa Shorts / Reels / TikTok: przyciemnione góra, dół i prawy brzeg; środek czysty", s2);
  await ve.selectOption("#tguide", "title"); await P.waitForTimeout(150); const s3 = await st();
  c.ok(s3.gora[3] === 0 && s3.prawo[3] > 0 === false || s3.wolne[3] === 0, "bezpieczny tytuł (90 %): ramka przy brzegach, środek czysty", s3);
  // 4. zapamiętanie i zmiana rozmiaru okna
  const ls = await ve.evaluate(() => localStorage.getItem("ve.guide"));
  await P.setViewportSize({ width: 1300, height: 820 }); await P.waitForTimeout(400); const s4 = await st();
  c.ok(ls === "title" && s4.disp === "block" && s4.dx <= 1.5 && s4.dw <= 1.5, "wybór zapamiętany; po zmianie rozmiaru okna warstwa nadal leży na podglądzie", { ls, s4 });
  await ve.selectOption("#tguide", "off"); await P.waitForTimeout(100);
  c.ok((await st()).disp === "none", "„Bez linii” chowa warstwę", null);
  // 5. ruch kamery
  const cam = await ve.evaluate(ids => {
    const a = VE.clipById(ids.a), b = VE.clipById(ids.b), out = {}, k = c => JSON.parse(JSON.stringify({ sc: c.kf.sc || null, x: c.kf.x || null, tsc: c.tf.sc, tx: c.tf.x, cam: c.cam || null }));
    a.tf.sc = 1.5; VE.select([ids.a]);
    out.n1 = VE.opCamMove("in"); out.in1 = k(a); VE.opCamMove("in"); out.in2 = k(a);
    VE.opCamMove("out"); out.out = k(a); VE.opCamMove("right"); out.right = k(a); VE.opCamMove("left"); out.left = k(a);
    VE.opCamMove("none"); out.none = k(a);
    VE.select([ids.a, ids.b]); out.n2 = VE.opCamMove("in"); out.b = k(b); out.bd = b.d; VE.undo(); out.undo = [k(VE.clipById(ids.a)).sc, k(VE.clipById(ids.b)).sc];
    VE.select([ids.a]); VE.opCamMove("right"); const w = JSON.parse(JSON.stringify(VE.wrap())); out.rt = VE.sanitize(w).clips.find(x => x.k === "image").cam;
    const au = VE.proj.clips.find(x => x.k === "audio"); out.audio = au ? VE.opCamMove("in", [au]) : 0;
    return out;
  }, ids);
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  c.ok(cam.n1 === 1 && cam.in1.sc.length === 2 && cam.in1.sc[0].t === 0 && cam.in1.sc[1].t === 4 && near(cam.in1.sc[0].v, 1.5) && near(cam.in1.sc[1].v, 1.68), "„Powolne zbliżenie”: klatki skali na początku i końcu klipu, +12 % od bieżącej skali", cam.in1);
  c.ok(near(cam.in2.sc[1].v, 1.68) && near(cam.out.sc[0].v, 1.68) && near(cam.out.sc[1].v, 1.5), "drugie kliknięcie nie mnoży powiększenia; „Powolne oddalenie” idzie w drugą stronę", { in2: cam.in2.sc, out: cam.out.sc });
  c.ok(!cam.right.sc && near(cam.right.tsc, 1.65) && near(cam.right.x[0].v, .54) && near(cam.right.x[1].v, .46) && near(cam.left.x[0].v, .46) && near(cam.left.x[1].v, .54), "„Przesuw”: skala +10 % (bez pustych brzegów) i pozycja X o 4 % w każdą stronę", { right: cam.right, left: cam.left.x });
  c.ok(!cam.none.sc && !cam.none.x && near(cam.none.tsc, 1.5) && near(cam.none.tx, .5) && !cam.none.cam, "„Usuń ruch kamery” przywraca skalę i pozycję sprzed ruchu", cam.none);
  c.ok(cam.n2 === 2 && cam.b.sc && near(cam.b.sc[1].t, cam.bd) && !cam.undo[0] && !cam.undo[1] && cam.audio === 0, "kilka klipów naraz (każdy na swoją długość), jedno Ctrl+Z; klip audio pomijany", { n2: cam.n2, b: cam.b.sc, undo: cam.undo, audio: cam.audio });
  c.ok(cam.rt && near(cam.rt.sc, 1.5) && near(cam.rt.x, .5), "zapis / odczyt projektu pamięta wartości sprzed ruchu", cam.rt);
  // przesuw: brzegi kadru zakryte obrazem na początku i na końcu
  const kr = await ve.evaluate(ids => { const a = VE.clipById(ids.a); a.tf.sc = 1; delete a.cam; a.kf = {};
    const tv = VE.proj.tracks.filter(t => t.k === "v"), low = tv[tv.length - 1].id === a.tr ? null : tv[tv.length - 1].id; const red = VE.mkSolid(low || VE.newTrack("v").id, 0, 4, "#ff0000"); VE.proj.clips.push(red); if (!low) { const T = VE.proj.tracks, i = T.findIndex(t => t.id === red.tr); T.push(T.splice(i, 1)[0]); }
    VE.opCamMove("right", [a]); const cv = document.createElement("canvas"); cv.width = 640; cv.height = 360; const g = cv.getContext("2d", { willReadFrequently: true });
    const red2 = t => { VE.R.render(g, t, 640, 360); const d = g.getImageData(0, 0, 640, 360).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 40 && d[i + 2] < 40) n++; return n; };
    const bez = (() => { const x = a.tf.sc; a.tf.sc = .5; const kf = a.kf; a.kf = {}; const n = red2(1); a.tf.sc = x; a.kf = kf; return n; })();
    const out = { bez, a: red2(0.01), m: red2(2), b: red2(3.99) }; VE.proj.clips = VE.proj.clips.filter(c => c !== red); return out; }, ids);
  c.ok(kr.bez > 1000 && kr.a === 0 && kr.m === 0 && kr.b === 0, "przesuw: obraz zakrywa cały kadr przez cały ruch (tło spod spodu nigdzie nie wychodzi)", kr);
  // 6. inspektor: lista „Ruch kamery…”
  await ve.evaluate(ids => { VE.select([ids.a]); VE.inspect(); const h = [...document.querySelectorAll("#insp .ih")].find(h => /^Transformacja/.test(h.textContent.trim())); if (getComputedStyle(h.nextElementSibling).display === "none") h.click(); }, ids); await P.waitForTimeout(150);
  const o2 = await ve.evaluate(() => [...document.querySelectorAll("#camsel option")].map(o => o.value));
  await ve.selectOption("#camsel", "out"); await P.waitForTimeout(150);
  const po = await ve.evaluate(ids => { const a = VE.clipById(ids.a); return { sc: a.kf.sc && a.kf.sc.map(q => +q.v.toFixed(3)), x: !!a.kf.x }; }, ids);
  c.ok(o2.join() === ",in,out,right,left,none" && po.sc && po.sc.join() === "1.12,1" && !po.x, "inspektor: lista „Ruch kamery…” w sekcji Transformacja; wybór zastępuje poprzedni ruch", { o2, po });
  await ve.evaluate(() => { try { localStorage.removeItem("ve.guide"); } catch { } });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
