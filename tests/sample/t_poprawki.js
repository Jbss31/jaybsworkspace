// Punkt b (po etapie g): ręczna poprawka BPM, tonacji i typu w oknie „Edytuj…” - ×2 / ÷2 (oktawa tempa, np. DnB 87 -> 174), wpisanie BPM,
// „Wykryte”, tonacja, typ, kilka sampli naraz, dwuklik w komórkę, cofanie, zapis po ponownym uruchomieniu, poprawka zostaje po ponownej analizie, PL.
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const FF = process.env.FFMPEG || "ffmpeg";
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-slp2-")), DIR = path.join(ROOT, "Poprawki");
fs.mkdirSync(DIR, { recursive: true });
const drums = bpm => { const P = (60 / bpm).toFixed(6), Q = (30 / bpm).toFixed(6); return `0.7*sin(2*PI*55*mod(t,${P}))*exp(-25*mod(t,${P}))+0.25*sin(2*PI*3000*mod(t,${Q}))*exp(-180*mod(t,${Q}))`; };
const ff = (expr, d, out) => cp.execFileSync(FF, ["-loglevel", "error", "-y", "-f", "lavfi", "-i", `aevalsrc='${expr}':s=44100:d=${d}`, "-ac", "2", "-c:a", "pcm_s16le", path.join(DIR, out)], { stdio: "pipe" });
ff(drums(174), (60 / 174 * 32).toFixed(6), "DnB Break.wav"); ff(drums(140), (60 / 140 * 16).toFixed(6), "Trap Perc Loop.wav");
H.wav(path.join(DIR, "Kick 1.wav"), 300); H.wav(path.join(DIR, "Kick 2.wav"), 300);
const prof = H.MODE === "electron" ? fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-el-")) : null, slDir = H.MODE === "electron" ? null : fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-sl-"));

(async () => {
  const c = H.checker("t_poprawki");
  let s = await H.launch({ lang: "en", profile: prof, slDir }), sl = s.sl;
  await sl.evaluate(async p => SL.lib.add(p), [DIR]); await H.idle(s);
  await sl.waitForFunction(() => SL.ana.total === 4 && SL.ana.done === 4 && !SL.ana.busy, null, { timeout: 90000, polling: 200 });
  await sl.evaluate(() => SL.player.setAuto(false));
  const get = n => sl.evaluate(n => { const x = SL.samples.find(y => y.name === n); return { bpm: x.bpm, key: x.key, kind: x.kind, bpmSrc: x.bpmSrc, keySrc: x.keySrc, auto: x.autoBpm }; }, n);
  const row = async n => sl.locator(`#win .row[data-i="${await sl.evaluate(n => SL.list.view.findIndex(x => x.name === n), n)}"]`);
  c.ok((await get("DnB Break")).bpm === 87, "punkt wyjścia: DnB wykryte jako 87 (zakres 78–156)", await get("DnB Break"));

  // 1. ×2 dla DnB
  await (await row("DnB Break")).click(); await s.page.keyboard.press("t"); await s.page.waitForTimeout(150);
  let v = await sl.evaluate(() => ({ hd: document.getElementById("tagHd").textContent, bpm: document.getElementById("edBpm").value, info: document.getElementById("edInfo").textContent }));
  c.ok(/^Edit: DnB Break/.test(v.hd) && v.bpm === "87" && /detected: 87 BPM/.test(v.info), "okno „Edit”: BPM 87, wykryte wartości w podpowiedzi", v);
  await sl.click("#edX2"); v = await get("DnB Break");
  c.ok(v.bpm === 174 && v.bpmSrc === 4 && v.auto === 87, "×2: 174 BPM (poprawione ręcznie, wykryte nadal 87)", v);
  c.ok(await sl.evaluate(() => document.getElementById("edBpm").value) === "174", "pole BPM w oknie: 174");
  await s.page.keyboard.press("Escape");
  const cell = await sl.evaluate(() => { const k = SL.list.view.findIndex(x => x.name === "DnB Break"); return document.querySelector(`#win .row[data-i="${k}"]`).children[4].textContent; });
  c.ok(cell === "174", "lista pokazuje 174", cell);
  // cofanie / ponawianie
  await sl.locator("#vp").focus(); await s.page.keyboard.press("Control+z"); await s.page.waitForTimeout(100);
  c.ok((await get("DnB Break")).bpm === 87, "Ctrl+Z: z powrotem 87");
  await s.page.keyboard.press("Control+y"); await s.page.waitForTimeout(100);
  c.ok((await get("DnB Break")).bpm === 174, "Ctrl+Y: znowu 174");

  // 2. dwuklik w komórkę BPM: okno z fokusem w polu BPM; wpisanie 141.5 + Enter; „Detected” wraca do wykrytego
  const tr = await row("Trap Perc Loop");
  await tr.locator("span >> nth=4").dblclick(); await s.page.waitForTimeout(200);
  v = await sl.evaluate(() => ({ open: !document.getElementById("tagDlg").hidden, f: document.activeElement.id }));
  c.ok(v.open && v.f === "edBpm", "dwuklik w BPM otwiera okno z fokusem w polu BPM", v);
  await s.page.keyboard.type("141,5"); await s.page.keyboard.press("Enter"); await s.page.waitForTimeout(100);
  c.ok((await get("Trap Perc Loop")).bpm === 141.5, "wpisane 141,5 (przecinek też działa)", await get("Trap Perc Loop"));
  await sl.fill("#edBpm", "5000"); await s.page.keyboard.press("Enter");
  c.ok((await get("Trap Perc Loop")).bpm === 141.5 && /between 20 and 999/.test(await sl.evaluate(() => document.getElementById("status").textContent)), "BPM spoza 20–999 odrzucone z komunikatem");
  await sl.click("#edAuto"); c.ok((await get("Trap Perc Loop")).bpm === 140, "„Detected” = z powrotem 140");
  // 3. tonacja i typ
  await sl.selectOption("#edKey", "18"); v = await get("Trap Perc Loop"); c.ok(v.key === 18 && v.keySrc === 4, "tonacja ustawiona ręcznie: F#m", v);
  await sl.selectOption("#edKind", "1"); v = await get("Trap Perc Loop"); c.ok(v.kind === 1, "typ ustawiony ręcznie: one-shot", v);
  await sl.selectOption("#edKey", "auto"); await sl.selectOption("#edKind", "auto"); v = await get("Trap Perc Loop");
  c.ok(v.key === -1 && v.kind === 2 && v.keySrc !== 4, "„Detected”: tonacja i typ jak z analizy", v);
  await sl.selectOption("#edKey", "21"); await s.page.keyboard.press("Escape");
  // dwuklik w tonację / typ: fokus w odpowiednim polu
  await (await row("Trap Perc Loop")).locator("span >> nth=5").dblclick(); await s.page.waitForTimeout(150);
  c.ok(await sl.evaluate(() => document.activeElement.id) === "edKey", "dwuklik w tonację: fokus w polu tonacji"); await s.page.keyboard.press("Escape");
  await (await row("Trap Perc Loop")).locator("span >> nth=3").dblclick(); await s.page.waitForTimeout(150);
  c.ok(await sl.evaluate(() => document.activeElement.id) === "edKind", "dwuklik w typ: fokus w polu typu"); await s.page.keyboard.press("Escape");

  // 4. kilka sampli naraz: dwa kicki bez BPM - ×2 = komunikat, wpisanie = oba
  await (await row("Kick 1")).click(); await (await row("Kick 2")).click({ modifiers: ["Shift"] });
  await sl.click("#bTags"); await sl.click("#edX2");
  c.ok(/no BPM yet/.test(await sl.evaluate(() => document.getElementById("status").textContent)), "×2 bez BPM: komunikat");
  await sl.fill("#edBpm", "100"); await sl.click("#edSet"); await sl.selectOption("#edKey", "0");
  v = [await get("Kick 1"), await get("Kick 2")];
  c.ok(v.every(x => x.bpm === 100 && x.key === 0), "2 zaznaczone: BPM 100 i tonacja C dla obu", v);
  c.ok(/corrected by hand: 2/.test(await sl.evaluate(() => document.getElementById("edInfo").textContent)), "okno: „poprawione ręcznie: 2”");
  await s.page.keyboard.press("Escape");
  // filtr używa poprawionych wartości
  await sl.evaluate(() => SL.filter.set({ bpm0: 170, bpm1: 180 }, true));
  c.ok((await sl.evaluate(() => SL.list.view.map(x => x.name))).join() === "DnB Break", "filtr BPM 170–180 znajduje poprawione DnB (174)");
  await sl.evaluate(() => SL.filter.clear());
  await H.shot(s.page, "poprawki.png");
  await s.page.waitForTimeout(2600);
  const err1 = s.errors.slice(); await s.close();

  // 5. ponowne uruchomienie: poprawki zostają; zmieniony plik = ponowna analiza, poprawka nadal wygrywa
  ff(drums(174), (60 / 174 * 16).toFixed(6), "DnB Break.wav");   // inny plik (4 takty) - nowy podpis
  s = await H.launch({ lang: "en", profile: prof, slDir }); sl = s.sl;
  await sl.waitForFunction(() => SL.samples.length === 4, null, { timeout: 30000 }); await H.idle(s);
  await sl.waitForFunction(() => SL.ana.done === 4 && !SL.ana.busy, null, { timeout: 90000, polling: 200 });
  v = { dnb: await get("DnB Break"), trap: await get("Trap Perc Loop"), kick: await get("Kick 1"), n: await sl.evaluate(() => SL.ana.stats.n) };
  c.ok(v.dnb.bpm === 174 && v.dnb.auto === 87 && v.n === 1, "po zmianie pliku: ponowna analiza (87), ręczne 174 zostaje", v);
  c.ok(v.trap.key === 21 && v.kick.bpm === 100 && v.kick.key === 0, "po ponownym uruchomieniu: tonacja Am (Trap), kicki 100 BPM / C", v);
  // 6. PL
  await s.page.evaluate(() => JI18N.hub("pl")); await s.page.waitForTimeout(400);
  await (await row("Kick 1")).click(); await s.page.keyboard.press("t"); await s.page.waitForTimeout(150);
  v = await sl.evaluate(() => ({ b: document.getElementById("bTags").textContent.trim(), hd: document.getElementById("tagHd").textContent, h4: [...document.querySelectorAll("#tagDlg h4")].map(e => e.textContent).join("|"), auto: document.getElementById("edAuto").textContent, info: document.getElementById("edInfo").textContent }));
  c.ok(v.b === "Edytuj…" && /^Edytuj: Kick 1/.test(v.hd) && v.h4 === "TAGI|BPM, TONACJA, TYP" && v.auto === "Wykryte" && /wykryte:/.test(v.info), "PL: okno „Edytuj”", v);
  await H.shot(s.page, "poprawki_pl.png");
  await s.page.keyboard.press("Escape");
  const err2 = s.errors.slice(); await s.close();
  try { fs.rmSync(ROOT, { recursive: true, force: true }); for (const d of [prof, slDir]) if (d) fs.rmSync(d, { recursive: true, force: true }); } catch { }
  c.done([...err1, ...err2]);
})().catch(e => { console.error(e); try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch { } process.exit(2); });
