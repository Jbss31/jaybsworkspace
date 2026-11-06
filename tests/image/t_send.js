// Testy połączeń z innymi modułami: „Wyślij do…” przez hub (Image Converter -> Audio Visualizer / Audio Converter / Beat Renamer),
// nowa okładka w silniku Audio Convertera (prawdziwy ffmpeg, jeśli jest), eksport/import presetów.
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const sharp = require("sharp");
const { launch } = require("./harness");

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };
const frameOf = async (page, re) => { for (let i = 0; i < 150; i++) { const f = page.frames().find(x => re.test(x.url())); if (f) return f; await page.waitForTimeout(100); } return null; };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgs-"));
  const f = n => path.join(dir, n);
  await sharp({ create: { width: 800, height: 600, channels: 3, background: "#2050a0" } }).jpeg().toFile(f("foto.jpg"));
  await sharp({ create: { width: 300, height: 300, channels: 3, background: "#c03020" } }).png().toFile(f("logo.png"));

  // --- 1) silnik Audio Convertera: nowa okładka (ffmpeg z systemu) ---
  let ff = null; try { ff = cp.execFileSync("which", ["ffmpeg"]).toString().trim(); } catch {}
  if (ff) {
    const { createEngine } = require(path.join(ROOT, "converter/engine"));
    const E = createEngine({ ffmpegPath: ff });
    cp.execFileSync(ff, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-ar", "44100", f("ton.wav")]);
    await sharp({ create: { width: 64, height: 64, channels: 3, background: "#00ff00" } }).jpeg().toFile(f("stara.jpg"));
    cp.execFileSync(ff, ["-hide_banner", "-loglevel", "error", "-y", "-i", f("ton.wav"), "-i", f("stara.jpg"), "-map", "0:a", "-map", "1:v", "-c:a", "libmp3lame", "-c:v", "copy", "-disposition:v:0", "attached_pic", f("z_okladka.mp3")]);
    await sharp({ create: { width: 500, height: 500, channels: 3, background: "#0000ff" } }).jpeg().toFile(f("nowa.jpg"));
    const out = f("aout"); fs.mkdirSync(out);
    const pic = file => { const p = f("pic_" + path.basename(file) + ".jpg"); cp.execFileSync(ff, ["-hide_banner", "-loglevel", "error", "-y", "-i", file, "-an", "-map", "0:v:0", "-c:v", "copy", "-f", "image2", p]); return p; };
    const job = (input, format, extra) => Object.assign({ id: "a" + Math.random().toString(36).slice(2, 7), input, outDir: out, format, quality: null, bits: "auto", rate: "keep", channels: "keep", dither: "auto", keepTags: true, keepCover: true, norm: null, verify: false }, extra);
    for (const fmt of ["mp3", "flac", "aac"]) {
      const r = await E.start(job(f("ton.wav"), fmt, { coverFile: f("nowa.jpg") }));
      let px = null; try { px = (await sharp(pic(r.out)).raw().toBuffer()).subarray(0, 3); } catch (e) {}
      check("Audio Converter " + fmt + ": nowa okładka zapisana w pliku", r.ok && px && px[2] > 200 && px[0] < 50, r.ok ? [...(px || [])] : r.error);
    }
    let r = await E.start(job(f("z_okladka.mp3"), "mp3", { coverFile: f("nowa.jpg") }));
    let px = (await sharp(pic(r.out)).raw().toBuffer()).subarray(0, 3);
    check("nowa okładka zastępuje okładkę ze źródła (niebieska zamiast zielonej)", r.ok && px[2] > 200 && px[1] < 80 && r.notes.some(n => /zastępuje okładkę ze źródła/.test(n)), [[...px], r.notes]);
    r = await E.start(job(f("z_okladka.mp3"), "mp3"));
    px = (await sharp(pic(r.out)).raw().toBuffer()).subarray(0, 3);
    check("bez nowej okładki: jak dotąd okładka ze źródła", r.ok && px[1] > 200 && px[2] < 80, [...px]);
    r = await E.start(job(f("ton.wav"), "mp3", { outName: "140 BPM – Noc / C" }));
    check("Audio Converter: nazwa z Beat Renamera (znaki niedozwolone zamienione)", r.ok && path.basename(r.out) === "140 BPM – Noc _ C.mp3", r.out);
    r = await E.start(job(f("ton.wav"), "wav", { coverFile: f("nowa.jpg") }));
    check("WAV: okładka pominięta z notatką", r.ok && r.notes.some(n => /nie przechowuje okładki/.test(n)), r.notes);
    fs.writeFileSync(f("zle.jpg.txt"), "x");
    const pl = await E.plan({ format: "mp3", keepCover: true, coverFile: f("zle.jpg.txt") }, { ok: true, hasCover: false, lossless: true, sampleRate: 44100, channels: 1, depth: 16, duration: 2 });
    check("nieprawidłowy plik okładki ignorowany", pl.ok && pl.plan.cover === false, pl.plan && pl.plan.cover);
  } else console.log("  (brak ffmpeg - test okładki w Audio Converterze pominięty)");

  // --- 2) interfejs: konwersja i wysyłanie przez hub ---
  const H = await launch({ w: 1280, h: 800 });
  const { page, st } = H;
  const fr = H.fr;
  st.pick = [f("foto.jpg")]; st.dir = dir; await fr.click("#bAdd");
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 1 && !document.getElementById("bGo").disabled, null, { timeout: 15000 });
  await fr.selectOption("#sPreset", "b-viz"); await page.waitForTimeout(200);
  await fr.click("#bGo"); await fr.waitForSelector("#report", { timeout: 30000 });
  const outJpg = path.join(dir, "foto (2).jpg");
  check("preset 'tło do Visualizera': 1920×1080 JPG", fs.existsSync(outJpg) && (await sharp(outJpg).metadata()).width === 1920, fs.readdirSync(dir));
  check("raport: przycisk 'Wyślij do…'", !!(await fr.$("#rsend")));
  await fr.click("#rsend");
  const items = await fr.$$eval("#smenu button", b => b.map(x => [x.dataset.to, x.disabled]));
  check("menu: 3 moduły, wszystkie dostępne dla JPG", JSON.stringify(items) === '[["visualizer",false],["converter",false],["renamer",false]]', items);
  await fr.click("#smenu button[data-to=visualizer]");
  const vz = await frameOf(page, /modules\/visualizer\/index\.html/);
  await vz.waitForFunction(() => typeof IM !== "undefined" && IM.length === 1, null, { timeout: 15000 });
  check("hub przełączył na Audio Visualizer", await page.evaluate(() => document.body.dataset.view) === "visualizer");
  await vz.waitForFunction(() => document.getElementById("gdl").style.display === "flex", null, { timeout: 8000 }).catch(() => {});
  check("Visualizer: obraz dodany (jak 'Load image…') i galeria otwarta", await vz.evaluate(() => IM.length === 1 && S.imgOn === true && document.getElementById("gdl").style.display === "flex"), await vz.evaluate(() => [IM.length, S.imgOn, document.getElementById("gdl").style.display]));
  check("Visualizer: obraz to wysłany plik (proporcje 16:9)", await vz.evaluate(() => Math.abs(IM[0].width / IM[0].height - 16 / 9) < 0.01), await vz.evaluate(() => [IM[0].width, IM[0].height]));
  check("Visualizer: tryb 'Static background' ustawiony po wysłaniu tła", await vz.evaluate(() => S.imode === "bg" && document.getElementById("imode").value === "bg" && img === IM[0]));
  await page.waitForTimeout(1500);
  const bgpx = await vz.evaluate(() => { const d = c.getImageData(4, 4, 1, 1).data; return [d[0], d[1], d[2]]; });
  const want = [0x20, 0x50, 0xa0].map(v => v * 0.9);
  check("Visualizer: obraz wypełnia ekran jako tło (róg = kolor obrazu)", bgpx.every((v, i) => Math.abs(v - want[i]) < 30), [bgpx, want]);
  check("Visualizer: tło w pełnej rozdzielczości (bez zmniejszania do 1280)", await vz.evaluate(() => !!IM[0].hi && IM[0].hi.width === 1920));
  // drugi raz, gdy Visualizer już działa -> od razu
  await page.evaluate(() => show("image"));
  await fr.press("#report button.pri", "Escape");
  await fr.click("#qlist .row .x button:has-text('➦')"); await fr.click("#smenu button[data-to=visualizer]");
  await vz.waitForFunction(() => IM.length === 2, null, { timeout: 10000 });
  check("wysłanie z wiersza kolejki do działającego Visualizera", true);
  // Audio Converter: nowa okładka
  await page.evaluate(() => show("image"));
  await fr.click("#qlist .row .x button:has-text('➦')"); await fr.click("#smenu button[data-to=converter]");
  const cv = await frameOf(page, /modules\/converter\/index\.html/);
  await cv.waitForFunction(() => !document.getElementById("ncov").hidden, null, { timeout: 15000 });
  check("Audio Converter: nowa okładka pokazana", (await cv.textContent("#ncovn")) === "foto (2).jpg" && await page.evaluate(() => document.body.dataset.view) === "converter");
  check("Audio Converter: ścieżka okładki idzie do zadań", (await cv.evaluate(() => readSettings().coverFile)) === outJpg);
  await cv.click("#ncovx");
  check("Audio Converter: ✕ usuwa nową okładkę", await cv.evaluate(() => document.getElementById("ncov").hidden && readSettings().coverFile === null));
  // Beat Renamer: okładka z bitami
  await page.evaluate(() => show("image"));
  await fr.click("#qlist .row .x button:has-text('➦')"); await fr.click("#smenu button[data-to=renamer]");
  const rn = await frameOf(page, /modules\/renamer\/index\.html/);
  await rn.waitForFunction(() => !document.getElementById("cov").hidden, null, { timeout: 30000 });
  check("Beat Renamer: okładka pokazana, domyślnie folder.jpg (podgląd folderu w Windows)", (await rn.$eval("#covname", x => x.value)) === "folder" && (await rn.textContent("#covn")) === ".jpg" && await rn.evaluate(() => { const e = entries(); return e.length === 1 && e[0].name === "folder.jpg" && e[0].file.size > 1000; }));
  check("Beat Renamer: komunikat po angielsku", /Cover added – it is saved as folder\.jpg together with the beats\./.test(await rn.textContent("#msg")), await rn.textContent("#msg"));
  await rn.selectOption("#covname", "cover");
  check("Beat Renamer: wybór nazwy cover.jpg, zapamiętany", await rn.evaluate(() => entries()[0].name === "cover.jpg" && localStorage.getItem("jaybs_ren_covname") === "cover"));
  await rn.selectOption("#covname", "folder");
  // Beat Renamer -> Audio Converter: bity z nowymi nazwami + okładka
  const wav = f("bit 1.wav");
  { const sr = 8000, n = sr * 8, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) { const t = i / sr, beat = (t * 2.333) % 1 < 0.05 ? 1 : 0.3; b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 220 * t) * 9000 * beat), 44 + i * 2); } fs.writeFileSync(wav, b); }
  await page.evaluate(d => { window.jaybs.pathsFor = fl => [...fl].map(x => d + "/" + x.name); }, dir);
  check("Beat Renamer: przycisk → Audio Converter wyłączony bez bitów", await rn.$eval("#toconv", b => b.disabled && !b.hidden));
  await rn.evaluate(async b => { addFiles([new File([new Uint8Array(b)], "bit 1.wav", { type: "audio/wav" })]); }, [...fs.readFileSync(wav)]);
  await rn.waitForFunction(() => items.length === 1 && items[0].status !== "wait" && items[0].status !== "busy", null, { timeout: 30000 });
  await rn.evaluate(() => { const it = items[0]; it.status = "ok"; it.bpm = 140; it.key = 0; it.title = "Noc"; refresh(); });
  const wantName = await rn.evaluate(() => finalNames()[0].replace(/\.[^.]+$/, ""));
  await rn.click("#toconv");
  await cv.waitForFunction(() => items.some(i => i.outName), null, { timeout: 15000 });
  const ci = await cv.evaluate(() => items.map(i => [i.path, i.outName]));
  check("Audio Converter: bity z Beat Renamera z nowymi nazwami", ci.length === 1 && ci[0][0] === wav && ci[0][1] === wantName && await page.evaluate(() => document.body.dataset.view) === "converter", [ci, wantName]);
  check("Audio Converter: okładka z Beat Renamera ustawiona", (await cv.evaluate(() => readSettings().coverFile)) === outJpg && !(await cv.$eval("#ncov", x => x.hidden)));
  check("Audio Converter: wiersz pokazuje nową nazwę", (await cv.textContent("#rows")).includes("bit 1.wav → " + wantName));
  check("Audio Converter: komunikat po angielsku", /From Beat Renamer: 1 file\(s\) with new names and a cover\./.test(await cv.textContent("#sum")), await cv.textContent("#sum"));
  await cv.click("#ncovx");
  await page.evaluate(() => show("renamer"));
  await rn.evaluate(() => { items.length = 0; document.getElementById("rows").textContent = ""; refresh(); });
  await rn.click("#covx");
  check("Beat Renamer: ✕ usuwa okładkę", await rn.evaluate(() => document.getElementById("cov").hidden && entries().length === 0));
  // TIFF nie pójdzie do Visualizera
  await page.evaluate(() => show("image"));
  await fr.click("[data-tab=format]"); await fr.selectOption("#panel select", "tiff");
  await fr.click("#qlist .row"); await fr.evaluate(() => { for (const b of document.querySelectorAll("#qlist .row .x button")) if (b.textContent === "✕") {} });
  st.pick = [f("logo.png")]; await fr.click("#bAdd");
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 2 && !document.getElementById("bGo").disabled, null, { timeout: 15000 });
  await fr.click("#bGo"); await fr.waitForSelector("#report", { timeout: 30000 }); await fr.press("#report button.pri", "Escape");
  await fr.click("#qlist .row:nth-child(2) .x button:has-text('➦')");
  const t2 = await fr.$$eval("#smenu button", b => b.map(x => [x.dataset.to, x.disabled, x.title]));
  check("TIFF: wszystkie cele wyłączone z wyjaśnieniem", t2.every(x => x[1] && /accepts/.test(x[2])), t2);
  await fr.press("#smenu", "Escape");
  check("Escape zamyka menu", !(await fr.$("#smenu")));
  // hub odrzuca wysyłanie z modułu bez uprawnień (np. z Beat Renamera)
  const nBefore = await vz.evaluate(() => IM.length);
  await rn.evaluate(() => parent.postMessage({ type: "jaybs-send", to: "visualizer", files: [{ name: "x.png", mime: "image/png", data: new Uint8Array(10) }] }, "*"));
  await page.waitForTimeout(500);
  check("hub: wysyłanie z innego modułu odrzucone", (await vz.evaluate(() => IM.length)) === nBefore && await page.evaluate(() => document.body.dataset.view) === "image");
  // engine.readOut: tylko pliki modułu
  let er = null; try { await H.eng.readOut(f("foto.jpg")); } catch (e) { er = e.message; }
  check("readOut: obcy plik odrzucony", /Not a file made/.test(er || ""), er);

  // --- 3) eksport/import presetów ---
  st.saveJson = f("moje.json");
  await fr.click("#bPSave"); await fr.fill("#pname", "Pierwszy"); await fr.press("#pname", "Enter");
  await fr.click("#bPMore"); await fr.click("#smenu button:has-text('Export my presets')"); await page.waitForTimeout(400);
  const ex = JSON.parse(fs.readFileSync(f("moje.json"), "utf8"));
  check("eksport: plik .json z presetem", ex.app === "jaybs-image-presets" && ex.presets.length === 1 && ex.presets[0].name === "Pierwszy" && ex.presets[0].s.format === "tiff", ex);
  ex.presets.push({ name: "Drugi", s: { format: "avif" }, pattern: "{name}-b" });
  ex.presets[0].s.format = "png";
  fs.writeFileSync(f("inne.json"), JSON.stringify(ex));
  st.openJson = f("inne.json");
  await fr.click("#bPMore"); await fr.click("#smenu button:has-text('Import presets')"); await page.waitForTimeout(400);
  const list = await fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_presets")));
  check("import: 1 nowy, 1 zastąpiony", /Imported presets: 1 new, 1 replaced\./.test(await fr.textContent("#sum")) && list.length === 2 && list[0].s.format === "png" && list[1].name === "Drugi" && list[1].pattern === "{name}-b", [await fr.textContent("#sum"), list.map(x => [x.name, x.s.format])]);
  fs.writeFileSync(f("smieci.json"), "{\"a\":1}");
  st.openJson = f("smieci.json");
  await fr.click("#bPMore"); await fr.click("#smenu button:has-text('Import presets')"); await page.waitForTimeout(400);
  check("import złego pliku: czytelny komunikat, presety bez zmian", /not a presets file/.test(await fr.textContent("#sum")) && (await fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_presets")).length)) === 2);
  st.openJson = null;
  await fr.click("#bPMore"); await fr.click("#smenu button:has-text('Import presets')"); await page.waitForTimeout(300);
  check("import anulowany: bez zmian", (await fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_presets")).length)) === 2);

  // --- 4) PL ---
  await page.evaluate(() => JI18N.setLang("pl", { broadcast: true })); await page.waitForTimeout(400);
  await fr.click("#qlist .row:nth-child(1) .x button:has-text('➦')");
  const plm = await fr.textContent("#smenu");
  check("PL: menu wysyłania po polsku", /Wyślij „foto/.test(plm) && /obraz tła/.test(plm) && /nowa okładka/.test(plm), plm);
  await page.screenshot({ path: path.join(process.env.SHOTS || dir, "send_pl.png") });
  await fr.press("#smenu", "Escape");
  await page.evaluate(() => show("converter")); await page.waitForTimeout(200);
  check("Audio Converter po polsku bez zmian (pole okładki ukryte)", await cv.evaluate(() => document.getElementById("ncov").hidden));
  check("brak błędów w konsoli", H.errors.filter(e => !/harness/.test(e)).length === 0, H.errors);
  await H.close();
  console.log(`t_send: ${ok} OK, ${bad} błędów`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
