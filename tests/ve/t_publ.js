// 2026-11-15 (seria E): miniatura z klatki (JPG / PNG) i opis na YouTube z szablonu; oba też w eksporcie seryjnym (pliki obok filmu).
const H = require("./harness"), fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
(async () => {
  const c = H.checker("t_publ");
  const D = path.join(os.tmpdir(), "jaybs-publ"); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
  const ff = a => cp.execFileSync(H.FF, ["-v", "error", "-y", ...a]);
  const tone = (f, d, hz) => ff(["-f", "lavfi", "-i", `sine=f=${hz}:d=${d}`, "-af", "volume=0.5", "-ar", "48000", "-ac", "2", path.join(D, f)]);
  tone("szablon_bit.wav", 5, 220);
  const B1 = "@jaybs 140 Cmin - “Night Drive”", B3 = "untitled_07";
  tone(B1 + ".wav", 4, 330); tone(B3 + ".wav", 3, 550);
  ff(["-f", "lavfi", "-i", "color=c=0x2040ff:s=640x360", "-frames:v", "1", path.join(D, "szablon_obraz.png")]);
  ff(["-f", "lavfi", "-i", "color=c=0xff2020:s=640x360", "-frames:v", "1", path.join(D, B1 + ".png")]);
  const rgb = f => [...cp.execFileSync(H.FF, ["-v", "error", "-i", f, "-vf", "scale=1:1:flags=area", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])];
  const wymiary = f => { const m = /, (\d{2,5})x(\d{2,5})/.exec(cp.spawnSync(H.FF, ["-hide_banner", "-i", f], { encoding: "utf8" }).stderr || ""); return m ? [+m[1], +m[2]] : null; };
  const s = await H.launch({ sciezki: true }); const ve = s.ve, P = s.page;
  await H.importMedia(ve, [path.join(D, "szablon_bit.wav"), path.join(D, "szablon_obraz.png")]);
  await ve.evaluate(async () => {
    const A = [...VE.assets.values()], aud = A.find(a => a.kind === "audio"), img = A.find(a => a.kind === "image");
    VE.proj.w = 1920; VE.proj.h = 1080; VE.proj.name = "Mój bit";
    await VE.opAddAsset(aud.id, 0, null, true); await VE.opAddAsset(img.id, 0, null, true);
    const P = VE.proj, tv = P.tracks.filter(t => t.k === "v").map(t => t.id);
    const im = P.clips.find(c => c.k === "image"); im.d = 5; im.tf.fit = "fill";
    const z = VE.mkViz2(tv[1], 0, 5, aud.id); z.vsrc = "mix"; z.tf.sc = .3; z.tf.x = .82; z.tf.y = .8; P.clips.push(z);
    VE.commit("szablon"); VE.seek(2);
  });
  // 1. klatka w pełnej rozdzielczości, z Visualizerem+ z silnika; po wszystkim program wraca do zwykłej pracy
  const sh = await ve.evaluate(async () => {
    const cv = await VE.frameShot(2, 1920, 1080), g = cv.getContext("2d");
    const bg = [...g.getImageData(200, 200, 1, 1).data].slice(0, 3), d = g.getImageData(1300, 720, 540, 300).data; const u = new Set(); for (let i = 0; i < d.length; i += 4 * 53) u.add(d[i] + d[i + 1] * 256 + d[i + 2] * 65536);
    return { w: cv.width, h: cv.height, bg, viz: u.size, exporting: !!VE.exporting, cls: document.body.classList.contains("exporting"), ex: [...VE.VZ.sess.keys()].filter(k => k.startsWith("ex:")).length };
  });
  c.ok(sh.w === 1920 && sh.h === 1080 && sh.bg[2] > 200 && sh.bg[0] < 80, "klatka 1920×1080 z obrazem projektu", sh);
  c.ok(sh.viz > 6, "na klatce jest Visualizer+ (z silnika w pełnym rozmiarze)", sh);
  c.ok(!sh.exporting && !sh.cls && sh.ex === 0, "po zapisie klatki program wraca do zwykłej pracy (bez blokady, bez silników eksportu)", sh);
  // 2. przycisk „Klatka” → okno → plik JPG 1280×720
  for (const f of fs.readdirSync(H.OUT)) if (/\.(jpg|png|txt)$/i.test(f)) fs.unlinkSync(path.join(H.OUT, f));
  await ve.click("#tshot"); await ve.waitForSelector("#shfm");
  await ve.selectOption("#shfm", "jpg"); await ve.selectOption("#shsz", "1280");
  const dlP = H.MODE === "electron" ? null : P.waitForEvent("download", { timeout: 20000 }).catch(() => null);
  await ve.locator(".ovl .mbox button", { hasText: /^Zapisz/ }).click();
  let file = null;
  if (dlP) { const dl = await dlP; if (dl) { file = path.join(H.OUT, dl.suggestedFilename()); await dl.saveAs(file); } }
  else for (let i = 0; i < 150 && !file; i++) { const f = fs.readdirSync(H.OUT).find(f => f.endsWith(".jpg")); if (f) file = path.join(H.OUT, f); else await P.waitForTimeout(100); }
  await P.waitForTimeout(300);
  const wm = file && fs.existsSync(file) ? wymiary(file) : null, kol = wm ? rgb(file) : null;
  c.ok(file && /Mój bit 0m02s\.jpg$/.test(file) && wm && wm[0] === 1280 && wm[1] === 720 && kol[2] > 150 && kol[0] < 110, "„Klatka” zapisuje JPG 1280×720 z nazwą projektu i czasem; obraz zgodny z projektem", { file, wm, kol });
  const ls = await ve.evaluate(() => VE.lastShot);
  c.ok(ls && ls.bytes > 3000 && ls.bytes < 2097152, "miniatura mieści się w limicie YouTube (2 MB)", ls);
  // 3. szablon opisu: wypełnianie, puste pola, zapamiętanie
  const ds = await ve.evaluate(() => {
    const full = VE.fillDesc(VE.DESC_DEF, { title: "Night Drive", bpm: "140", key: "Cmin", prod: "@jaybs", dur: "2:58" });
    const part = VE.fillDesc("{tytuł} | {bpm} BPM | {klucz}\nprod. {producent}\nStały wiersz\n\n\n\n{nieznane} zostaje", { title: "Bez danych", bpm: "", key: "", prod: "" });
    VE.setDescTpl("Mój szablon {tytuł}"); const a = VE.descTpl(), raw = localStorage.getItem("ve.opisTpl"); VE.setDescTpl(VE.DESC_DEF); return { full, part, a, raw, back: VE.descTpl() === VE.DESC_DEF, rawBack: localStorage.getItem("ve.opisTpl") };
  });
  c.ok(/^Night Drive \| 140 BPM \| Cmin\nprod\. @jaybs\nDługość: 2:58\n\nKup/.test(ds.full) && /#typebeat/.test(ds.full), "opis z szablonu domyślnego: tytuł, BPM, klucz, producent, długość", ds.full);
  c.ok(ds.part === "Bez danych\nStały wiersz\n\n{nieznane} zostaje\n", "puste pola: wiersz i fragmenty „| … |” bez danych są pomijane", ds.part);
  c.ok(ds.a === "Mój szablon {tytuł}" && ds.raw === ds.a && ds.back && ds.rawBack === null, "szablon opisu jest pamiętany (jeden na cały program)", ds);
  // 4. eksport seryjny: miniatura i opis obok każdego filmu
  await ve.click("#bser"); await ve.waitForSelector(".xser");
  await ve.evaluate(m => { if (window.__jpOn) Object.assign(window.__jp, m); }, Object.fromEntries([B1 + ".wav", B3 + ".wav", B1 + ".png"].map(f => [f, path.join(D, f)])));
  await ve.setInputFiles(".xser input[type=file]", [B1 + ".wav", B3 + ".wav", B1 + ".png"].map(f => path.join(D, f)));
  await ve.waitForFunction(() => VE.batchOpen && VE.batchOpen.rows.length === 2, null, { timeout: 60000 });
  await ve.waitForFunction(() => [...VE.assets.values()].every(a => a.state === "ready" || a.state === "err"), null, { timeout: 120000 });
  const ukryty = await ve.evaluate(() => getComputedStyle(document.getElementById("xsdst").closest(".xr")).display);
  await ve.check("#xsth"); await ve.fill("#xstht", "1.5"); await ve.check("#xsds"); await P.waitForTimeout(100);
  const widoczny = await ve.evaluate(() => ({ d: getComputedStyle(document.getElementById("xsdst").closest(".xr")).display, v: document.getElementById("xsdst").value === VE.DESC_DEF }));
  c.ok(ukryty === "none" && widoczny.d !== "none" && widoczny.v, "okno serii: „Miniatura” i „Opis” do zaznaczenia; szablon opisu pokazuje się po zaznaczeniu", { ukryty, widoczny });
  await ve.evaluate(() => { for (const cb of document.querySelectorAll(".xfmts input")) cb.checked = false; });
  await (await ve.$$(".xfmts input"))[0].check();
  await ve.locator(".xser button", { hasText: "Wybierz folder" }).click(); await P.waitForTimeout(200);
  for (const f of fs.readdirSync(H.OUT)) if (/\.(mp4|jpg|png|txt)$/i.test(f)) fs.unlinkSync(path.join(H.OUT, f));
  await ve.locator(".ovl .mbox button", { hasText: /^Eksportuj$/ }).click();
  await ve.waitForFunction(() => VE.lastBatch && !VE.batchRunning, null, { timeout: 900000, polling: 500 });
  const res = await ve.evaluate(() => VE.lastBatch.map(x => [x.title, x.fmt, x.ok, x.msg || "", !!x.side]));
  const pliki = fs.readdirSync(H.OUT).filter(f => /\.(mp4|jpg|txt)$/i.test(f)).sort();
  console.log("  pliki:", pliki.join(" | "));
  const ma = n => pliki.includes(n);
  c.ok(res.length === 6 && res.every(x => x[2]) && ["Night Drive [140 BPM].mp4", "Night Drive [140 BPM].jpg", "Night Drive [140 BPM].txt", "untitled 07.mp4", "untitled 07.jpg", "untitled 07.txt"].every(ma), "seria: obok każdego filmu miniatura .jpg i opis .txt o tej samej nazwie", { res, pliki });
  if (ma("Night Drive [140 BPM].jpg")) {
    const f = path.join(H.OUT, "Night Drive [140 BPM].jpg"), wm2 = wymiary(f), k2 = rgb(f), k3 = rgb(path.join(H.OUT, "untitled 07.jpg"));
    c.ok(wm2 && wm2[0] === 1920 && wm2[1] === 1080 && k2[0] > 150 && k2[2] < 110 && k3[2] > 150 && k3[0] < 110, "miniatura w rozmiarze projektu, z okładką tego bitu (czerwona) albo obrazem szablonu (niebieski)", { wm2, k2, k3 });
    const t1 = fs.readFileSync(path.join(H.OUT, "Night Drive [140 BPM].txt"), "utf8"), t2 = fs.readFileSync(path.join(H.OUT, "untitled 07.txt"), "utf8");
    c.ok(/^﻿Night Drive \| 140 BPM \| Cmin\r\nprod\. @jaybs\r\nDługość: 0:04\r\n/.test(t1) && /^﻿untitled 07\r\nDługość: 0:03\r\n/.test(t2), "opis: dane tego bitu i jego długość; brakujące dane pominięte; plik otwiera się w Notatniku (UTF-8, końce wierszy Windows)", { t1: t1.slice(0, 90), t2: t2.slice(0, 60) });
  }
  const po = await ve.evaluate(() => ({ name: VE.proj.name, n: VE.proj.clips.length, exporting: !!VE.exporting, tok: VE.tokVals }));
  c.ok(po.name === "Mój bit" && po.n === 3 && !po.exporting && po.tok === null, "po serii wraca projekt-szablon", po);
  await ve.locator(".ovl .mbox button", { hasText: "Zamknij" }).click().catch(() => { });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
