// 2026-11-13: napisy SRT - wczytanie .srt / .vtt (UTF-8 i stare polskie Windows-1250) jako klipów tekstowych
// oraz zapis klipów tekstowych do .srt z czasami liczonymi od początku zakresu eksportu.
const H = require("./harness"), fs = require("fs"), path = require("path");
(async () => {
  const c = H.checker("t_napisy"); const s = await H.launch(); const ve = s.ve, P = s.page;
  const dir = path.join(H.OUT, "napisy_wej"); fs.mkdirSync(dir, { recursive: true });
  const srt = "﻿1\r\n00:00:01,000 --> 00:00:03,500\r\n<i>Zażółć gęślą</i> jaźń\r\n\r\n2\r\n00:00:03,000 --> 00:00:05,250\r\n{\\an8}Druga linia\r\nw dwóch wierszach\r\n\r\n3\r\n00:00:07,000 --> 00:00:06,000\r\nzły czas (pomijany)\r\n\r\n4\r\n00:00:08,000 --> 00:00:09,000\r\nKoniec &amp; już\r\n";
  fs.writeFileSync(path.join(dir, "test_utf8.srt"), srt, "utf8");
  // Windows-1250: ą=0xB9 ś=0x9C ż=0xBF ł=0xB3
  const cp = Buffer.concat([Buffer.from("1\r\n00:00:00,500 --> 00:00:02,000\r\nZa"), Buffer.from([0xBF, 0xF3, 0xB3, 0xE6]), Buffer.from(" ") , Buffer.from([0x9C, 0xB9]), Buffer.from("\r\n")]);
  fs.writeFileSync(path.join(dir, "stary_1250.srt"), cp);
  fs.writeFileSync(path.join(dir, "web.vtt"), "WEBVTT\n\n00:01.000 --> 00:02.500 align:center\nNapis VTT\n\nnotatka\n00:03.000 --> 00:04.000\n<c.yellow>Drugi</c>\n");
  // 1. import przez przycisk Importuj (pole pliku)
  await ve.setInputFiles("#fin", [path.join(dir, "test_utf8.srt")]);
  await P.waitForTimeout(600);
  const a = await ve.evaluate(() => { const t = VE.proj.tracks[0], cs = VE.proj.clips.filter(c => c.tr === t.id).sort((x, y) => x.s - y.s); return { tn: t.n, tk: t.k, n: cs.length, cs: cs.map(c => ({ k: c.k, s: c.s, d: +c.d.toFixed(3), txt: c.txt, style: c.style, y: c.y })), assets: VE.assets.size, undo: VE.canUndo ? VE.canUndo() : null }; });
  c.ok(a.tn === "Napisy" && a.tk === "v" && a.n === 3, "plik .srt: nowa ścieżka „Napisy” z 3 klipami (zły czas pominięty)", a);
  c.ok(a.cs[0] && a.cs[0].txt === "Zażółć gęślą jaźń" && a.cs[1].txt === "Druga linia\nw dwóch wierszach" && a.cs[2].txt === "Koniec & już", "teksty bez znaczników <i>, {\\an8}, &amp;; dwa wiersze zachowane; polskie litery", a.cs.map(x => x.txt));
  c.ok(a.cs[0].s === 1 && a.cs[0].d === 2 && a.cs[1].s === 3 && a.cs[1].d === 2.25 && a.cs[2].s === 8 && a.cs.every(x => x.k === "text" && x.style === "outline" && x.y > .8), "czasy z pliku; zachodzący napis skrócony do początku następnego; styl napisów na dole kadru", a.cs);
  c.ok(a.assets === 0, "plik napisów nie trafia do listy mediów", a.assets);
  // jedno cofnięcie usuwa całe napisy
  await ve.evaluate(() => VE.undo()); await P.waitForTimeout(150);
  const u = await ve.evaluate(() => ({ n: VE.proj.clips.length, tr: VE.proj.tracks.map(t => t.n) }));
  c.ok(u.n === 0 && !u.tr.includes("Napisy"), "Ctrl+Z cofa całe wczytanie napisów", u);
  // 2. Windows-1250 i VTT
  await ve.setInputFiles("#fin", [path.join(dir, "stary_1250.srt"), path.join(dir, "web.vtt")]);
  await P.waitForTimeout(600);
  const b = await ve.evaluate(() => VE.proj.clips.filter(c => c.k === "text").sort((x, y) => x.s - y.s).map(c => ({ s: c.s, d: +c.d.toFixed(3), txt: c.txt })));
  c.ok(b.some(x => x.txt === "Zażółć śą" && x.s === .5), "stary polski plik (Windows-1250) odczytany z poprawnymi literami", b);
  c.ok(b.some(x => x.txt === "Napis VTT" && x.s === 1 && x.d === 1.5) && b.some(x => x.txt === "Drugi" && x.s === 3), "plik .vtt (WebVTT) też działa", b);
  // 3. zapis .srt: czasy od początku zakresu, przycięcie, ukryte ścieżki pominięte
  await ve.evaluate(() => { VE.undo(); VE.undo(); });
  await ve.setInputFiles("#fin", [path.join(dir, "test_utf8.srt")]); await P.waitForTimeout(500);
  const t1 = await ve.evaluate(() => VE.srtText(2, 8.5));
  const exp = "1\n00:00:00,000 --> 00:00:01,000\nZażółć gęślą jaźń\n\n2\n00:00:01,000 --> 00:00:03,250\nDruga linia\nw dwóch wierszach\n\n3\n00:00:06,000 --> 00:00:06,500\nKoniec & już\n";
  c.ok(t1.n === 3 && t1.text === exp, "tekst .srt dla zakresu 2–8,5 s: czasy od 0, napisy przycięte do zakresu", t1);
  const t2 = await ve.evaluate(() => { VE.proj.tracks[0].hide = true; const r = VE.srtText(0, 20); VE.proj.tracks[0].hide = false; return r; });
  c.ok(t2.n === 0, "napisy z ukrytej ścieżki nie trafiają do pliku", t2);
  // 4. przycisk „Napisy .srt” w oknie eksportu (zakres I/O) zapisuje plik
  for (const f of fs.readdirSync(H.OUT)) if (f.endsWith(".srt")) fs.unlinkSync(path.join(H.OUT, f));
  await ve.evaluate(() => { VE.proj.ioIn = 2; VE.proj.ioOut = 8.5; VE.proj.name = "Mój film"; VE.commit("io"); });
  await ve.click("#bexp"); await ve.waitForSelector("#xrg"); await ve.selectOption("#xrg", "io");
  const dlP = H.MODE === "electron" ? null : P.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await ve.locator(".ovl .mbox button", { hasText: "Napisy .srt" }).click();
  let file = null;
  if (dlP) { const dl = await dlP; if (dl) { file = path.join(H.OUT, dl.suggestedFilename()); await dl.saveAs(file); } }
  else for (let i = 0; i < 50 && !file; i++) { const f = fs.readdirSync(H.OUT).find(f => f.endsWith(".srt")); if (f) file = path.join(H.OUT, f); else await P.waitForTimeout(100); }
  const txt = file && fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const ovl = await ve.evaluate(() => !!document.querySelector(".ovl"));
  c.ok(file && /Mój film\.srt$/.test(file) && txt.replace(/^﻿/, "").replace(/\r\n/g, "\n") === exp && /\r\n/.test(txt) && !ovl, "„Napisy .srt” w oknie eksportu zapisuje plik (nazwa projektu, zakres I/O, końce wierszy Windows)", { file, txt: txt.slice(0, 120), ovl });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
