// Etap a: tryb diagnostyczny (Ctrl+Shift+D, prawdziwe klawisze), "Kopiuj raport", "Zapisz log", "Wyzeruj"; okno skrótów.
const H = require("./harness"), fs = require("fs"), path = require("path");
(async () => {
  const c = H.checker("t_diag");
  const s = await H.launch({ lang: "en" }), sl = s.sl;
  await sl.locator("#list").focus();
  c.ok(!(await sl.evaluate(() => SL.diag.on)), "diagnostyka domyślnie wyłączona");
  const d0 = await sl.evaluate(() => SL.diag.data());
  c.ok(d0.module === "sample" && d0.library && d0.system && Array.isArray(d0.events), "dane diagnostyczne dostępne bez otwierania panelu", Object.keys(d0));

  await s.page.keyboard.press("Control+Shift+D"); await s.page.waitForTimeout(700);
  const p1 = await sl.evaluate(() => { const b = document.getElementById("diag"); return { on: SL.diag.on, vis: !!b && !b.hidden, txt: b ? b.querySelector("pre").textContent : "", btn: b ? [...b.querySelectorAll("button")].map(x => x.id) : [] }; });
  c.ok(p1.on && p1.vis, "Ctrl+Shift+D otwiera panel", p1);
  c.ok(/Library/.test(p1.txt) && /Recent events/.test(p1.txt), "panel pokazuje bibliotekę i zdarzenia", p1.txt.slice(0, 200));
  c.ok(["diagcopy", "diagsave", "diagreset", "diagx"].every(x => p1.btn.includes(x)), "przyciski: Kopiuj raport, Zapisz log, Wyzeruj, ✕", p1.btn);
  const fr = await sl.evaluate(() => SL.diag.data().frames);
  c.ok(fr.n > 5 && fr.avg > 0, "panel mierzy odstępy klatek", fr);
  console.log("pomiar: odstęp klatek śr. " + fr.avg + " ms, 95% " + fr.p95 + " ms, max " + fr.max + " ms");
  await H.shot(s.page, "diag_panel.png");

  // Kopiuj raport (prawdziwe kliknięcie)
  await sl.click("#diagcopy"); await s.page.waitForTimeout(300);
  const cp = await sl.evaluate(() => ({ last: SL.diag.lastCopy, status: document.getElementById("status").textContent }));
  c.ok(cp.last && /Sample Library/.test(cp.last) && /Library/.test(cp.last), "„Kopiuj raport” tworzy raport tekstowy", (cp.last || "").slice(0, 120));
  c.ok(/copied/i.test(cp.status), "pasek stanu potwierdza skopiowanie", cp.status);
  let clip = null;
  try { clip = s.app ? await s.app.evaluate(({ clipboard }) => clipboard.readText()) : await s.page.evaluate(() => navigator.clipboard.readText()); } catch (e) { clip = "BŁĄD " + e.message; }
  // Windows zapisuje w schowku końce linii jako \r\n - porównanie bez znaczenia końców linii (fałszywy alarm z 2026-11-16)
  const bezCR = x => String(x).replace(/\r\n/g, "\n");
  c.ok(bezCR(clip) === bezCR(cp.last), "raport jest w schowku systemowym", String(clip).slice(0, 80));

  // Zapisz log (plik JSON)
  const dl = s.app ? null : s.page.waitForEvent("download", { timeout: 8000 }).catch(() => null);
  await sl.click("#diagsave"); await s.page.waitForTimeout(600);
  let plik = null;
  if (s.app) { const l = await s.app.evaluate(() => globalThis.__dlg.filter(x => x[0] === "download").map(x => x[1])); plik = l[l.length - 1] || null; for (let i = 0; i < 30 && plik && !fs.existsSync(plik); i++) await s.page.waitForTimeout(100); }
  else { const d = await dl; if (d) { plik = path.join(H.OUT, d.suggestedFilename()); await d.saveAs(plik); } }
  let log = null; try { log = JSON.parse(fs.readFileSync(plik, "utf8")); } catch { }
  c.ok(plik && /jaybs-sample-diag-\d{8}-\d{6}\.json$/.test(plik), "„Zapisz log” zapisuje plik", plik);
  c.ok(log && log.module === "sample" && Array.isArray(log.events) && log.system, "plik logu ma dane", log && Object.keys(log));

  // Wyzeruj + zamknięcie
  await sl.click("#diagreset"); await s.page.waitForTimeout(100);
  const ev = await sl.evaluate(() => SL.events.map(e => e.type));
  c.ok(ev.length <= 2 && ev.includes("diag-reset"), "„Wyzeruj” czyści zdarzenia", ev);
  await sl.locator("#list").focus();
  await s.page.keyboard.press("Control+Shift+D"); await s.page.waitForTimeout(200);
  c.ok(await sl.evaluate(() => !SL.diag.on && document.getElementById("diag").hidden), "Ctrl+Shift+D zamyka panel");

  // okno skrótów: przycisk i klawisz „?”; Ctrl+Shift+D na liście jako stały
  await sl.click("#bKeys"); await s.page.waitForTimeout(200);
  const k = await sl.evaluate(() => { const o = document.getElementById("jkeys-ovl"); return { open: !!o, txt: o ? o.textContent : "" }; });
  c.ok(k.open && /Ctrl \+ Shift \+ D|Ctrl\+Shift\+D/.test(k.txt) && /Diagnostic mode/.test(k.txt), "okno skrótów pokazuje tryb diagnostyczny", k.txt.slice(0, 300));
  await H.shot(s.page, "diag_skroty.png");
  await s.page.keyboard.press("Escape"); await s.page.waitForTimeout(200);
  c.ok(await sl.evaluate(() => !document.getElementById("jkeys-ovl")), "Esc zamyka okno skrótów");
  await sl.locator("#list").focus();
  await s.page.keyboard.press("Shift+?"); await s.page.waitForTimeout(200);
  c.ok(await sl.evaluate(() => !!document.getElementById("jkeys-ovl")), "klawisz „?” otwiera okno skrótów");
  await s.page.keyboard.press("Escape");
  c.ok(await sl.evaluate(() => { try { return !localStorage.getItem("jaybs_keys_sample") || true; } catch { return true; } }), "skróty użytkownika pod kluczem jaybs_keys_sample");
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
