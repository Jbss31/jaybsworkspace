// Etap 16: nawigacja po osi czasu VE - prawdziwa mysz i kółko.
const H = require("./harness");
(async () => {
  const c = H.checker("t_nav"); const s = await H.launch(); const ve = s.ve, P = s.page, M = P.mouse;
  await H.importMedia(ve, ["beat.wav", "clip.webm"]);
  await ve.evaluate(async () => { for (const a of VE.assets.values()) await VE.opAddAsset(a.id, 0, null, true); VE.zoomFit(); });
  const st = () => ve.evaluate(() => { const T = VE.TL; return { t0: T.t0, pps: T.pps, max: T.maxT0 ? T.maxT0() : -1, span: T.span ? T.span() : (T.w - T.HEAD) / T.pps, end: T.endT ? T.endT() : VE.projDur(), hsb: T.hsb ? T.hsb() : null, HEAD: T.HEAD, RULER: T.RULER, w: T.w, h: T.h }; });
  const b = await H.box(ve, "#tl");
  let S = await st();
  c.ok(S.t0 === 0 && S.hsb === null, "po Dopasuj: t0=0 i brak paska poziomego", S);
  const midY = b.y + S.RULER + 60, rulY = b.y + S.RULER / 2;
  // 1. kółko w lewo nad linijką przy t0=0 - blokada na 0
  await M.move(b.x + 400, rulY); for (let i = 0; i < 5; i++) await M.wheel(0, -400); await P.waitForTimeout(80);
  S = await st(); c.ok(S.t0 === 0, "blokada lewej krawędzi na 0 (kółko nad linijką)", S.t0);
  await P.keyboard.down("Shift"); await M.move(b.x + 400, midY); await M.wheel(0, -800); await P.keyboard.up("Shift"); await P.waitForTimeout(80);
  S = await st(); c.ok(S.t0 === 0, "blokada na 0 (Shift+kółko)", S.t0);
  // 2. Ctrl+kółko = zoom względem kursora
  const X = b.x + 600; const before = await ve.evaluate(x => VE.TL.xt(x), 600);
  await M.move(X, midY); await P.keyboard.down("Control"); for (let i = 0; i < 4; i++) await M.wheel(0, -240); await P.keyboard.up("Control"); await P.waitForTimeout(80);
  S = await st(); const after = await ve.evaluate(x => VE.TL.xt(x), 600);
  c.ok(S.pps > 40, "Ctrl+kółko powiększa", S.pps);
  c.ok(Math.abs(before - after) < 0.02 || S.t0 === 0, "Ctrl+kółko: czas pod kursorem zostaje w miejscu", { before, after, t0: S.t0 });
  c.ok(S.hsb !== null, "po powiększeniu pojawia się pasek poziomy");
  // 3. Alt+kółko też zoomuje względem kursora
  const ppsA = S.pps, bA = await ve.evaluate(x => VE.TL.xt(x), 700);
  await M.move(b.x + 700, midY); await P.keyboard.down("Alt"); await M.wheel(0, -240); await P.keyboard.up("Alt"); await P.waitForTimeout(80);
  S = await st(); const aA = await ve.evaluate(x => VE.TL.xt(x), 700);
  c.ok(S.pps > ppsA * 1.2, "Alt+kółko powiększa", { ppsA, pps: S.pps });
  c.ok(Math.abs(bA - aA) < 0.02 || S.t0 === 0, "Alt+kółko: czas pod kursorem zostaje", { bA, aA });
  // 4. przewijanie w prawo do końca - limit (koniec projektu w 1/4 widoku)
  await M.move(b.x + 500, rulY); for (let i = 0; i < 40; i++) await M.wheel(0, 2000); await P.waitForTimeout(80);
  S = await st(); c.ok(Math.abs(S.t0 - S.max) < 1e-6, "przewijanie w prawo zatrzymuje się na limicie", S);
  const over = S.end - S.span; const expect = over + Math.min(over, S.span * .75);
  c.ok(Math.abs(S.max - expect) < 1e-6 && S.end - S.t0 >= S.span * .25 - 1e-6, "na limicie koniec projektu widoczny (min. 1/4 widoku)", { endInView: (S.end - S.t0) / S.span });
  // 5. pasek poziomy: przeciągnięcie suwaka w lewo do oporu
  let sb = S.hsb; await M.move(b.x + sb.tx + sb.tw / 2, b.y + sb.y + sb.h / 2); await M.down(); await M.move(b.x + sb.x0 - 200, b.y + sb.y + 4, { steps: 8 }); await M.up(); await P.waitForTimeout(80);
  S = await st(); c.ok(S.t0 === 0, "przeciągnięcie paska do lewej: t0=0", S.t0);
  sb = S.hsb; await M.click(b.x + sb.x1 - 5, b.y + sb.y + sb.h / 2); await P.waitForTimeout(80);
  S = await st(); c.ok(S.t0 > 0 && Math.abs(S.t0 - Math.min(S.max, S.span * .9)) < 1e-6, "klik w tor paska przeskakuje o stronę", S.t0);
  // 6. zwykłe kółko nad ścieżkami, gdy nie ma co przewijać w pionie, przesuwa w poziomie
  const vert = await ve.evaluate(() => ({ ch: VE.TL.contentH, h: VE.TL.h }));
  const t0a = S.t0; await M.move(b.x + 500, midY); await M.wheel(0, 300); await P.waitForTimeout(80); S = await st();
  if (vert.ch <= vert.h + 1) c.ok(S.t0 > t0a, "kółko bez modyfikatora przewija w poziomie (brak pionowego przewijania)", { t0a, t0: S.t0 });
  else c.ok(true, "pomijam: jest przewijanie pionowe");
  // 7. auto-przewijanie: przeciąganie kursora odtwarzania przy prawej krawędzi
  await ve.evaluate(() => { VE.TL.setT0(0); VE.redraw(); }); S = await st();
  await M.move(b.x + S.HEAD + 200, rulY); await M.down(); await M.move(b.x + S.w - 10, rulY, { steps: 6 }); await P.waitForTimeout(700);
  const S2 = await st(); await M.up();
  c.ok(S2.t0 > S.t0 + 0.2, "auto-przewijanie przy prawej krawędzi podczas przeciągania kursora", { przed: S.t0, po: S2.t0 });
  // 8. Dopasuj: wraca do 0 i chowa pasek
  await ve.click("#bzfit"); await P.waitForTimeout(80); S = await st();
  c.ok(S.t0 === 0 && S.hsb === null, "Dopasuj: t0=0, brak paska", S);
  // 9. zoom przyciskiem trzyma kursor odtwarzania w tym samym miejscu ekranu
  await ve.evaluate(() => { VE.seek(3); VE.redraw(); });
  const px0 = await ve.evaluate(() => VE.TL.tx(VE.tm)); await ve.click("#bzin"); await ve.click("#bzin"); await P.waitForTimeout(80);
  const px1 = await ve.evaluate(() => VE.TL.tx(VE.tm));
  c.ok(Math.abs(px0 - px1) < 1.5, "przycisk zoomu: kursor odtwarzania zostaje w miejscu ekranu", { px0, px1 });
  // 10. nakładka "Upuść pliki" znika po upuszczeniu pliku na oś (błąd z rozmowy)
  const ov = await ve.evaluate(async () => {
    const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array(10)], "x.png", { type: "image/png" }));
    const cv = document.getElementById("tl"), r = cv.getBoundingClientRect(), o = { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.left + 300, clientY: r.top + 80 };
    cv.dispatchEvent(new DragEvent("dragenter", o)); const vis = getComputedStyle(document.getElementById("drop")).display;
    cv.dispatchEvent(new DragEvent("dragover", o)); cv.dispatchEvent(new DragEvent("drop", o));
    await new Promise(r => setTimeout(r, 100)); return { vis, after: getComputedStyle(document.getElementById("drop")).display };
  });
  c.ok(ov.vis !== "none", "nakładka pojawia się przy przeciąganiu pliku", ov);
  c.ok(ov.after === "none", "nakładka znika po upuszczeniu na oś", ov);
  const ov2 = await ve.evaluate(async () => {
    const dt = new DataTransfer(); dt.items.add(new File(["a"], "y.png", { type: "image/png" }));
    document.body.dispatchEvent(new DragEvent("dragenter", { bubbles: true, dataTransfer: dt }));
    const v = getComputedStyle(document.getElementById("drop")).display;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return { v, after: getComputedStyle(document.getElementById("drop")).display };
  });
  c.ok(ov2.v !== "none" && ov2.after === "none", "Esc chowa nakładkę", ov2);
  await P.screenshot({ path: H.OUT + "/nav.png" });
  c.done(s.errors.filter(e => !/x\.png|y\.png|Nieobsługiwany|obraz/i.test(e))); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
