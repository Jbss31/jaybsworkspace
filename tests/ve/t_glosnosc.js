// Seria A3, krok 3 (2026-11-12): wyrównanie głośności eksportu (-14 / -16 LUFS, szczyty -1 dBTP, dwa przebiegi loudnorm)
// i pomiar głośności gotowego pliku (EBU R128) pokazywany po eksporcie.
const H = require("./harness"), fs = require("fs"), path = require("path"), cp = require("child_process");
(async () => {
  const c = H.checker("t_glosnosc"); const s = await H.launch({ sciezki: true }); const ve = s.ve, P = s.page; // pliki ze ścieżką (miks dźwięku w ffmpeg)
  await H.importMedia(ve, ["beat.wav", "k1.webm"]);
  await ve.evaluate(async () => { const A = [...VE.assets.values()]; for (const a of A) await VE.opAddAsset(a.id, 0, null, true); VE.proj.ioIn = 0; VE.proj.ioOut = 6; VE.commit("t"); });
  // niezależny pomiar pliku (ffmpeg ebur128)
  const zmierz = f => { const r = cp.spawnSync(H.FF, ["-hide_banner", "-nostdin", "-nostats", "-i", f, "-map", "0:a:0", "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }); const e = r.stderr || "", sum = e.slice(e.lastIndexOf("Summary:")); const I = /I:\s+(-?[\d.]+) LUFS/.exec(sum), Pk = /Peak:\s+(-?[\d.]+) dBFS/.exec(sum); return { I: I ? +I[1] : null, tp: Pk ? +Pk[1] : null }; };
  const eksport = async lufs => {
    for (const f of fs.readdirSync(H.OUT)) if (f.endsWith(".mp4")) fs.unlinkSync(path.join(H.OUT, f));
    await ve.click("#bexp"); await ve.waitForSelector("#xln"); await ve.selectOption("#xfm", "mp4"); await ve.selectOption("#xpr", "custom");
    await ve.selectOption("#xrg", "io"); await ve.selectOption("#xrs", "480"); await ve.selectOption("#xln", lufs); await ve.selectOption("#xenc", "cpu");
    let sawPom = false;
    await ve.locator(".ovl .mbox button", { hasText: /Eksportuj/ }).click();
    for (let i = 0; i < 3000; i++) { const t = await ve.evaluate(() => ({ st: (document.querySelector(".ovl .xst") || {}).textContent || "", ex: !!VE.exporting, all: (document.querySelector(".ovl .mbox") || {}).textContent || "" })); if (/Pomiar głośności/.test(t.st)) sawPom = true; if (!t.ex && /zakończony|Błąd|nie powiódł/i.test(t.all)) break; await P.waitForTimeout(100); }
    const msg = await ve.evaluate(() => (document.querySelector(".ovl .mbox") || {}).textContent || ""), line = await ve.evaluate(() => (document.querySelector(".ovl .xlufs") || {}).textContent || "");
    await ve.locator(".ovl .mbox button", { hasText: "Zamknij" }).click().catch(() => { });
    let f = fs.readdirSync(H.OUT).filter(f => f.endsWith(".mp4")).map(f => path.join(H.OUT, f))[0];
    if (f) { const keep = path.join(H.OUT, "glosnosc_" + lufs + ".mp4.keep"); fs.renameSync(f, keep); f = keep; }
    return { ok: /zakończony/.test(msg), msg: msg.replace(/\s+/g, " ").slice(0, 200), line, sawPom, m: f ? zmierz(f) : null };
  };
  const num = t => { const m = /Głośność pliku: (−?[\d,]+) LUFS(?: · szczyt (−?[\d,]+) dBTP)?/.exec(t); return m ? { I: +m[1].replace("−", "-").replace(",", "."), tp: m[2] ? +m[2].replace("−", "-").replace(",", ".") : null } : null; };
  // 1. bez zmian: okno pokazuje głośność pliku zgodną z pomiarem
  const A = await eksport("off");
  const pa = num(A.line);
  console.log("  bez zmian:", A.line, "· pomiar:", JSON.stringify(A.m));
  c.ok(A.ok && pa && A.m && Math.abs(pa.I - A.m.I) < 0.15 && !A.sawPom, "„Bez zmian”: po eksporcie „Głośność pliku: … LUFS · szczyt … dBTP” = pomiar pliku", { line: A.line, m: A.m });
  // 2. -14 LUFS
  const B = await eksport("-14");
  console.log("  -14 LUFS:", B.line, "· pomiar:", JSON.stringify(B.m));
  c.ok(B.ok && B.sawPom && B.m && Math.abs(B.m.I + 14) < 0.6 && B.m.tp <= -0.5, "−14 LUFS: plik ma ok. −14 LUFS (±0,6), szczyt ≤ −0,5 dBTP, w trakcie „Pomiar głośności…”", { m: B.m, saw: B.sawPom, msg: B.msg });
  // 3. -16 LUFS
  const C = await eksport("-16");
  console.log("  -16 LUFS:", C.line, "· pomiar:", JSON.stringify(C.m));
  c.ok(C.ok && C.m && Math.abs(C.m.I + 16) < 0.6 && C.m.tp <= -0.5, "−16 LUFS: plik ma ok. −16 LUFS (±0,6)", C.m);
  // 4. cisza (wszystkie klipy wyciszone): eksport działa, bez wyrównania
  await ve.evaluate(() => { for (const c of VE.proj.clips) c.mute = true; VE.commit("m"); });
  const D = await eksport("-14");
  c.ok(D.ok && /cisza/.test(D.line + D.msg) || D.ok && (!D.m || D.m.I === null || D.m.I < -60), "cisza + −14 LUFS: eksport kończy się poprawnie (bez wzmacniania szumu)", { line: D.line, m: D.m, msg: D.msg });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
