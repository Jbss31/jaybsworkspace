// Zrzuty modułu we wszystkich motywach i obu językach (do obejrzenia; nie jest to test z wynikiem OK/błąd).
// Użycie: node tests/image/shots.js <folder_na_zrzuty>
"use strict";
const path = require("path"), fs = require("fs"), os = require("os");
const sharp = require("sharp");
const { launch } = require("./harness");
const { makeSamples } = require("./samples");

(async () => {
  const outDir = process.argv[2] || path.join(os.tmpdir(), "jimg-shots"); fs.mkdirSync(outDir, { recursive: true });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jimgsh-"));
  const S = await makeSamples(sharp, dir);
  const H = await launch({ w: 1280, h: 800 });
  const { page, fr, st } = H;
  st.pick = [S.png, S.gif, S.photo, S.exif, S.svg, S.broken]; await fr.click("#bAdd");
  await fr.waitForFunction(() => document.getElementById("cmp").classList.contains("has") && document.getElementById("pbusy").hidden && !/…/.test(document.getElementById("fA").textContent), null, { timeout: 20000 });
  await fr.selectOption("#panel select", "jpg");
  await fr.waitForFunction(() => /^JPG/.test(document.getElementById("fA").textContent), null, { timeout: 20000 });
  await fr.click("#bGo"); await fr.waitForSelector("#report", { timeout: 30000 });
  for (const lang of ["en", "pl"]) for (const t of [0, 9, 15]) {
    await page.evaluate(([l, i]) => { JI18N.setLang(l, { broadcast: true }); const s = document.getElementById("theme"); s.value = i; s.dispatchEvent(new Event("change")); }, [lang, t]);
    await page.waitForTimeout(200); await page.screenshot({ path: path.join(outDir, `report_${lang}_${t}.png`) });
  }
  await fr.press("#report button.pri", "Escape");
  await fr.click("#qlist .row:nth-child(3)"); await fr.waitForFunction(() => document.getElementById("pbusy").hidden && /^JPG · 1200/.test(document.getElementById("fA").textContent), null, { timeout: 20000 });
  await fr.click("#zIn"); await fr.click("#zIn"); await page.mouse.move(5, 5);
  // opcjonalnie: inna zakładka ustawień (TAB=size|edit|out|meta|ico|mark|names|presets) z przykładowymi ustawieniami
  const TAB = process.env.TAB;
  await page.evaluate(() => JI18N.setLang("en", { broadcast: true })); await page.waitForTimeout(200);
  if (TAB === "size") { await fr.click("[data-tab=size]"); await fr.selectOption("#panel select >> nth=0", "igpt"); await page.waitForTimeout(800); }
  if (TAB === "edit") { await fr.click("[data-tab=edit]"); await fr.click("#panel .seg button:has-text('90° ↻')"); await fr.selectOption("#panel select >> nth=0", "margins"); await fr.selectOption("#panel select >> nth=-1", "300"); await page.waitForTimeout(800); }
  if (TAB === "out") { await fr.click("[data-tab=out]"); await page.waitForTimeout(300); }
  if (TAB === "meta") { await fr.click("[data-tab=meta]"); await fr.click("#panel label.chk >> nth=0"); await fr.selectOption("#panel select >> nth=0", "keep"); await page.waitForTimeout(800); }
  if (TAB === "mark") { await fr.click("[data-tab=mark]"); await fr.click("#panel .seg button:has-text('text')"); await fr.fill("#mtext", "© Jaybs 2026"); await fr.click("#panel .pgrid button >> nth=8"); await fr.click("#zFit").catch(() => {}); await page.waitForTimeout(1500); }
  if (TAB === "names") { await fr.click("[data-tab=out]"); await fr.fill("#ipat", "{name}_{w}x{h}"); await fr.click("#panel label.chk:has-text('Pack into a ZIP file')"); await page.waitForTimeout(400); }
  if (TAB === "presets") { await fr.selectOption("#sPreset", "b-spotify"); await page.waitForTimeout(1500); }
  if (TAB === "ico") { await fr.selectOption("#panel select >> nth=0", "ico"); await page.waitForTimeout(1200); }
  const n = await page.evaluate(() => JTHEMES.names.length);
  for (const lang of ["en", "pl"]) {
    await page.evaluate(l => JI18N.setLang(l, { broadcast: true }), lang); await page.waitForTimeout(200);
    for (let t = 0; t < n; t++) {
      await page.evaluate(i => { const s = document.getElementById("theme"); s.value = i; s.dispatchEvent(new Event("change")); }, t);
      await page.waitForTimeout(120);
      await page.screenshot({ path: path.join(outDir, `img_${lang}_${t}.png`) });
    }
  }
  console.log("errors:", H.errors);
  await H.close(); fs.rmSync(dir, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(1); });
