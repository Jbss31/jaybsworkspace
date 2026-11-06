// Testy wzorców nazw i ZIP (etap e): rozwijanie znaczników, bezpieczne nazwy, numerowanie, ZIP z podfolderami i polskimi znakami,
// sprzątanie folderu tymczasowego, istniejący ZIP, oraz cały przebieg w interfejsie (zakładka ZAPIS -> konwersja -> raport).
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const sharp = require("sharp");
const PT = require(path.join(ROOT, "image/core/pattern"));
const { createImageEngine } = require(path.join(ROOT, "image/engine"));
const { launch } = require("./harness");

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };

// odczyt ZIP bez bibliotek: katalog centralny -> nazwy, rozmiary, CRC, flagi; dane sprawdzane z nagłówkami lokalnymi
function readZip(file) {
  const b = fs.readFileSync(file), e = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const n = b.readUInt16LE(e + 10), cdOff = b.readUInt32LE(e + 16), out = [];
  const { crcUpdate } = require(path.join(ROOT, "image/core/zip"));
  for (let i = 0, p = cdOff; i < n; i++) {
    const fl = b.readUInt16LE(p + 8), crc = b.readUInt32LE(p + 16), size = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42);
    const name = b.toString("utf8", p + 46, p + 46 + nl);
    const lnl = b.readUInt16LE(at + 26), data = b.subarray(at + 30 + lnl, at + 30 + lnl + size);
    out.push({ name, size, utf8: !!(fl & 0x800), crcOk: crcUpdate(0, data) === crc && b.readUInt32LE(at + 14) === crc, data });
    p += 46 + nl;
  }
  return out;
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgn-"));
  const f = n => path.join(dir, n);
  // --- wzorce (czysta logika) ---
  const v = { name: "zdjęcie", ext: "jpg", format: "webp", w: 1920, h: 1080, n: 7, date: "2026-11-06", time: "10-20-30", folder: "Wakacje" };
  check("wzorzec: wymiary", PT.expand("{name}_{w}x{h}", v) === "zdjęcie_1920x1080");
  check("wzorzec: numer z zerami", PT.expand("img-{n:3}", v) === "img-007" && PT.expand("{n}", v) === "7");
  check("wzorzec: data, godzina, folder, formaty", PT.expand("{folder} {date} {time} {format} {ext}", v) === "Wakacje 2026-11-06 10-20-30 webp jpg");
  check("wzorzec: niedozwolone znaki zamienione", PT.expand("a/b\\c:d*e?f\"g<h>i|j", v) === "a_b_c_d_e_f_g_h_i_j");
  check("wzorzec: nazwy zarezerwowane Windows", PT.expand("CON", v) === "_CON" && PT.expand("nul", v) === "_nul");
  check("wzorzec: kropki i spacje na końcu usunięte", PT.expand("abc. . ", v) === "abc");
  check("wzorzec: pusty -> nazwa źródła", PT.expand("", v) === "zdjęcie" && PT.expand("   ", v) === "zdjęcie");
  check("wzorzec: nieznany znacznik zostaje", PT.expand("{name}-{foo}", v) === "zdjęcie-{foo}");
  check("wzorzec: wielkość liter znaczników bez znaczenia", PT.expand("{NAME}", v) === "zdjęcie");
  check("wzorzec: długość ograniczona", PT.expand("x".repeat(500), v).length === 180);

  // --- silnik ---
  await sharp({ create: { width: 300, height: 200, channels: 3, background: "#4080c0" } }).jpeg().toFile(f("a.jpg"));
  fs.mkdirSync(f("src/Lato/Plaża"), { recursive: true });
  for (const n of ["b.jpg", "Lato/c.jpg", "Lato/Plaża/żółw.jpg"]) fs.copyFileSync(f("a.jpg"), f("src/" + n));
  const eng = createImageEngine({ fork: () => cp.fork(path.join(ROOT, "image/worker.js"), [], { serialization: "advanced" }), pickFiles: async () => [], pickDir: async () => null, pickFolder: async () => [], reveal: () => {}, emit: () => {} });
  const out = f("out"); fs.mkdirSync(out);
  let k = 0;
  const conv = o => eng.start(Object.assign({ id: "n" + (++k), outDir: out, settings: { format: "webp", size: { mode: "percent", percent: 50 } } }, o));
  let r = await conv({ input: f("a.jpg"), pattern: "{name}_{w}x{h}_{n:2}", vars: { w: 150, h: 100, n: 3 } });
  check("silnik: nazwa wg wzorca", r.ok && path.basename(r.out) === "a_150x100_03.webp", r.out);
  const same = [];
  for (let i = 0; i < 3; i++) same.push(await conv({ input: f("a.jpg"), batch: "s1", pattern: "stała" }));
  check("silnik: ta sama nazwa z wzorca -> numerowanie", same.map(x => path.basename(x.out)).join("|") === "stała.webp|stała (2).webp|stała (3).webp", same.map(x => x.out));
  r = await conv({ input: f("a.jpg"), pattern: "../../uciekam", vars: {} });
  check("silnik: wzorzec nie wychodzi poza folder", r.ok && path.dirname(r.out) === out && path.basename(r.out) === ".._.._uciekam.webp", r.out);

  // ZIP z podfolderami
  const jobs = [["src/b.jpg", ""], ["src/Lato/c.jpg", "Lato"], ["src/Lato/Plaża/żółw.jpg", "Lato/Plaża"]];
  for (const [p, rel] of jobs) { r = await conv({ input: f(p), rel, keepTree: true, zip: true, batch: "z1", outDir: null }); check("ZIP: plik do folderu tymczasowego (" + p + ")", r.ok && r.out.includes("jaybs-image-zip"), r); }
  const tmp = path.dirname(path.dirname(path.dirname(r.out)));
  check("ZIP: przed spakowaniem nic nie trafia obok źródeł", !fs.existsSync(f("src/b.webp")));
  let z = await eng.zip({ batch: "z1", outDir: out, name: "zdjęcia {date}", date: "2026-11-06", exists: "number" });
  check("ZIP: zapisany", z.ok && path.basename(z.out) === "zdjęcia 2026-11-06.zip" && z.count === 3, z);
  let e = readZip(z.out);
  check("ZIP: nazwy z podfolderami i polskimi znakami (UTF-8)", e.map(x => x.name).join("|") === "b.webp|Lato/c.webp|Lato/Plaża/żółw.webp" && e.every(x => x.utf8), e.map(x => x.name));
  check("ZIP: sumy kontrolne zgodne", e.every(x => x.crcOk));
  check("ZIP: pliki w środku to poprawne obrazy 150×100", (await Promise.all(e.map(x => sharp(x.data).metadata()))).every(m => m.format === "webp" && m.width === 150));
  check("ZIP: folder tymczasowy usunięty", !fs.existsSync(tmp), tmp);
  let unz = false; try { cp.execFileSync("python3", ["-c", "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(len(z.namelist()))", z.out]); unz = true; } catch {}
  check("ZIP: czytelny dla innego programu (Python zipfile)", unz);
  // drugi ZIP o tej samej nazwie -> numer; tryb nadpisywania -> zastąpienie
  await conv({ input: f("a.jpg"), zip: true, batch: "z2" });
  z = await eng.zip({ batch: "z2", outDir: out, name: "zdjęcia {date}", date: "2026-11-06" });
  check("ZIP: istniejący -> numer (2)", z.ok && path.basename(z.out) === "zdjęcia 2026-11-06 (2).zip", z.out);
  await conv({ input: f("a.jpg"), zip: true, batch: "z3" });
  z = await eng.zip({ batch: "z3", outDir: out, name: "zdjęcia {date}", date: "2026-11-06", exists: "overwrite" });
  check("ZIP: nadpisanie istniejącego", z.ok && path.basename(z.out) === "zdjęcia 2026-11-06.zip" && readZip(z.out).length === 1, z.out);
  await conv({ input: f("a.jpg"), zip: true, batch: "z4", outDir: null });
  z = await eng.zip({ batch: "z4", near: f("a.jpg") });
  check("ZIP bez folderu docelowego: obok pierwszego pliku, domyślna nazwa", z.ok && path.dirname(z.out) === dir && /^images /.test(path.basename(z.out)), z.out);
  z = await eng.zip({ batch: "pusty", outDir: out });
  check("ZIP: pusta partia -> nic", z.ok && z.count === 0);
  z = await eng.zip({ batch: "../zle", outDir: out });
  check("ZIP: niepoprawny identyfikator partii odrzucony", !z.ok);
  eng.dispose();

  // --- interfejs: wzorzec + ZIP w zakładce ZAPIS, konwersja, raport ---
  const H = await launch();
  const { page, fr, st } = H;
  st.pick = [f("a.jpg"), f("src/b.jpg")]; await fr.click("#bAdd");
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 2 && document.getElementById("pbusy").hidden, null, { timeout: 15000 });
  st.dir = out;
  await fr.click("[data-tab=out]");
  await fr.click("#panel button:has-text('Choose…')"); await page.waitForTimeout(300);
  await fr.fill("#ipat", "foto-");
  await fr.click("#panel .toks button:has-text('{n}')");
  await fr.click("#panel .toks button:has-text('{w}')");
  const ex = await fr.textContent("#pex");
  check("UI: przykład nazwy pod polem", ex === "a.jpg → foto-1300.webp", ex);
  await fr.click("#panel label.chk:has-text('Pack into a ZIP file')");
  await fr.fill("#izip", "paczka {n}");
  check("UI: przykład nazwy ZIP", (await fr.textContent("#zex")) === "paczka 2.zip", await fr.textContent("#zex"));
  await fr.click("#bGo"); await fr.waitForSelector("#report", { timeout: 30000 });
  const rep = await fr.textContent("#report");
  check("UI: raport pokazuje ZIP", /ZIP file2 files/.test(rep) && /paczka 2\.zip/.test(rep), rep);
  const zf = path.join(out, "paczka 2.zip");
  check("UI: ZIP z nazwami wg wzorca", fs.existsSync(zf) && readZip(zf).map(x => x.name).sort().join("|") === "foto-1300.webp|foto-2300.webp", fs.existsSync(zf) && readZip(zf).map(x => x.name));
  await fr.click("#report button:has-text('Show in folder')"); await page.waitForTimeout(400);
  check("UI: 'Pokaż w folderze' wskazuje ZIP", st.revealed[st.revealed.length - 1] === zf, st.revealed);
  await fr.press("#report button.pri", "Escape");
  // ustawienia zapamiętane po ponownym otwarciu
  const saved = await fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_settings")).out);
  check("UI: wzorzec i ZIP zapamiętane", saved.pattern === "foto-{n}{w}" && saved.zip === true && saved.zipName === "paczka {n}", saved);
  // polski interfejs: nowe teksty przetłumaczone
  await page.evaluate(() => JI18N.setLang("pl", { broadcast: true })); await page.waitForTimeout(300);
  const pl = await fr.textContent("#panel");
  check("UI PL: zakładka ZAPIS po polsku", /Nazwa pliku/.test(pl) && /Spakuj do pliku ZIP/.test(pl), pl.slice(0, 300));
  check("UI: brak błędów w konsoli", H.errors.length === 0, H.errors);
  await H.close();

  console.log(`t_names: ${ok} OK, ${bad} błędów`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
