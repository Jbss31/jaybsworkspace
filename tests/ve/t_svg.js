// Import SVG (2026-11-06): pliki użytkownika (tests/dane-lokalne/obrazy/svg) + przypadki trudne: tylko viewBox, jednostki mm, bez rozmiaru,
// uszkodzony plik, plik ze skryptem (nie może się wykonać). SVG zamieniany przy imporcie na obraz: dłuższy bok min. 2048 px (maks. 4096).
// Sprawdza: wymiary, kolor w podglądzie i w eksportowanej klatce, zapis/odczyt projektu ze wskazaniem pliku. .svgz - nieobsługiwany (komunikat).
const H = require("./harness"), N = require("./narzedzia"), fs = require("fs"), path = require("path"), os = require("os");
(async () => {
  const c = H.checker("t_svg"); const s = await H.launch(); const ve = s.ve, P = s.page;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-svg-")), mk = (n, t) => { const f = path.join(tmp, n); fs.writeFileSync(f, t); return f; };
  const sz = {
    tylko_viewbox: mk("tylko_viewbox.svg", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><rect width="100" height="50" fill="#ff0000"/></svg>'),
    px: mk("px.svg", '<svg xmlns="http://www.w3.org/2000/svg" width="400px" height="200"><rect width="400" height="200" fill="#00ff00"/></svg>'),
    mm: mk("mm.svg", '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297"><rect width="210" height="297" fill="#0000ff"/></svg>'),
    bez_rozmiaru: mk("bez_rozmiaru.svg", '<svg xmlns="http://www.w3.org/2000/svg"><rect width="300" height="150" fill="#ffff00"/></svg>'),
    duzy: mk("duzy.svg", '<svg xmlns="http://www.w3.org/2000/svg" width="8000" height="1000"><rect width="8000" height="1000" fill="#ff00ff"/></svg>'),
    skrypt: mk("skrypt.svg", '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" onload="window.__svgHack=1;try{parent.__svgHack=1}catch(e){}"><script>window.__svgHack=2;try{parent.__svgHack=2}catch(e){}</script><rect width="100" height="100" fill="#00ffff"/></svg>'),
    zly: mk("zly.svg", '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect')
  };
  const oczek = { tylko_viewbox: [2048, 1024], px: [2048, 1024], mm: [1448, 2048], bez_rozmiaru: [2048, 1024], duzy: [4096, 512], skrypt: [2048, 2048] };
  await ve.setInputFiles("#fin", Object.values(sz));
  await ve.waitForFunction(n => { const a = [...VE.assets.values()]; return a.length >= n && a.every(x => x.state === "ready" || x.state === "err"); }, Object.keys(sz).length, { timeout: 30000 }).catch(() => { });
  const A = await ve.evaluate(() => Object.fromEntries([...VE.assets.values()].map(a => [a.name.replace(/\.svg$/, ""), { st: a.state, msg: a.msg, w: a.w, h: a.h, kind: a.kind }])));
  for (const [k, [w, h]] of Object.entries(oczek)) c.ok(A[k] && A[k].st === "ready" && A[k].kind === "image" && A[k].w === w && A[k].h === h, `SVG „${k}”: wczytany, ${w}×${h} px`, A[k]);
  c.ok(A.zly && A.zly.st === "err" && /SVG/.test(A.zly.msg), "uszkodzony SVG: czytelny komunikat zamiast zawieszenia", A.zly);
  c.ok(!(await ve.evaluate(() => window.__svgHack)) && !(await P.evaluate(() => window.__svgHack)), "skrypt w SVG się nie wykonał");
  // podgląd i eksport: czerwony SVG (tylko viewBox) na całym kadrze
  const red = await ve.evaluate(async () => { const a = [...VE.assets.values()].find(x => x.name === "tylko_viewbox.svg"); const cl = await VE.opAddAsset(a.id, 0, null, true); cl[0].tf.fit = "stretch"; VE.commit("t"); VE.seek(1); VE.rerender(); return cl[0].id; });
  await N.ustaw(ve, 1);
  const px = await ve.evaluate(() => { const g = document.getElementById("pv").getContext("2d"), d = g.getImageData(0, 0, 8, 8).data; return [d[0], d[1], d[2]]; });
  c.ok(px[0] > 230 && px[1] < 25 && px[2] < 25, "podgląd: SVG narysowany (czerwony)", px);
  const pv = await N.zrzutPodgladu(ve, path.join(H.OUT, "svg_podglad.png"));
  const e = await N.eksport(ve, { fmt: "mp4", t0: .5, t1: 1.5, res: "480" });
  c.ok(e.ok, "eksport MP4 z klipem SVG", e.msg);
  if (e.file) {
    const raw = require("child_process").execFileSync("ffmpeg", ["-v", "error", "-i", e.file, "-vf", "select=eq(n\\,10),scale=8:8", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
    c.ok(raw[0] > 220 && raw[1] < 40 && raw[2] < 40, "eksport: klatka czerwona jak SVG", [raw[0], raw[1], raw[2]]);
  }
  // pliki użytkownika
  const L = N.lokalne(), us = L.svg.filter(f => /\.svg$/i.test(f)), uz = L.svg.filter(f => /\.svgz$/i.test(f));
  if (us.length) {
    await ve.setInputFiles("#fin", H.plikiDoPola(us));
    await ve.waitForFunction(ns => ns.every(n => { const a = [...VE.assets.values()].find(x => x.name === n); return a && (a.state === "ready" || a.state === "err"); }), us.map(f => path.basename(f)), { timeout: 60000 }).catch(() => { });
    const U = await ve.evaluate(names => names.map(n => { const a = [...VE.assets.values()].find(x => x.name === n); return a ? [n, a.state, a.w, a.h, a.msg] : [n, "brak"]; }), us.map(f => path.basename(f)));
    console.log("  SVG użytkownika:", JSON.stringify(U));
    c.ok(U.every(x => x[1] === "ready" && Math.max(x[2], x[3]) >= 2048), `SVG użytkownika (${us.length}): wczytane, dłuższy bok ≥ 2048 px`, U.filter(x => x[1] !== "ready"));
    // pierwszy plik użytkownika na osi -> zrzut do arkusza
    await ve.evaluate(async n => { const a = [...VE.assets.values()].find(x => x.name === n); await VE.opAddAsset(a.id, 2, null, true); }, path.basename(us.find(f => /park|river/.test(f)) || us[0]));
    await N.ustaw(ve, 3); await N.zrzutPodgladu(ve, path.join(H.OUT, "svg_uzytkownika.png"));
  } else console.log("  ℹ brak SVG w tests\\dane-lokalne\\obrazy\\svg");
  if (uz.length) {
    await ve.setInputFiles("#fin", uz.slice(0, 1)); await P.waitForTimeout(500);
    const t = await ve.evaluate(() => document.getElementById("toast").textContent);
    c.ok(/Nieobsługiwany plik/.test(t), ".svgz (spakowany SVG): komunikat „Nieobsługiwany plik” (bez zmian)", t);
  }
  // zapis / odczyt projektu: SVG wskazany ponownie wczytuje się tak samo
  const j = await ve.evaluate(() => JSON.stringify(VE.wrap())); const pf = path.join(H.OUT, "svg_projekt.jaybsv"); fs.writeFileSync(pf, j);
  await ve.evaluate(() => { VE.dirty = false; }); await ve.setInputFiles("#fproj", pf); await P.waitForTimeout(600);
  await ve.setInputFiles("#fin", [sz.tylko_viewbox]);
  await ve.waitForFunction(() => { const a = [...VE.assets.values()].find(x => x.name === "tylko_viewbox.svg"); return a && !a.offline && a.state === "ready"; }, null, { timeout: 15000 }).catch(() => { });
  const r2 = await ve.evaluate(() => { const a = [...VE.assets.values()].find(x => x.name === "tylko_viewbox.svg"); return a && [a.state, a.w, a.h, !!a.offline]; });
  c.ok(r2 && r2[0] === "ready" && r2[1] === 2048 && !r2[3], "odczyt projektu + wskazanie SVG: wczytany ponownie (2048×1024)", r2);
  const dir = N.raportDir("svg"); await N.arkusz([{ file: pv, label: "SVG czerwony (podgląd)" }, ...(fs.existsSync(path.join(H.OUT, "svg_uzytkownika.png")) ? [{ file: path.join(H.OUT, "svg_uzytkownika.png"), label: "SVG użytkownika" }] : [])], path.join(dir, "zrzuty.png"), 2, 480);
  console.log("  raport:", dir);
  fs.rmSync(tmp, { recursive: true, force: true });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
