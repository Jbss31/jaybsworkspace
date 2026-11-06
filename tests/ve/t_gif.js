// Etap 27: eksport GIF z Video Editora (okno eksportu, prawdziwy ffmpeg: FFV1 -> paleta -> GIF).
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const FFP = process.env.FFPROBE || "ffprobe";
const gifDirs = () => fs.readdirSync(os.tmpdir()).filter(f => f.startsWith("jaybs-gif-"));
(async () => {
  const c = H.checker("t_gif");
  // 0. walidacja po stronie procesu głównego (bez okna)
  const V = require(path.join(H.ROOT, "converter/video")).createVideoExporter({ ffmpegPath: H.FF, isMedia: () => true });
  const bad = async o => { try { await V.begin(Object.assign({ fmt: "gif", out: path.join(H.OUT, "x.gif"), w: 480, h: 270, fps: 15, frames: 10 }, o)); return "przyjęte"; } catch (e) { return e.message; } };
  const v1 = await bad({ fps: 30 }), v2 = await bad({ out: path.join(H.OUT, "x.mp4") }), v3 = await bad({ w: 4000 }), v4 = await bad({ mix: { items: [] } });
  c.ok(/klatek/.test(v1) && /ścieżka/.test(v2) && /Rozmiar GIF/.test(v3) && /dźwięku/.test(v4), "GIF: niepoprawne parametry odrzucone (kl./s, rozszerzenie, rozmiar, dźwięk)", [v1, v2, v3, v4]);
  for (const s of fs.readdirSync(os.tmpdir()).filter(f => f.startsWith("jaybs-gif-"))) fs.rmSync(path.join(os.tmpdir(), s), { recursive: true, force: true });

  const s = await H.launch(); const ve = s.ve, P = s.page;
  await H.importMedia(ve, ["k1.webm", "mid.webm"]);
  await ve.evaluate(async () => { const as = [...VE.assets.values()]; let t = 0; for (const a of as) { await VE.opAddAsset(a.id, t, null, true); t += a.dur; } VE.seek(2); });
  await ve.click("#bviz2"); await P.waitForTimeout(200);
  c.ok((await ve.$eval("#bexp", e => e.textContent.trim())) === "Eksport", "przycisk na pasku: „Eksport” (MP4 / GIF)");
  // 1. okno eksportu: przełączenie na GIF chowa opcje MP4, pokazuje szerokość i kl./s
  const open = async () => { await ve.click("#bexp"); await ve.waitForSelector("#xfm"); };
  const vis = () => ve.evaluate(() => { const v = id => { const e = document.getElementById(id); return e && e.parentNode.style.display !== "none"; }; const ss = [...document.querySelectorAll(".ovl .mbox select")]; return { gw: v("xgw"), gf: v("xgf"), hidden: ss.filter(x => x.parentNode.style.display === "none").length, info: document.querySelector(".ovl .xinfo").textContent }; });
  await open();
  let st = await vis();
  c.ok(!st.gw && !st.gf && /Klipów dźwiękowych/.test(st.info), "domyślnie MP4: opcje GIF ukryte", st);
  await ve.selectOption("#xfm", "gif"); await P.waitForTimeout(80); st = await vis();
  c.ok(st.gw && st.gf && st.hidden === 4 && /^Wynik: GIF 480×270 · 15 kl\./.test(st.info) && /zapętlony\nBez dźwięku\./.test(st.info), "GIF: szerokość 480, 15 kl./s, bez dźwięku; opcje MP4 ukryte", st);
  // cały projekt = 46 s -> ostrzeżenie o długim GIF z szacunkiem
  await ve.selectOption(".ovl .mbox select >> nth=1", "all"); await P.waitForTimeout(50); st = await vis();
  c.ok(/⚠ Długi GIF: plik może mieć nawet ok\. \d+ MB \(zależy od treści\)/.test(st.info), "zakres > 30 s: ostrzeżenie z szacunkiem rozmiaru", st.info);
  await ve.selectOption("#xgw", "proj"); await P.waitForTimeout(50); st = await vis();
  c.ok(/GIF 1920×1080/.test(st.info), "„Jak w projekcie” = 1920×1080 (limit 1920 px)", st.info);
  await ve.locator(".ovl .mbox button", { hasText: "Anuluj" }).click(); await P.waitForTimeout(150);
  // 2. eksport GIF 1-3 s (przez wideo + Visualizer+), 480 px, 15 kl./s
  for (const f of fs.readdirSync(H.OUT)) if (/\.(gif|mp4|part)$/.test(f)) fs.unlinkSync(path.join(H.OUT, f));
  await ve.evaluate(() => { VE.proj.ioIn = 1; VE.proj.ioOut = 3; VE.redraw(); });
  await open(); await ve.selectOption("#xfm", "gif"); await ve.selectOption(".ovl .mbox select >> nth=1", "io");
  const t0 = Date.now(); await ve.locator(".ovl .mbox button", { hasText: /Eksportuj/ }).click();
  let sawPal = false;
  for (let i = 0; i < 600; i++) { const t = await ve.evaluate(() => { const x = document.querySelector(".ovl .xst"); return { t: x ? x.textContent : "", ex: !!VE.exporting }; }); if (/palety/.test(t.t)) sawPal = true; if (!t.ex && /zakończony|Gotowe|Błąd|nie powiódł/.test(t.t + await ve.evaluate(() => (document.querySelector(".ovl .mbox") || {}).textContent || ""))) break; await P.waitForTimeout(100); }
  const msg = await ve.evaluate(() => (document.querySelector(".ovl .mbox") || {}).textContent || "");
  console.log("  eksport GIF:", ((Date.now() - t0) / 1000).toFixed(1), "s ·", msg.replace(/\s+/g, " ").slice(0, 160));
  const gifs = fs.readdirSync(H.OUT).filter(f => f.endsWith(".gif"));
  c.ok(/Gotowe: .*\.gif/.test(msg) && gifs.length === 1 && sawPal, "eksport GIF zakończony (z etapem „Tworzenie palety…”)", { gifs, sawPal });
  if (gifs.length) {
    const fp = path.join(H.OUT, gifs[0]);
    const pr = JSON.parse(cp.execFileSync(FFP, ["-v", "error", "-count_frames", "-show_entries", "stream=codec_name,width,height,nb_read_frames,r_frame_rate", "-of", "json", fp]).toString()).streams;
    c.ok(pr.length === 1 && pr[0].codec_name === "gif" && pr[0].width === 480 && pr[0].height === 270 && +pr[0].nb_read_frames === 30, "plik: GIF 480×270, 30 klatek (2 s × 15), tylko obraz", pr);
    const buf = fs.readFileSync(fp);
    c.ok(buf.slice(0, 6).toString() === "GIF89a" && buf.includes(Buffer.from("NETSCAPE2.0")) && buf.readUInt16LE(buf.indexOf(Buffer.from("NETSCAPE2.0")) + 14) === 0, "GIF89a, zapętlony w nieskończoność (NETSCAPE2.0, loop=0)");
    console.log("  rozmiar:", (buf.length / 1024).toFixed(0), "KB; szacunek z okna:", (await ve.evaluate(() => VE.gifEstMB(480, 270, 30) * 1024)).toFixed(0), "KB");
    // treść: klatka GIF ≈ render edytora w tej samej chwili (dithering + 256 kolorów -> mała różnica)
    const ref = await ve.evaluate(async () => { const t = 2; await VE.R.seekPlan(t); const cv = document.createElement("canvas"); cv.width = 480; cv.height = 270; const g = cv.getContext("2d"); VE.R.render(g, t, 480, 270, VE.R.exPool || undefined); return Array.from(g.getImageData(0, 0, 480, 270).data.filter((_, i) => i % 4 !== 3 && i % 37 === 0)); });
    const raw = cp.execFileSync(H.FF, ["-v", "error", "-i", fp, "-vf", "select=eq(n\\,15)", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgba", "-"]);
    const gv = Array.from(raw.filter((_, i) => i % 4 !== 3 && i % 37 === 0));
    let d = 0; for (let i = 0; i < Math.min(gv.length, ref.length); i++) d += Math.abs(gv[i] - ref[i]); d /= Math.min(gv.length, ref.length);
    c.ok(gv.length === ref.length && d < 25, "klatka 15 GIF-a ≈ obraz edytora w 2 s (średnia różnica < 25 / 255)", { różnica: +d.toFixed(1) });
    cp.execFileSync(H.FF, ["-v", "error", "-y", "-i", fp, "-vf", "select=eq(n\\,15)", "-frames:v", "1", path.join(H.OUT, "gif_f15.png")]);
  }
  c.ok(gifDirs().length === 0 && !fs.readdirSync(H.OUT).some(f => f.endsWith(".part")), "po eksporcie: brak plików tymczasowych", { tmp: gifDirs() });
  await ve.locator(".ovl .mbox button", { hasText: "Zamknij" }).click();
  // 3. okno pamięta ostatni format (GIF) w tej sesji
  await open(); c.ok((await ve.$eval("#xfm", e => e.value)) === "gif", "okno eksportu pamięta ostatni format (GIF)");
  // 4. anulowanie w trakcie: brak pliku i plików tymczasowych
  await ve.selectOption(".ovl .mbox select >> nth=1", "all"); await ve.selectOption("#xgw", "320");
  for (const f of fs.readdirSync(H.OUT)) if (f.endsWith(".gif")) fs.unlinkSync(path.join(H.OUT, f));
  await ve.locator(".ovl .mbox button", { hasText: /Eksportuj/ }).click();
  await ve.waitForFunction(() => /Klatka \d+/.test((document.querySelector(".ovl .xst") || {}).textContent || ""), null, { timeout: 60000 });
  await ve.locator(".ovl .mbox button", { hasText: "Anuluj eksport" }).click();
  await ve.waitForFunction(() => !VE.exporting, null, { timeout: 60000 }); await P.waitForTimeout(500);
  const cm = await ve.evaluate(() => (document.querySelector(".ovl .xst") || {}).textContent || "");
  c.ok(/anulowany/.test(cm) && !fs.readdirSync(H.OUT).some(f => /\.(gif|part)$/.test(f)) && gifDirs().length === 0, "anulowanie: brak pliku GIF i plików tymczasowych", { cm, tmp: gifDirs() });
  await ve.locator(".ovl .mbox button", { hasText: "Zamknij" }).click();
  // 5. MP4 nadal działa (krótki eksport 1-2 s)
  await ve.evaluate(() => { VE.proj.ioOut = 2; });
  await open(); await ve.selectOption("#xfm", "mp4"); await ve.selectOption(".ovl .mbox select >> nth=1", "io"); await ve.selectOption(".ovl .mbox select >> nth=2", "480");
  await ve.locator(".ovl .mbox button", { hasText: /Eksportuj/ }).click();
  await ve.waitForFunction(() => !VE.exporting && /zakończony|Błąd|nie powiódł/i.test((document.querySelector(".ovl .mbox") || {}).textContent || ""), null, { timeout: 240000 }).catch(() => {});
  const mp4 = fs.readdirSync(H.OUT).filter(f => f.endsWith(".mp4"));
  let pr2 = null; if (mp4.length) pr2 = JSON.parse(cp.execFileSync(FFP, ["-v", "error", "-show_entries", "stream=codec_name", "-of", "json", path.join(H.OUT, mp4[0])]).toString()).streams.map(x => x.codec_name);
  c.ok(mp4.length === 1 && pr2 && pr2.includes("h264") && pr2.includes("aac"), "MP4 po zmianach nadal: H.264 + AAC", pr2);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
