// Seria A3, krok 2 (2026-11-12): gotowe ustawienia pod platformy, H.265, dopasowanie innych proporcji (czarne pasy / wypełnij).
const H = require("./harness"), fs = require("fs"), path = require("path"), cp = require("child_process");
(async () => {
  const c = H.checker("t_presety"); const s = await H.launch(); const ve = s.ve, P = s.page;
  const ELECTRON = H.MODE === "electron";
  await H.importMedia(ve, ["k1.webm", "beat.wav"]);
  await ve.evaluate(async () => { const A = [...VE.assets.values()]; for (const a of A) await VE.opAddAsset(a.id, 0, null, true); VE.proj.ioIn = 1; VE.proj.ioOut = 2; VE.commit("t"); });
  const proj = await ve.evaluate(() => [VE.proj.w, VE.proj.h]);
  const open = async () => { await ve.click("#bexp"); await ve.waitForSelector("#xpr"); await ve.selectOption("#xfm", "mp4"); };
  const stan = () => ve.evaluate(() => { const v = id => document.getElementById(id), vis = id => v(id).parentNode.style.display !== "none", ss = [...document.querySelectorAll(".ovl .mbox select")];
    return { pr: v("xpr").value, rs: v("xrs").value, rsTxt: v("xrs").selectedOptions[0].textContent, fps: v("xfp").value, q: v("xq").value, ab: v("xab").value, fit: vis("xfit"), info: [...document.querySelectorAll(".ovl .xinfo")].filter(e => e.style.display !== "none").map(e => e.textContent).join("\n") }; });
  await open();
  let S = await stan();
  c.ok(S.pr === "custom" && !S.fit, "domyślnie „Własne”, bez pola „Dopasowanie” (proporcje jak w projekcie)", S);
  // Shorts 9:16 na projekcie 16:9
  await ve.selectOption("#xpr", "short"); await P.waitForTimeout(150); S = await stan();
  c.ok(S.rs === "preset" && /1080×1920/.test(S.rsTxt) && S.q === "high" && S.ab === "256" && S.fit && /Wynik: 1080×1920/.test(S.info) && /16:9 → 9:16/.test(S.info), "Shorts / TikTok / Reels: 1080×1920, Wysoka, AAC 256, pole „Dopasowanie” i ostrzeżenie 16:9 → 9:16", S);
  await ve.selectOption("#xpr", "yt1080"); await P.waitForTimeout(150); S = await stan();
  c.ok(S.q === "max" && S.ab === "320" && /Wynik: 1920×1080/.test(S.info) && (proj[0] / proj[1] === 16 / 9 ? !S.fit : true), "YouTube 1080p: 1920×1080, Maksymalna, AAC 320", S);
  await ve.selectOption("#xq", "std"); await P.waitForTimeout(100); S = await stan();
  c.ok(S.pr === "custom" && S.q === "std", "ręczna zmiana jakości → „Własne”", S);
  await ve.selectOption("#xvc", "hevc"); await P.waitForTimeout(400); S = await stan();
  c.ok(/H\.265|x265/.test(S.info), "Kodek H.265: informacja o koderze H.265 / x265", S.info);
  await ve.locator(".ovl .mbox button", { hasText: "Anuluj" }).click(); await P.waitForTimeout(150);
  // eksporty 1 s (procesor - działa wszędzie)
  const eksport = async (set) => {
    for (const f of fs.readdirSync(H.OUT)) if (f.endsWith(".mp4")) fs.unlinkSync(path.join(H.OUT, f));
    await open(); await ve.selectOption("#xrg", "io");
    for (const [sel, v] of set) await ve.selectOption(sel, v);
    await ve.locator(".ovl .mbox button", { hasText: /Eksportuj/ }).click();
    await ve.waitForFunction(() => !VE.exporting && /zakończony|Błąd|nie powiódł/i.test((document.querySelector(".ovl .mbox") || {}).textContent || ""), null, { timeout: 300000, polling: 200 }).catch(() => { });
    const msg = await ve.evaluate(() => (document.querySelector(".ovl .mbox") || {}).textContent || "");
    await ve.locator(".ovl .mbox button", { hasText: "Zamknij" }).click().catch(() => { });
    const f = fs.readdirSync(H.OUT).filter(f => f.endsWith(".mp4")).map(f => path.join(H.OUT, f))[0];
    return { msg: msg.replace(/\s+/g, " ").slice(0, 300), f };
  };
  const probe = f => JSON.parse(H.ffprobe(["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height", "-of", "json", f])).streams;
  const kl = (f, nm) => { const x = cp.execFileSync(H.FF, ["-v", "error", "-i", f, "-vf", "select=eq(n\\,15),scale=54:96,format=gray", "-frames:v", "1", "-f", "rawvideo", "-"]); cp.execFileSync(H.FF, ["-v", "error", "-y", "-i", f, "-vf", "select=eq(n\\,15)", "-frames:v", "1", path.join(H.OUT, nm)]); return x; };
  const avg = (x, y0, y1) => { let s2 = 0, n = 0; for (let y = y0; y < y1; y++) for (let x2 = 0; x2 < 54; x2++) { s2 += x[y * 54 + x2]; n++; } return s2 / n; };
  // Shorts + czarne pasy: góra i dół czarne, środek z obrazem
  let E = await eksport([["#xpr", "short"], ["#xfit", "fit"], ["#xenc", "cpu"]]);
  let st = E.f && probe(E.f), v = st && st.find(x => x.codec_type === "video");
  let x = E.f && kl(E.f, "presety_short_pasy.png");
  const pasy = x && { gora: +avg(x, 0, 20).toFixed(1), srodek: +avg(x, 40, 56).toFixed(1), dol: +avg(x, 76, 96).toFixed(1) };
  c.ok(/zakończony/.test(E.msg) && v && v.width === 1080 && v.height === 1920 && pasy.gora < 10 && pasy.dol < 10 && pasy.srodek > 20, "Shorts + „Cały obraz”: plik 1080×1920, czarne pasy u góry i u dołu, obraz w środku", { msg: E.msg.slice(0, 80), v, pasy });
  // Shorts + wypełnij: brak pasów
  E = await eksport([["#xpr", "short"], ["#xfit", "fill"], ["#xenc", "cpu"]]);
  x = E.f && kl(E.f, "presety_short_wypelnij.png");
  const wyp = x && { gora: +avg(x, 0, 20).toFixed(1), dol: +avg(x, 76, 96).toFixed(1) };
  c.ok(/zakończony/.test(E.msg) && wyp && wyp.gora > 20 && wyp.dol > 20, "Shorts + „Wypełnij kadr”: obraz na całej wysokości (bez pasów)", wyp);
  // H.265 na procesorze (x265): kodek hevc
  E = await eksport([["#xpr", "custom"], ["#xrs", "480"], ["#xvc", "hevc"], ["#xenc", "cpu"]]);
  st = E.f && probe(E.f); v = st && st.find(x => x.codec_type === "video");
  const tag = E.f ? fs.readFileSync(E.f).includes(Buffer.from("hvc1")) : false;
  c.ok(/zakończony/.test(E.msg) && v && v.codec_name === "hevc" && tag && st.some(x => x.codec_type === "audio"), "H.265 na procesorze: plik HEVC ze znacznikiem hvc1 i dźwiękiem", { msg: E.msg.slice(0, 120), st, tag });
  if (ELECTRON) {
    // H.265 na karcie graficznej (u użytkownika: sprzętowo)
    E = await eksport([["#xpr", "custom"], ["#xrs", "proj"], ["#xvc", "hevc"], ["#xenc", "gpu"]]);
    st = E.f && probe(E.f); v = st && st.find(x => x.codec_type === "video");
    c.ok(/zakończony/.test(E.msg) && /karta graficzna \(H\.265\)/.test(E.msg) && v && v.codec_name === "hevc", "H.265 na karcie graficznej: plik HEVC", { msg: E.msg.slice(0, 200), st });
    if (E.f) console.log("  H.265 (karta) 1 s 1080p:", (fs.statSync(E.f).size / 1024).toFixed(0), "KB");
  }
  // ustawienie zapamiętane w sesji
  await open(); S = await stan(); await ve.locator(".ovl .mbox button", { hasText: "Anuluj" }).click();
  c.ok(S.pr === "custom", "okno pamięta ostatnie ustawienie", S.pr);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
