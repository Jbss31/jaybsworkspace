// Etap c: odsłuch. Każdy format (WAV 16/24/float, MP3, FLAC, OGG, Opus, M4A, AIFF 16/24, AIFC sowt i float) dekoduje się i gra:
// sprawdzana częstotliwość (440 Hz) i długość zdekodowanego dźwięku. Fala (rysunek, klik = od tego miejsca), Spacja / Enter, pętla, głośność
// (klawisze, dwuklik, zapamiętanie), „Odsłuch po kliknięciu” wł./wył., dwuklik, szybkie strzałki (gra sampel pod kursorem), uszkodzony plik,
// plik usunięty z dysku, mini-odtwarzacz huba (tytuł, ■, ▶) i wyłączność odtwarzania między modułami, PL.
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const FF = process.env.FFMPEG || "ffmpeg";
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-slo-")), DIR = path.join(ROOT, "Odsluch");
fs.mkdirSync(DIR, { recursive: true });
const ff = (args, out) => { try { cp.execFileSync(FF, ["-loglevel", "error", "-y", ...args, path.join(DIR, out)], { stdio: "pipe" }); return true; } catch (e) { return false; } };
const sine = (d, ch = 2, sr = 44100) => ["-f", "lavfi", "-i", `sine=f=440:d=${d}:sample_rate=${sr},volume=0.5`, "-ac", String(ch)];
const FORMATY = [
  ["01 wav s16.wav", [...sine(1.5), "-c:a", "pcm_s16le"]], ["02 wav s24.wav", [...sine(1.5, 1, 48000), "-c:a", "pcm_s24le"]],
  ["03 wav float.wav", [...sine(1.5), "-c:a", "pcm_f32le"]], ["04 mp3.mp3", [...sine(1.5), "-c:a", "libmp3lame", "-b:a", "192k"]],
  ["05 flac.flac", [...sine(1.5), "-c:a", "flac"]], ["06 ogg.ogg", [...sine(1.5), "-c:a", "libvorbis"]],
  ["07 opus.opus", [...sine(1.5, 2, 48000), "-c:a", "libopus"]], ["08 m4a.m4a", [...sine(1.5), "-c:a", "aac", "-b:a", "160k"]],
  ["09 aiff s16.aiff", [...sine(1.5), "-c:a", "pcm_s16be"]], ["10 aiff s24.aif", [...sine(1.5, 1, 48000), "-c:a", "pcm_s24be"]],
  ["11 aifc sowt.aif", [...sine(1.5), "-c:a", "pcm_s16le", "-f", "aiff"]], ["12 aifc float.aif", [...sine(1.5), "-c:a", "pcm_f32be", "-f", "aiff"]]
];
const ok = {}, brak = [];
for (const [n, a] of FORMATY) (ff(a, n) ? ok[n] = 1 : brak.push(n));
ff([...sine(10)], "20 dlugi 10s.wav"); ff([...sine(0.4)], "21 krotki petla.wav");
for (let i = 0; i < 8; i++) ff([...sine(0.3)], `30 seria ${i}.wav`);
fs.writeFileSync(path.join(DIR, "40 uszkodzony.wav"), Buffer.from("RIFF to nie jest dźwięk ".repeat(50)));
ff([...sine(0.5)], "41 usuniety.wav");

(async () => {
  const c = H.checker("t_odsluch");
  if (brak.length) console.log("uwaga: ffmpeg nie umie zapisać (format pominięty): " + brak.join(", "));
  const s = await H.launch({ lang: "en" }), sl = s.sl;
  await sl.evaluate(async p => SL.lib.add(p), [DIR]); await H.idle(s);
  const n = await sl.evaluate(() => SL.samples.length);
  c.ok(n === Object.keys(ok).length + 12, "pliki testowe w bibliotece", n);
  const idx = name => sl.evaluate(nm => SL.list.view.findIndex(x => x.name + "." + x.ext.toLowerCase() === nm), name);
  const row = async name => { const k = await idx(name); await sl.evaluate(k => { const vp = document.getElementById("vp"); vp.scrollTop = Math.max(0, k * 22 - 60); }, k); await s.page.waitForTimeout(80); return sl.locator(`#win .row[data-i="${k}"]`); };
  const czekaj = name => sl.waitForFunction(nm => { const P = SL.player; return P.cur && P.cur.name + "." + P.cur.ext.toLowerCase() === nm && (P.state === "playing" || P.state === "error"); }, name, { timeout: 15000 }).catch(() => { });
  // częstotliwość z przejść przez zero (środek dźwięku) + długość + głośność
  const analiza = () => sl.evaluate(() => {
    const P = SL.player, b = P.buf; if (!b) return { state: P.state };
    const d = b.getChannelData(0), sr = b.sampleRate, a = Math.floor(d.length * .2), e = Math.floor(d.length * .8);
    let z = 0, rms = 0; for (let i = a + 1; i < e; i++) { if (d[i - 1] < 0 && d[i] >= 0) z++; rms += d[i] * d[i]; }
    return { state: P.state, hz: +(z / ((e - a) / sr)).toFixed(1), dur: +b.duration.toFixed(3), ch: b.numberOfChannels, rms: +Math.sqrt(rms / (e - a)).toFixed(3), t: +P.where().toFixed(3), st: P.stats };
  });

  // 1. każdy format: klik w wiersz = odsłuch (domyślnie włączony)
  c.ok(await sl.evaluate(() => SL.player.auto && document.getElementById("bAuto").classList.contains("on")), "„Odsłuch po kliknięciu” domyślnie włączony");
  const wyn = [];
  for (const nm of Object.keys(ok)) {
    await (await row(nm)).click(); await czekaj(nm); await s.page.waitForTimeout(120);
    const a = await analiza(); wyn.push(nm + ": " + a.state + " " + a.hz + " Hz " + a.dur + " s");
    c.ok(a.state === "playing" && Math.abs(a.hz - 440) < 3 && Math.abs(a.dur - 1.5) < 0.12 && a.rms > 0.02 && a.t > 0, `${nm}: gra, 440 Hz, 1,5 s`, a);
  }
  console.log("formaty: " + wyn.join(" | "));
  const st = await sl.evaluate(() => SL.player.stats);
  console.log(`pomiar: start odsłuchu (odczyt + dekodowanie + start): ${st.startMs} ms (odczyt ${st.readMs} ms, dekodowanie ${st.decodeMs} ms)`);
  c.ok(st.startMs < (H.MODE === "electron" ? 300 : 2000), "odsłuch krótkiego sampla startuje szybko", st);

  // 2. fala: narysowana; klik w 75% długiego sampla = odtwarzanie od 7,5 s
  await (await row("20 dlugi 10s.wav")).click(); await czekaj("20 dlugi 10s.wav"); await s.page.waitForTimeout(200);
  const px = await sl.evaluate(() => { const c = document.getElementById("wv"), g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return { n, w: c.width, h: c.height, lab: document.getElementById("wvl").textContent }; });
  c.ok(px.n > px.w * 4 && /20 dlugi 10s · 0:0\d\.\d\d \/ 0:10\.00/.test(px.lab), "fala narysowana, nazwa i czas nad falą", px);
  const wb = await sl.locator("#wv").boundingBox();
  await sl.locator("#wv").click({ position: { x: wb.width * 0.75, y: wb.height / 2 } }); await s.page.waitForTimeout(150);
  let t = await sl.evaluate(() => SL.player.where());
  c.ok(t > 7.3 && t < 8.2, "klik w falę (75%) = odtwarzanie od 7,5 s", t);
  await H.shot(s.page, "odsluch_fala.png");

  // 3. Spacja zatrzymuje / wznawia od początku; Enter od początku
  await sl.locator("#vp").focus();
  await s.page.keyboard.press("Space"); await s.page.waitForTimeout(100);
  c.ok(await sl.evaluate(() => SL.player.state) === "stopped", "Spacja zatrzymuje");
  await s.page.keyboard.press("Space"); await s.page.waitForTimeout(250);
  t = await sl.evaluate(() => ({ s: SL.player.state, t: SL.player.where() }));
  c.ok(t.s === "playing" && t.t < 1, "Spacja odtwarza wybrany sampel od początku", t);
  await s.page.waitForTimeout(600); await s.page.keyboard.press("Enter"); await s.page.waitForTimeout(100);
  t = await sl.evaluate(() => SL.player.where()); c.ok(t < 0.4, "Enter = od początku", t);
  // przycisk Odtwórz/Stop
  await sl.click("#bPlay"); await s.page.waitForTimeout(100);
  t = await sl.evaluate(() => ({ s: SL.player.state, txt: document.getElementById("bPlay").textContent.trim() }));
  c.ok(t.s === "stopped" && t.txt === "Play", "przycisk zatrzymuje i pokazuje „Play”", t);

  // 4. pętla: krótki sampel 0,4 s gra dalej po 1,2 s; L wyłącza, sampel się kończy
  await (await row("21 krotki petla.wav")).click(); await czekaj("21 krotki petla.wav");
  await sl.locator("#vp").focus(); await s.page.keyboard.press("l");
  c.ok(await sl.evaluate(() => SL.player.loop && document.getElementById("bLoop").classList.contains("on")), "L włącza pętlę");
  await s.page.keyboard.press("Enter"); await s.page.waitForTimeout(1200);
  c.ok(await sl.evaluate(() => SL.player.state) === "playing", "z pętlą sampel 0,4 s gra po 1,2 s");
  await s.page.keyboard.press("l"); await s.page.waitForTimeout(700);
  c.ok(await sl.evaluate(() => !SL.player.loop && SL.player.state === "stopped"), "bez pętli sampel się kończy");

  // 5. głośność: Ctrl+↓ ×2 = 70%, wzmocnienie 0,49, dwuklik = 80%, zapamiętanie
  await s.page.keyboard.press("Enter");   // zmiana głośności w trakcie odsłuchu
  await s.page.keyboard.press("Control+ArrowDown"); await s.page.keyboard.press("Control+ArrowDown"); await s.page.waitForTimeout(250);
  let v = await sl.evaluate(() => ({ v: SL.player.vol, g: +SL.player.gain.gain.value.toFixed(3), lab: document.getElementById("volv").textContent, ls: localStorage.getItem("jaybs_sl_vol") }));
  c.ok(v.v === 70 && Math.abs(v.g - 0.49) < 0.02 && v.lab === "70%" && v.ls === "70", "Ctrl+↓: głośność 70% (wzmocnienie 0,49), zapamiętana", v);
  await sl.dblclick("#vol"); await s.page.waitForTimeout(100);
  c.ok(await sl.evaluate(() => SL.player.vol) === 80, "dwuklik na suwaku = 80%");

  // 6. szybkie strzałki: gra sampel, na którym kursor się zatrzymał (bez „starych” odsłuchów)
  await (await row("30 seria 0.wav")).click(); await czekaj("30 seria 0.wav");
  await sl.locator("#vp").focus();
  for (let i = 0; i < 6; i++) { await s.page.keyboard.press("ArrowDown"); await s.page.waitForTimeout(15); }
  await s.page.waitForTimeout(600);
  v = await sl.evaluate(() => ({ cur: SL.list.view[SL.list.cur].name, pl: SL.player.cur && SL.player.cur.name, s: SL.player.state }));
  c.ok(v.cur === "30 seria 6" && v.pl === "30 seria 6", "po szybkich strzałkach gra sampel pod kursorem", v);

  // 7. „Odsłuch po kliknięciu” wyłączony: klik tylko zaznacza, dwuklik gra
  await sl.click("#bAuto"); await sl.click("#bPlay").catch(() => { }); await s.page.waitForTimeout(100);
  if (await sl.evaluate(() => SL.player.state === "playing")) await sl.click("#bPlay");
  await (await row("01 wav s16.wav")).click(); await s.page.waitForTimeout(400);
  v = await sl.evaluate(() => ({ s: SL.player.state, cur: SL.player.cur && SL.player.cur.name, ls: localStorage.getItem("jaybs_sl_auto") }));
  c.ok(v.s !== "playing" && v.ls === "false", "wyłączony odsłuch po kliknięciu: klik nie gra (zapamiętane)", v);
  await (await row("02 wav s24.wav")).locator("span.nm").dblclick(); await czekaj("02 wav s24.wav");   // dwuklik w nazwę (BPM / tonacja / typ = poprawka)
  c.ok(await sl.evaluate(() => SL.player.state === "playing" && SL.player.cur.name === "02 wav s24"), "dwuklik gra zawsze");
  await sl.click("#bAuto");

  // 8. mini-odtwarzacz huba: tytuł, ■ zatrzymuje, ▶ wznawia; inny moduł zaczyna grać -> Sample Library cichnie
  await s.page.waitForTimeout(300);
  let hub = await s.page.evaluate(() => ({ t: document.querySelector("#mlcd .t").textContent, s: document.querySelector("#mlcd .s").textContent }));
  c.ok(/02 wav s24/.test(hub.t) && /Sample Library/.test(hub.s), "mini-odtwarzacz huba pokazuje sampel i moduł", hub);
  await s.page.click("#mstop"); await s.page.waitForTimeout(200);
  c.ok(await sl.evaluate(() => SL.player.state) === "stopped", "■ w hubie zatrzymuje odsłuch");
  await s.page.click("#mbtn"); await s.page.waitForTimeout(400);
  c.ok(await sl.evaluate(() => SL.player.state) === "playing", "▶ w hubie wznawia odsłuch");
  await s.page.evaluate(() => onNow("loudness", { state: "playing", title: "inny moduł" })); await s.page.waitForTimeout(200);
  c.ok(await sl.evaluate(() => SL.player.state) === "stopped", "gdy inny moduł zaczyna grać, Sample Library cichnie");

  // 9. uszkodzony plik i plik usunięty z dysku: czytelny komunikat, program działa dalej
  await (await row("40 uszkodzony.wav")).click(); await czekaj("40 uszkodzony.wav");
  v = await sl.evaluate(() => ({ s: SL.player.state, st: document.getElementById("status").textContent, lab: document.getElementById("wvl").textContent }));
  c.ok(v.s === "error" && /cannot be played/.test(v.st) && /Cannot play/.test(v.lab), "uszkodzony plik: komunikat zamiast odsłuchu", v);
  fs.unlinkSync(path.join(DIR, "41 usuniety.wav"));
  await (await row("41 usuniety.wav")).click(); await czekaj("41 usuniety.wav");
  v = await sl.evaluate(() => document.getElementById("status").textContent);
  c.ok(/File not found on disk/.test(v), "plik usunięty z dysku: komunikat", v);
  await (await row("01 wav s16.wav")).click(); await czekaj("01 wav s16.wav");
  c.ok(await sl.evaluate(() => SL.player.state) === "playing", "po błędzie kolejny sampel gra normalnie");
  // ponowne kliknięcie znanego sampla: z pamięci (bez czytania pliku)
  await (await row("02 wav s24.wav")).click(); await czekaj("02 wav s24.wav"); await (await row("01 wav s16.wav")).click(); await czekaj("01 wav s16.wav");
  v = await sl.evaluate(() => SL.player.stats);
  c.ok(v.cached === true, "ponowny odsłuch z pamięci (bez czytania pliku)", v);

  // 10. diagnostyka i PL
  const dg = await sl.evaluate(() => SL.diag.report());
  c.ok(/Preview: playing/.test(dg) && /decode/.test(dg), "raport diagnostyczny opisuje odsłuch", dg.split("\n").filter(l => /Preview|decode/.test(l)));
  await s.page.evaluate(() => JI18N.hub("pl")); await s.page.waitForTimeout(400);
  v = await sl.evaluate(() => ({ play: document.getElementById("bPlay").textContent.trim(), loop: document.getElementById("bLoop").textContent.trim(), auto: document.getElementById("bAuto").textContent.trim(), vol: document.querySelector("label[title] ").textContent }));
  c.ok(v.play === "Zatrzymaj" && v.loop === "Pętla" && v.auto === "Odsłuch po kliknięciu", "PL: przyciski odtwarzacza", v);
  await sl.click("#bPlay"); await s.page.waitForTimeout(150);
  c.ok(await sl.evaluate(() => document.getElementById("bPlay").textContent.trim()) === "Graj", "PL: „Graj” po zatrzymaniu");
  await H.shot(s.page, "odsluch_pl.png");
  const errs = s.errors.slice(); await s.close();
  try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { }
  c.done(errs);
})().catch(e => { console.error(e); try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { } process.exit(2); });
