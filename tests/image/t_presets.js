// Testy presetów wszystkich ustawień (etap f): wbudowane i własne, gwiazdka przy zmianie, zapis/zastąpienie/usunięcie,
// znak wodny zostaje przy presetach wbudowanych, pamięć po ponownym otwarciu, blokada w czasie konwersji, tłumaczenia.
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const ROOT = process.env.JROOT || path.resolve(__dirname, "../..");
const sharp = require("sharp");
const F = require(path.join(ROOT, "image/core/formats"));
const PR = require(path.join(ROOT, "image/core/presets"));
const { launch } = require("./harness");

let ok = 0, bad = 0;
const check = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log("  ✗ " + name + (extra !== undefined ? " → " + JSON.stringify(extra).slice(0, 300) : "")); } };

(async () => {
  // --- logika ---
  const pl = fs.readFileSync(path.join(ROOT, "shared/lang/pl.image.js"), "utf8");
  for (const p of PR.BUILTIN) {
    const s = PR.fromBuiltin(F, p, null);
    check("wbudowany " + p.id + ": poprawne ustawienia i zgodny sam ze sobą", JSON.stringify(F.sanitize(s)) === JSON.stringify(s) && PR.sameSettings(F, s, PR.fromBuiltin(F, p, s), true));
    check("wbudowany " + p.id + ": nazwa i opis przetłumaczone", pl.includes(JSON.stringify(p.label) + ":") && pl.includes(JSON.stringify(p.tip) + ":"), p.label);
  }
  const sp = PR.fromBuiltin(F, PR.BUILTIN.find(p => p.id === "b-spotify"), { mark: { type: "text", text: "© X" } });
  check("Spotify: JPG 3000×3000 wypełnij, bez metadanych, sRGB", sp.format === "jpg" && sp.size.mode === "px" && sp.size.width === 3000 && sp.size.fit === "fill" && !sp.meta.keep && sp.meta.icc === "srgb");
  check("wbudowany preset zostawia znak wodny", sp.mark.type === "text" && sp.mark.text === "© X");
  const us = PR.sanitizeUser(F, [{ name: "  A  ", s: { format: "png" } }, { name: "" }, null, { id: "u1", name: "B", s: {}, pattern: "{name}-x" }, { id: "u1", name: "C" }]);
  check("własne presety oczyszczane (puste odrzucone, powtórzone id zmienione)", us.length === 3 && us[0].name === "A" && us[0].s.format === "png" && us[1].pattern === "{name}-x" && us[2].id !== "u1", us);

  // --- interfejs ---
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgp-"));
  await sharp({ create: { width: 640, height: 480, channels: 3, background: "#3070b0" } }).jpeg().toFile(path.join(dir, "a.jpg"));
  const H = await launch();
  const { page, st } = H;
  let fr = H.fr;
  st.pick = [path.join(dir, "a.jpg")]; await fr.click("#bAdd");
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 1 && document.getElementById("pbusy").hidden && document.getElementById("cmp").classList.contains("has"), null, { timeout: 15000 });
  const S = () => fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_settings")));
  const optText = () => fr.evaluate(() => { const s = document.getElementById("sPreset"); return s.options[s.selectedIndex].textContent; });
  check("lista presetów: brak + 12 wbudowanych", (await fr.$$eval("#sPreset option", o => o.length)) === 13);
  check("usuwanie wyłączone bez własnego presetu", await fr.$eval("#bPDel", b => b.disabled));
  // znak wodny ustawiony przed presetem
  await fr.click("[data-tab=mark]"); await fr.click("#panel .seg button:has-text('text')"); await fr.fill("#mtext", "© Moje");
  await fr.selectOption("#sPreset", "b-spotify"); await page.waitForTimeout(300);
  let s = await S();
  check("wybór Spotify: ustawienia zmienione", s.s.format === "jpg" && s.s.size.width === 3000 && s.out.preset === "b-spotify", [s.s.format, s.s.size, s.out.preset]);
  check("wybór Spotify: znak wodny zachowany", s.s.mark.type === "text" && s.s.mark.text === "© Moje");
  check("komunikat o ustawieniu presetu", /Preset “Spotify \/ album cover 3000×3000 JPG” is set/.test(await fr.textContent("#sum")), await fr.textContent("#sum"));
  check("bez gwiazdki zaraz po wyborze", !/\*$/.test(await optText()));
  await fr.click("[data-tab=format]");
  check("panel FORMAT pokazuje JPG", (await fr.$eval("#panel select", x => x.value)) === "jpg");
  await fr.waitForFunction(() => /^JPG/.test(document.getElementById("fA").textContent), null, { timeout: 15000 });
  // zmiana suwaka jakości -> gwiazdka
  await fr.evaluate(() => { const r = document.querySelector("#panel input[type=range]"); r.value = 70; r.dispatchEvent(new Event("input")); r.dispatchEvent(new Event("change")); });
  await page.waitForTimeout(300);
  check("zmiana ustawień -> gwiazdka przy nazwie", /\*$/.test(await optText()), await optText());
  // zmiana samego znaku wodnego przy presecie wbudowanym nie daje gwiazdki? (znak wodny nie należy do presetu wbudowanego)
  // zapis własnego
  await fr.click("[data-tab=out]"); await fr.fill("#ipat", "{name}-ok");
  await fr.click("#bPSave"); await fr.waitForSelector("#pdlg");
  await fr.fill("#pname", "Mój preset");
  await fr.press("#pname", "Enter"); await page.waitForTimeout(200);
  let list = await fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_presets")));
  s = await S();
  check("zapis własnego presetu", list.length === 1 && list[0].name === "Mój preset" && list[0].s.jpg.quality === 70 && list[0].pattern === "{name}-ok" && s.out.preset === list[0].id, list);
  check("własny preset wybrany na liście, bez gwiazdki", (await optText()) === "Mój preset");
  check("usuwanie dostępne dla własnego", !(await fr.$eval("#bPDel", b => b.disabled)));
  // inny preset, potem powrót do własnego
  await fr.selectOption("#sPreset", "b-icon"); await page.waitForTimeout(200);
  check("ICO z presetu", (await S()).s.format === "ico");
  await fr.fill("#ipat", "inne");
  await fr.selectOption("#sPreset", list[0].id); await page.waitForTimeout(300);
  s = await S();
  check("powrót do własnego: jakość 70 i wzorzec nazw przywrócone", s.s.format === "jpg" && s.s.jpg.quality === 70 && s.out.pattern === "{name}-ok", [s.s.format, s.s.jpg.quality, s.out.pattern]);
  check("pole wzorca w ZAPIS pokazuje przywrócony wzorzec", (await fr.$eval("#ipat", i => i.value)) === "{name}-ok");
  // zastąpienie: ta sama nazwa
  await fr.click("[data-tab=format]");
  await fr.selectOption("#panel select", "png"); await page.waitForTimeout(200);
  await fr.click("#bPSave"); await fr.waitForSelector("#pdlg");
  check("okno zapisu: nazwa wybranego presetu wpisana, przycisk 'Replace'", (await fr.$eval("#pname", i => i.value)) === "Mój preset" && (await fr.textContent("#pdlg button.pri")) === "Replace");
  await fr.click("#pdlg button.pri"); await page.waitForTimeout(200);
  list = await fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_presets")));
  check("zastąpienie (dalej 1 preset, teraz PNG)", list.length === 1 && list[0].s.format === "png");
  // Escape zamyka okno bez zapisu
  await fr.click("#bPSave"); await fr.waitForSelector("#pdlg"); await fr.fill("#pname", "Drugi"); await fr.press("#pname", "Escape");
  check("Escape: okno zamknięte bez zapisu", !(await fr.$("#pdlg")) && (await fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_presets")).length)) === 1);
  // pamięć po ponownym otwarciu modułu
  // (przeładowanie samej ramki modułu - harness czyści pamięć tylko przy przeładowaniu całego huba)
  await fr.evaluate(() => location.reload()); await page.waitForTimeout(800);
  fr = null; for (let i = 0; i < 100 && !fr; i++) { fr = page.frames().find(x => /modules\/image\/index\.html/.test(x.url())); if (!fr) await page.waitForTimeout(100); }
  await fr.waitForFunction(() => document.getElementById("sPreset").options.length === 14, null, { timeout: 15000 });
  check("po ponownym otwarciu: własny preset na liście i wybrany", (await optText()) === "Mój preset", await optText());
  // usuwanie: dwa kliknięcia
  await fr.click("#bPDel");
  check("pierwsze kliknięcie: prośba o potwierdzenie", (await fr.textContent("#bPDel")) === "🗑 ?" && (await fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_presets")).length)) === 1);
  await fr.click("#bPDel"); await page.waitForTimeout(200);
  check("drugie kliknięcie: usunięty, lista bez presetu", (await fr.evaluate(() => JSON.parse(localStorage.getItem("jaybs_img_presets")).length)) === 0 && (await fr.$eval("#sPreset", x => x.value)) === "");
  // tłumaczenia
  await page.evaluate(() => JI18N.setLang("pl", { broadcast: true })); await page.waitForTimeout(300);
  const names = await fr.$$eval("#sPreset option", o => o.map(x => x.textContent));
  check("PL: nazwy presetów po polsku", names[0] === "— bez presetu —" && names.includes("Internet – lekki WebP (1920 px)"), names.slice(0, 3));
  await fr.click("#bPSave"); await fr.waitForSelector("#pdlg");
  check("PL: okno zapisu po polsku", /ZAPISZ PRESET/.test(await fr.textContent("#pdlg")));
  await page.screenshot({ path: path.join(process.env.SHOTS || dir, "presets_pl.png") });
  await fr.press("#pname", "Escape");
  // Ctrl+Enter = Konwertuj
  st.pick = [path.join(dir, "a.jpg")]; st.dir = dir; await fr.click("#bAdd");
  await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 1 && !document.getElementById("bGo").disabled, null, { timeout: 15000 });
  // zgłoszenie użytkownika: Ctrl+Enter otwierał okno wyboru plików (fokus na kolejce / przycisku) zamiast konwertować
  await sharp({ create: { width: 64, height: 64, channels: 3, background: "#f00" } }).png().toFile(path.join(dir, "inny.png"));
  st.pick = [path.join(dir, "inny.png")];
  for (const sel of ["#queue", "#bAdd", "#qlist .row"]) {
    await fr.focus(sel); await page.keyboard.press("Control+Enter");
    await fr.waitForSelector("#report", { timeout: 30000 });
    check("Ctrl+Enter (fokus: " + sel + "): konwersja, bez okna wyboru plików", /RAPORT|REPORT/.test(await fr.textContent("#report")) && (await fr.$$eval("#qlist .row", r => r.length)) === 1, await fr.$$eval("#qlist .row", r => r.length));
    await fr.press("#report button.pri", "Escape");
    await fr.evaluate(() => document.querySelectorAll("#qlist .row").forEach(() => {}));
    await fr.click("#bRetry").catch(() => {});
    // przygotowanie następnej próby: plik znów do zrobienia
    await fr.evaluate(() => { const b = document.getElementById("bClean"); if (!b.disabled) b.click(); });
    st.pick = [path.join(dir, "a.jpg")]; await fr.click("#bAdd");
    await fr.waitForFunction(() => document.querySelectorAll("#qlist .row").length === 1 && !document.getElementById("bGo").disabled, null, { timeout: 15000 });
    st.pick = [path.join(dir, "inny.png")];
  }
  await fr.focus("#queue"); await page.keyboard.press("Enter"); await page.waitForTimeout(500);
  check("sam Enter na kolejce dalej otwiera wybór plików", (await fr.$$eval("#qlist .row", r => r.length)) === 2);
  check("brak błędów w konsoli", H.errors.length === 0, H.errors);
  await H.close();
  console.log(`t_presets: ${ok} OK, ${bad} błędów`);
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
