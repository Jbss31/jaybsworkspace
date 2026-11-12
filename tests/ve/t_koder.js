// Seria A3, krok 1 (2026-11-12): kodowanie obrazu na karcie graficznej (WebCodecs) - do ffmpeg idzie gotowy strumień H.264.
// Na komputerze użytkownika: prawdziwy koder sprzętowy. W środowisku Claude (bez karty): ten sam kod z koderem programowym przeglądarki
// (VE.encHwPref="no-preference") - sprawdza drogę danych, nie szybkość.
const H = require("./harness"), N = require("./narzedzia"), fs = require("fs"), path = require("path"), cp = require("child_process");
(async () => {
  const c = H.checker("t_koder"); const s = await H.launch(); const ve = s.ve, P = s.page;
  const ELECTRON = H.MODE === "electron";
  await H.importMedia(ve, ["k1.webm", "beat.wav"]);
  await ve.evaluate(async () => { const A = [...VE.assets.values()]; for (const a of A) await VE.opAddAsset(a.id, 0, null, true); const z = VE.mkViz2(VE.proj.tracks.find(t => t.k === "v").id, 0, 6, A.find(a => a.kind === "audio").id); z.vz.op = .6; z.vz.blend = "screen"; VE.proj.clips.push(z); VE.commit("t"); });
  const sup = await ve.evaluate(async () => ({ wc: !!window.VideoEncoder, hw: await VE.gpuEncOk({ w: 1280, h: 720, fps: 30 }) }));
  console.log("  WebCodecs:", JSON.stringify(sup));
  if (!ELECTRON) await ve.evaluate(() => { VE.encHwPref = "no-preference"; });
  const gpuOk = await ve.evaluate(() => VE.gpuEncOk({ w: 854, h: 480, fps: 30 }));
  c.ok(sup.wc && gpuOk, ELECTRON ? "karta graficzna koduje H.264 (WebCodecs, sprzętowo)" : "WebCodecs H.264 dostępny (tu: koder programowy zamiast karty)", sup);
  // okno eksportu: pole „Koder” i informacja, który zostanie użyty
  await ve.click("#bexp"); await ve.waitForSelector("#xenc");
  await ve.selectOption(".ovl .mbox select >> nth=2", "480"); await P.waitForTimeout(400);
  const info = await ve.evaluate(() => [...document.querySelectorAll(".ovl .xinfo")].map(e => e.textContent).join("\n"));
  c.ok(/Koder: karta graficzna \(H\.264, ok\. \d+ Mb\/s\)/.test(info), "okno eksportu: „Koder: karta graficzna (H.264, … Mb/s)”", info);
  await ve.selectOption("#xenc", "cpu"); await P.waitForTimeout(100);
  c.ok(/Koder: procesor/.test(await ve.evaluate(() => [...document.querySelectorAll(".ovl .xinfo")].map(e => e.textContent).join("\n"))), "„Procesor” → informacja o x264");
  await ve.locator(".ovl .mbox button", { hasText: "Anuluj" }).click(); await P.waitForTimeout(150);
  // eksport: karta graficzna, potem procesor - porównanie
  const eksport = async (k, io, res, tag) => {
    for (const f of fs.readdirSync(H.OUT)) if (f.endsWith(".mp4")) fs.unlinkSync(path.join(H.OUT, f));
    await ve.evaluate(io => { VE.proj.ioIn = io[0]; VE.proj.ioOut = io[1]; }, io);
    await ve.click("#bexp"); await ve.waitForSelector("#xenc"); await ve.selectOption("#xfm", "mp4");
    await ve.selectOption(".ovl .mbox select >> nth=1", "io"); await ve.selectOption(".ovl .mbox select >> nth=2", res); await ve.selectOption("#xenc", k);
    const t0 = Date.now(); await ve.locator(".ovl .mbox button", { hasText: /Eksportuj/ }).click();
    await ve.waitForFunction(() => !VE.exporting && /zakończony|Błąd|nie powiódł/i.test((document.querySelector(".ovl .mbox") || {}).textContent || ""), null, { timeout: 600000, polling: 200 }).catch(() => { });
    const msg = await ve.evaluate(() => (document.querySelector(".ovl .mbox") || {}).textContent || ""), sek = (Date.now() - t0) / 1000;
    let file = fs.readdirSync(H.OUT).filter(f => f.endsWith(".mp4")).map(f => path.join(H.OUT, f))[0];
    if (file) { const keep = path.join(H.OUT, "koder_" + tag + ".mp4.keep"); fs.renameSync(file, keep); file = keep; } // osobno dla każdego kodera
    const tm = (msg.match(/Średnio na klatkę:[^\n]*?ms(?=[^·]*$)|Średnio na klatkę:.*?czekanie na koder \d+ ms/) || [""])[0];
    await ve.locator(".ovl .mbox button", { hasText: "Zamknij" }).click().catch(() => { });
    const kl = Math.round((io[1] - io[0]) * 30);
    console.log(`  eksport ${tag} (${res}p, ${io[1] - io[0]} s): ${sek.toFixed(1)} s = ${(kl / sek).toFixed(1)} kl./s · ${tm}`);
    return { msg: msg.replace(/\s+/g, " ").slice(0, 600), sek: +sek.toFixed(1), file, tm };
  };
  const wyn = { gpu: await eksport("gpu", [1, 3], "720", "gpu"), cpu: await eksport("cpu", [1, 3], "720", "cpu") };
  const g = wyn.gpu, pr = g.file ? JSON.parse(H.ffprobe(["-v", "error", "-count_frames", "-show_entries", "stream=codec_type,codec_name,width,height,nb_read_frames,r_frame_rate:format=duration", "-of", "json", g.file])) : null;
  const v = pr && pr.streams.find(x => x.codec_type === "video"), a = pr && pr.streams.find(x => x.codec_type === "audio");
  c.ok(/zakończony/.test(g.msg) && /Koder: karta graficzna \(H\.264\)/.test(g.msg), "eksport przez kartę graficzną zakończony (komunikat podaje koder)", g.msg);
  c.ok(v && v.codec_name === "h264" && v.width === 1280 && v.height === 720 && +v.nb_read_frames === 60 && v.r_frame_rate === "30/1" && a && a.codec_name === "aac" && Math.abs(+pr.format.duration - 2) < .1, "plik: H.264 1280×720, 60 klatek, 30 kl./s, AAC, 2 s", pr && pr.streams);
  // obraz: klatka 30 (2 s osi) z obu koderów ≈ podgląd edytora (różnią się tylko stratami kompresji)
  const ref = await ve.evaluate(async () => { const t = 2; await VE.R.seekPlan(t); const cv = document.createElement("canvas"); cv.width = 160; cv.height = 90; const g = cv.getContext("2d"); VE.R.render(g, t, 160, 90, VE.R.exPool || undefined); const d = g.getImageData(0, 0, 160, 90).data, o = []; for (let i = 0; i < d.length; i += 4) o.push(Math.round(.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2])); return o; });
  const roz = {};
  for (const k of ["gpu", "cpu"]) if (wyn[k].file) {
    const x = cp.execFileSync(H.FF, ["-v", "error", "-i", wyn[k].file, "-vf", "select=eq(n\\,30),scale=160:90:flags=area,format=gray", "-frames:v", "1", "-f", "rawvideo", "-"]);
    let dd = 0; for (let i = 0; i < x.length; i++) dd += Math.abs(x[i] - ref[i]); roz[k] = +(dd / x.length).toFixed(1);
    cp.execFileSync(H.FF, ["-v", "error", "-y", "-i", wyn[k].file, "-vf", "select=eq(n\\,30)", "-frames:v", "1", path.join(H.OUT, "koder_" + k + "_klatka30.png")]);
  }
  console.log("  różnica klatki 30 od podglądu edytora (0-255):", JSON.stringify(roz));
  // kolory: przestrzeń barw podana przez koder karty, znaczniki w pliku, różnica w kanałach R/G/B
  const encColor = await ve.evaluate(() => VE.lastEncColor || null);
  const tags = g.file ? JSON.parse(H.ffprobe(["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=color_space,color_range,color_primaries,color_transfer", "-of", "json", g.file])).streams[0] : null;
  const refRGB = await ve.evaluate(async () => { const t = 2; await VE.R.seekPlan(t); const cv = document.createElement("canvas"); cv.width = 160; cv.height = 90; const g = cv.getContext("2d"); VE.R.render(g, t, 160, 90, VE.R.exPool || undefined); return Array.from(g.getImageData(0, 0, 160, 90).data); });
  const kan = {};
  for (const k of ["gpu", "cpu"]) if (wyn[k].file) {
    const x = cp.execFileSync(H.FF, ["-v", "error", "-i", wyn[k].file, "-vf", "select=eq(n\\,30),scale=160:90:flags=area,format=rgba", "-frames:v", "1", "-f", "rawvideo", "-"]);
    const d = [0, 0, 0]; for (let i = 0; i < x.length; i += 4) for (let c2 = 0; c2 < 3; c2++) d[c2] += x[i + c2] - refRGB[i + c2]; kan[k] = d.map(v => +(v / (x.length / 4)).toFixed(1));
  }
  console.log("  kolory: koder karty podał", JSON.stringify(encColor), "· znaczniki w pliku", JSON.stringify(tags), "· średnie przesunięcie R/G/B względem podglądu", JSON.stringify(kan));
  if (ELECTRON) c.ok(!encColor || (tags && tags.color_space && tags.color_space !== "unknown"), "plik z karty ma znaczniki przestrzeni barw (zgodne z koderem)", { encColor, tags });
  c.ok(roz.gpu != null && roz.gpu < 12 && roz.cpu < 12, "klatka z eksportu (karta i procesor) ≈ obraz edytora (średnia różnica < 12)", roz);
  c.ok(/zakończony/.test(wyn.cpu.msg) && /Koder: procesor \(x264\)/.test(wyn.cpu.msg), "eksport „Procesor” nadal działa (x264)", wyn.cpu.msg);
  if (ELECTRON) {
    // dłuższy, cięższy eksport: 1080p, 5 s (film + Visualizer+), oba kodery - prawdziwe porównanie szybkości
    const L = { gpu: await eksport("gpu", [0, 5], "proj", "gpu_1080"), cpu: await eksport("cpu", [0, 5], "proj", "cpu_1080") };
    console.log(`  1080p 5 s: karta ${L.gpu.sek} s, procesor ${L.cpu.sek} s (${(L.cpu.sek / Math.max(.1, L.gpu.sek)).toFixed(2)}×)`);
    c.ok(/zakończony/.test(L.gpu.msg) && /zakończony/.test(L.cpu.msg), "1080p 5 s: oba eksporty zakończone", { gpu: L.gpu.sek, cpu: L.cpu.sek });
  }
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
