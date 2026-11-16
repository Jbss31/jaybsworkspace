// 2026-11-16: czcionki napisów - systemowe, z paczki programu („W programie”), własne z pliku (zostają w programie), brakująca czcionka,
// oczekiwanie na czcionki przed eksportem i zapisem klatki.
const H = require("./harness"), fs = require("fs"), path = require("path"), os = require("os");
(async () => {
  const c = H.checker("t_czcionki");
  // plik czcionki do testu: kopia czcionki z systemu pod własną nazwą (na Windows Georgia, w chmurze DejaVu Serif)
  const zrodla = ["C:\\Windows\\Fonts\\georgiab.ttf", "C:\\Windows\\Fonts\\georgia.ttf", "C:\\Windows\\Fonts\\times.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"];
  const zr = zrodla.find(f => fs.existsSync(f)); if (!zr) { console.log("  brak pliku czcionki w systemie - test pominięty"); c.done([]); return; }
  const D = path.join(os.tmpdir(), "jaybs-czcionki"); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
  const moja = path.join(D, "Moja_Marka.ttf"), zla = path.join(D, "Zepsuta.ttf"), b64 = fs.readFileSync(zr).toString("base64");
  fs.copyFileSync(zr, moja); fs.writeFileSync(zla, Buffer.from("to nie jest czcionka ".repeat(50)));
  const s = await H.launch(); const ve = s.ve, P = s.page;
  await ve.evaluate(async () => { await VE.FONTS.ready; for (const n of [...VE.FONTS.own]) await VE.FONTS.remove(n); });
  await ve.evaluate(() => { VE.proj.w = 1280; VE.proj.h = 720; const tv = VE.proj.tracks.find(t => t.k === "v"), t = VE.mkText(tv.id, 0, 5); Object.assign(t, { txt: "Ag Wq 123", font: "Impact", size: .3, anim: "none", style: "none" }); VE.proj.clips.push(t); VE.commit("t"); VE.select([t.id]); VE.seek(1); VE.inspect(); });
  await P.waitForTimeout(200);
  const grupy = () => ve.evaluate(() => [...document.querySelectorAll("#fontsel optgroup")].map(g => [g.label, g.children.length]));
  // 1. lista czcionek
  const g0 = await grupy();
  c.ok(g0.some(g => g[0] === "Systemowe" && g[1] >= 10), "lista „Czcionka”: grupa „Systemowe” (co najmniej 10)", g0);
  // obraz napisu: liczba i rozkład jasnych pikseli (porównanie czcionek)
  const odcisk = font => ve.evaluate(async font => { const t = VE.proj.clips.find(c => c.k === "text"); t.font = font; await document.fonts.load(`40px "${font}"`).catch(() => { }); const cv = document.createElement("canvas"); cv.width = 640; cv.height = 360; const g = cv.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#000"; g.fillRect(0, 0, 640, 360); VE.R.render(g, 1, 640, 360); const d = g.getImageData(0, 0, 640, 360).data; const col = new Array(64).fill(0); let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 128) { n++; col[((i / 4) % 640) / 10 | 0]++; } return { n, col }; }, font);
  const rozne = (a, b) => a.col.reduce((s, v, i) => s + Math.abs(v - b.col[i]), 0) / Math.max(1, a.n);
  const zast = await odcisk("Nie Ma Takiej Czcionki"), imp = await odcisk("Impact");
  // 2. własna czcionka z pliku
  await ve.setInputFiles("#fontfile", [moja]); await P.waitForTimeout(800);
  const a = await ve.evaluate(async () => { const t = VE.proj.clips.find(c => c.k === "text"); const rec = await new Promise(r => { const q = indexedDB.open("jaybs-ve-fonts"); q.onsuccess = () => { const g = q.result.transaction("fonts").objectStore("fonts").getAll(); g.onsuccess = () => { r(g.result.map(x => [x.name, x.file, x.data.byteLength])); q.result.close(); }; }; }); return { font: t.font, own: [...VE.FONTS.own], rec, grupy: [...document.querySelectorAll("#fontsel optgroup")].map(g => g.label), sel: document.getElementById("fontsel").value }; });
  c.ok(a.font === "Moja Marka" && a.own.join() === "Moja Marka" && a.rec.length === 1 && a.rec[0][0] === "Moja Marka" && a.rec[0][2] > 1000 && a.grupy[0] === "Twoje czcionki" && a.sel === "Moja Marka", "„Dodaj czcionkę z pliku…”: czcionka zapisana w programie (nazwa z pliku), od razu ustawiona w napisie, na liście „Twoje czcionki”", a);
  const own = await odcisk("Moja Marka");
  c.ok(rozne(own, zast) > .15 && rozne(own, imp) > .15, "napis rysuje się nową czcionką (inny kształt niż zastępcza i Impact)", { own_vs_zast: +rozne(own, zast).toFixed(2), own_vs_imp: +rozne(own, imp).toFixed(2) });
  // ponowne dodanie tego samego pliku: podmiana, bez „(2)”; zepsuty plik: komunikat, nic nie dochodzi
  await ve.setInputFiles("#fontfile", [moja]); await P.waitForTimeout(600);
  await ve.setInputFiles("#fontfile", [zla]); await P.waitForTimeout(600);
  const b = await ve.evaluate(() => ({ own: [...VE.FONTS.own], toast: [...document.querySelectorAll(".toast, #toast, .tst")].map(x => x.textContent).join(" | ").slice(0, 300) }));
  c.ok(b.own.join() === "Moja Marka", "ten sam plik drugi raz = podmiana; plik, który nie jest czcionką, nie jest dodawany", b);
  // 3. „W programie” (paczka programu): lista z pliku fonts.js - tu podana w teście
  const pb = await ve.evaluate(async b64 => { VE.FONTS.addBundled([{ n: "Paczka Test", f: "data:font/ttf;base64," + b64, w: 400 }]); VE.inspect(); await new Promise(r => setTimeout(r, 300)); const og = [...document.querySelectorAll("#fontsel optgroup")].find(g => g.label === "W programie"); return { jest: !!og && [...og.children].some(o => o.value === "Paczka Test"), bundled: VE.FONTS.bundled.length }; }, b64);
  const pk = await odcisk("Paczka Test");
  c.ok(pb.jest && rozne(pk, zast) > .15, "czcionki z paczki programu: grupa „W programie”, napis rysuje się nimi", { pb, roznica: +rozne(pk, zast).toFixed(2) });
  // 4. brakująca czcionka (projekt z innego komputera)
  const br = await ve.evaluate(async () => { const t = VE.proj.clips.find(c => c.k === "text"); t.font = "Czcionka Z Innego Kompa"; VE.inspect(); const og = [...document.querySelectorAll("#fontsel optgroup")][0]; const miss = await VE.FONTS.waitProject(); return { label: og.label, opt: og.children[0].textContent, miss }; });
  c.ok(br.label === "Brak na tym komputerze" && /⚠ Czcionka Z Innego Kompa/.test(br.opt) && br.miss.join() === "Czcionka Z Innego Kompa", "czcionka, której brak na tym komputerze: ostrzeżenie na liście; sprawdzenie przed eksportem ją zgłasza", br);
  // 5. zapis klatki czeka na czcionkę i rysuje nią
  const fs1 = await ve.evaluate(async () => { const t = VE.proj.clips.find(c => c.k === "text"); t.font = "Moja Marka"; const cv = await VE.frameShot(1, 640, 360), d = cv.getContext("2d").getImageData(0, 0, 640, 360).data; const col = new Array(64).fill(0); let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 128) { n++; col[((i / 4) % 640) / 10 | 0]++; } return { n, col }; });
  c.ok(rozne(fs1, own) < .08, "zapis klatki (i eksport) używa tej samej czcionki co podgląd", { roznica: +rozne(fs1, own).toFixed(3) });
  // 6. usunięcie czcionki z programu
  await ve.evaluate(() => { VE.select([VE.proj.clips.find(c => c.k === "text").id]); VE.inspect(); }); await P.waitForTimeout(150);
  await ve.locator("#insp button", { hasText: "Usuń tę czcionkę z programu" }).click(); await ve.waitForSelector(".ovl .mbox");
  await ve.locator(".ovl .mbox button", { hasText: /^Usuń$/ }).click(); await P.waitForTimeout(400);
  const u = await ve.evaluate(async () => { const n = await new Promise(r => { const q = indexedDB.open("jaybs-ve-fonts"); q.onsuccess = () => { const g = q.result.transaction("fonts").objectStore("fonts").count(); g.onsuccess = () => { r(g.result); q.result.close(); }; }; }); return { own: VE.FONTS.own.length, db: n, label: [...document.querySelectorAll("#fontsel optgroup")][0].label }; });
  c.ok(u.own === 0 && u.db === 0 && u.label === "Brak na tym komputerze", "„Usuń tę czcionkę z programu”: znika z bazy i z listy; napis pokazuje ostrzeżenie o braku", u);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
