// Seria B (2026-11-12): eksport seryjny - projekt jako szablon, osobny film z każdego bitu (podmiana bitu i okładki, pola w napisach,
// długość = długość bitu, kilka formatów naraz, fragment bitu, folder wybrany w oknie).
const H = require("./harness"), fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
(async () => {
  const c = H.checker("t_seria");
  // pliki: szablon (bit 5 s, obraz niebieski), 3 bity (nazwy jak z Beat Renamera + jedna zwykła), okładka czerwona dla „Night Drive”
  const D = path.join(os.tmpdir(), "jaybs-seria"); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
  const ff = a => cp.execFileSync(H.FF, ["-v", "error", "-y", ...a]);
  const tone = (f, d, hz) => ff(["-f", "lavfi", "-i", `sine=f=${hz}:d=${d}`, "-af", "volume=0.5", "-ar", "48000", "-ac", "2", path.join(D, f)]);
  tone("szablon_bit.wav", 5, 220);
  const B1 = "@jaybs 140 Cmin - “Night Drive”", B2 = "@jaybs 86 Amin - “Cold Blue”", B3 = "untitled_07";
  tone(B1 + ".wav", 4, 330); tone(B2 + ".wav", 3, 440); tone(B3 + ".wav", 2.5, 550);
  ff(["-f", "lavfi", "-i", "color=c=0x2040ff:s=640x360", "-frames:v", "1", path.join(D, "szablon_obraz.png")]);
  ff(["-f", "lavfi", "-i", "color=c=0xff2020:s=640x360", "-frames:v", "1", path.join(D, B1 + ".png")]);
  const s = await H.launch({ sciezki: true }); const ve = s.ve, P = s.page;
  await H.importMedia(ve, [path.join(D, "szablon_bit.wav"), path.join(D, "szablon_obraz.png")]);
  // szablon: obraz na całym kadrze (5 s), bit, Visualizer+ (miks) w rogu, napis z polami
  await ve.evaluate(async () => {
    const A = [...VE.assets.values()], aud = A.find(a => a.kind === "audio"), img = A.find(a => a.kind === "image");
    await VE.opAddAsset(aud.id, 0, null, true); await VE.opAddAsset(img.id, 0, null, true);
    const P = VE.proj, tv = P.tracks.filter(t => t.k === "v").map(t => t.id);
    const im = P.clips.find(c => c.k === "image"); im.d = 5; im.tf.fit = "fill";
    const z = VE.mkViz2(tv[1], 0, 5, aud.id); z.vsrc = "mix"; z.tf.sc = .3; z.tf.x = .82; z.tf.y = .8; P.clips.push(z);
    const t = VE.mkText(tv[0], 0, 5); t.txt = "{tytuł} · {bpm} BPM"; t.y = .12; t.size = .08; P.clips.push(t);
    VE.commit("szablon");
  });
  const tpl = await ve.evaluate(() => ({ dur: VE.projDur(), n: VE.proj.clips.length, ids: VE.proj.clips.map(c => c.id).join(","), txt: VE.fillTokens("{tytuł} · {bpm} BPM") }));
  console.log("  szablon:", JSON.stringify(tpl));
  // 1. dane z nazw (format Beat Renamera i zwykła nazwa)
  const meta = await ve.evaluate(n => n.map(x => VE.beatMeta(x + ".wav")), [B1, B2, B3]);
  c.ok(meta[0].title === "Night Drive" && meta[0].bpm === "140" && meta[0].key === "Cmin" && meta[0].prod === "@jaybs" && meta[1].bpm === "86" && meta[2].title === "untitled 07" && meta[2].bpm === "", "nazwy bitów: „@jaybs 140 Cmin - “Night Drive”” → tytuł, BPM, klucz, producent; zwykła nazwa → tytuł", meta);
  c.ok(await ve.evaluate(() => VE.fillTokens("{tytuł} · {bpm} BPM · {klucz} · {producent}", { title: "X", bpm: "140", key: "Cmin", prod: "@jaybs" })) === "X · 140 BPM · Cmin · @jaybs", "pola w napisach: {tytuł} {bpm} {klucz} {producent}");
  // 2. okno: jedyny klip audio sam zostaje bitem szablonu, dodanie plików, okładka
  await ve.click("#bser"); await ve.waitForSelector(".xser");
  const isBeat = await ve.evaluate(() => VE.proj.clips.filter(c => c.beat).length);
  c.ok(isBeat === 1, "jedyny klip audio oznaczony jako „Bit” szablonu", isBeat);
  await ve.evaluate(m => { if (window.__jpOn) Object.assign(window.__jp, m); }, Object.fromEntries([B1 + ".wav", B2 + ".wav", B3 + ".wav", B1 + ".png"].map(f => [f, path.join(D, f)])));
  await ve.setInputFiles(".xser input[type=file]", [B1 + ".wav", B2 + ".wav", B3 + ".wav", B1 + ".png"].map(f => path.join(D, f)));
  await ve.waitForFunction(() => VE.batchOpen && VE.batchOpen.rows.length === 3, null, { timeout: 60000 }).catch(async e => { console.log("DBG", JSON.stringify(s.errors), await ve.evaluate(() => [VE.batchOpen && VE.batchOpen.rows.length, [...VE.assets.values()].map(a => a.name + ":" + a.kind + ":" + a.state)])); throw e; });
  await ve.waitForFunction(() => [...VE.assets.values()].every(a => a.state === "ready" || a.state === "err"), null, { timeout: 120000 });
  const lista = await ve.evaluate(() => VE.batchOpen.rows.map(r => ({ t: r.title, bpm: r.bpm, k: r.key, cover: !!VE.batchOpen.covers.get(r.base) })));
  c.ok(lista.length === 3 && lista[0].t === "Night Drive" && lista[0].cover && !lista[1].cover, "lista: 3 bity z danymi z nazw, okładka dopasowana do „Night Drive”", lista);
  // formaty: projekt + Shorts; folder
  await ve.evaluate(() => { for (const cb of document.querySelectorAll(".xfmts input")) cb.checked = false; });
  const fl = await ve.$$(".xfmts input"); await fl[0].check(); await fl[3].check(); // Jak w projekcie, Shorts
  await ve.locator(".xser button", { hasText: "Wybierz folder" }).click(); await P.waitForTimeout(200);
  const info = await ve.evaluate(() => [...document.querySelectorAll(".xser .xinfo")].map(e => e.textContent).join("\n"));
  c.ok(/Filmów: 6 \(3 bit\(ów\) × 2 format\(ów\)\)/.test(info) && /Night Drive \[140 BPM\] \(\d+x\d+\)\.mp4/.test(info), "podsumowanie: 6 filmów, przykład nazwy „Night Drive [140 BPM] (…).mp4”", info);
  for (const f of fs.readdirSync(H.OUT)) if (f.endsWith(".mp4")) fs.unlinkSync(path.join(H.OUT, f));
  await ve.locator(".ovl .mbox button", { hasText: /^Eksportuj$/ }).click();
  await ve.waitForFunction(() => VE.lastBatch && !VE.batchRunning, null, { timeout: 900000, polling: 500 });
  const res = await ve.evaluate(() => VE.lastBatch);
  const pliki = fs.readdirSync(H.OUT).filter(f => f.endsWith(".mp4")).sort();
  console.log("  pliki:", pliki.join(" | "));
  c.ok(res.length === 6 && res.every(x => x.ok) && pliki.length === 6, "eksport seryjny: 6 filmów (3 bity × 2 formaty)", res.map(x => [x.title, x.fmt, x.ok, x.msg]));
  const pr = f => JSON.parse(H.ffprobe(["-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration", "-of", "json", path.join(H.OUT, f)]));
  const find = re => pliki.find(f => re.test(f));
  const nd = find(/^Night Drive \[140 BPM\] \(\d+x\d+\)\.mp4$/), ndS = find(/^Night Drive \[140 BPM\] \(Shorts\)\.mp4$/), cb = find(/^Cold Blue \[86 BPM\] \(\d+x\d+\)\.mp4$/), un = find(/^untitled 07/);
  c.ok(nd && ndS && cb && un, "nazwy plików wg wzoru („{tytuł} [{bpm} BPM]” + format)", pliki);
  if (nd && cb && un && ndS) {
    const d = [nd, cb, un].map(f => +(+pr(f).format.duration).toFixed(2)), sh = pr(ndS).streams.find(x => x.codec_type === "video");
    c.ok(Math.abs(d[0] - 4) < .1 && Math.abs(d[1] - 3) < .1 && Math.abs(d[2] - 2.5) < .1, "długość filmu = długość bitu (4 / 3 / 2,5 s)", d);
    c.ok(sh.width === 1080 && sh.height === 1920, "Shorts: 1080×1920", sh);
    // okładka: środek kadru „Night Drive” czerwony, „Cold Blue” niebieski (obraz z szablonu)
    const px = f => { const x = cp.execFileSync(H.FF, ["-v", "error", "-i", path.join(H.OUT, f), "-vf", "select=eq(n\\,30),scale=16:9,format=rgb24", "-frames:v", "1", "-f", "rawvideo", "-"]); const i = (4 * 16 + 8) * 3; return [x[i], x[i + 1], x[i + 2]]; };
    const r1 = px(nd), r2 = px(cb);
    c.ok(r1[0] > 180 && r1[2] < 90 && r2[2] > 180 && r2[0] < 90, "okładka: film „Night Drive” z czerwonym obrazem, „Cold Blue” z obrazem szablonu", { nd: r1, cb: r2 });
    // napis z polami: pas u góry kadru (y 6-18 %) ma biały tekst, inny dla każdego bitu
    const pas = f => cp.execFileSync(H.FF, ["-v", "error", "-i", path.join(H.OUT, f), "-vf", "select=eq(n\\,30),crop=iw:ih*0.12:0:ih*0.06,scale=640:48,format=gray", "-frames:v", "1", "-f", "rawvideo", "-"]);
    const t1 = pas(nd), t2 = pas(cb), jasne = x => x.filter(v => v > 180).length; let roz = 0; for (let i = 0; i < t1.length; i++) roz += Math.abs(t1[i] - t2[i]);
    c.ok(jasne(t1) > 100 && jasne(t2) > 100 && roz / t1.length > 3, "napis „{tytuł} · {bpm} BPM” narysowany i inny dla każdego bitu", { jasne: [jasne(t1), jasne(t2)], roznica: +(roz / t1.length).toFixed(1) });
    cp.execFileSync(H.FF, ["-v", "error", "-y", "-i", path.join(H.OUT, nd), "-vf", "select=eq(n\\,30)", "-frames:v", "1", path.join(H.OUT, "seria_night_drive.png")]);
    cp.execFileSync(H.FF, ["-v", "error", "-y", "-i", path.join(H.OUT, ndS), "-vf", "select=eq(n\\,30)", "-frames:v", "1", path.join(H.OUT, "seria_night_drive_shorts.png")]);
  }
  // 3. szablon po serii nietknięty
  const po = await ve.evaluate(() => ({ dur: VE.projDur(), n: VE.proj.clips.length, ids: VE.proj.clips.map(c => c.id).join(","), tok: VE.tokVals }));
  c.ok(po.dur === tpl.dur && po.n === tpl.n && po.ids === tpl.ids && po.tok === null, "po serii: projekt-szablon bez zmian", po);
  // 4. napis z polami: w podglądzie szablonu wartości z bitu szablonu; projekt bitu - tytuł bitu
  const jp = await ve.evaluate(() => { const T = VE.proj, a = [...VE.assets.values()].find(x => /Cold Blue/.test(x.name)); const p = VE.batchProject(T, a, null, 1, 1.5); const bc = p.clips.find(c => c.beat); return { d: bc.d, in: bc.in, dur: Math.max(...p.clips.map(c => c.s + c.d)), img: p.clips.find(c => c.k === "image").d }; });
  c.ok(Math.abs(jp.d - 1.5) < 1e-6 && jp.in === 1 && Math.abs(jp.dur - 1.5) < 1e-6 && Math.abs(jp.img - 1.5) < 1e-6, "fragment bitu (od 1 s, 1,5 s): bit i klipy na całej długości mają 1,5 s", jp);
  await ve.locator(".ovl .mbox button", { hasText: "Zamknij" }).click().catch(() => { });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
