// Etap a: wszystkie motywy. Zrzut modułu w każdym motywie (PL i EN na zmianę) + kontrola, że kolory pochodzą z motywu i tekst jest czytelny.
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path");
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-slm-"));
for (let i = 1; i <= 14; i++) H.wav(path.join(DIR, "Motywy", i % 2 ? "Drums" : "Keys", `Sample ${i}.wav`));
(async () => {
  const c = H.checker("t_motywy");
  const s = await H.launch({ lang: "en" }), sl = s.sl;
  // lista z samplami i zaznaczeniem (zwykłe wiersze, zaznaczone, bieżący) + panel diagnostyki
  await sl.evaluate(async p => SL.lib.add(p), [path.join(DIR, "Motywy")]); await H.idle(s);
  await sl.locator('#win .row[data-i="1"]').click(); await sl.locator('#win .row[data-i="3"]').click({ modifiers: ["Shift"] });
  await s.page.keyboard.press("Control+Shift+D"); await s.page.waitForTimeout(300);
  const n = await s.page.evaluate(() => JTHEMES.names.length);
  c.ok(n >= 18, "lista motywów", n);
  const zle = [];
  for (let i = 0; i < n; i++) {
    await s.page.evaluate(([i, l]) => { applyTheme(i); JI18N.hub(l); }, [i, i % 2 ? "pl" : "en"]); await s.page.waitForTimeout(180);
    const m = await sl.evaluate(i => {
      const T = JTHEMES, v = k => T.values[i][T.vars.indexOf(k)], cs = (e, p) => getComputedStyle(e)[p];
      const lum = col => { const m = col.match(/[\d.]+/g).map(Number); const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
      const kontrast = (a, b) => { const x = lum(a), y = lum(b); return +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2); };
      // tło z gradientu (część motywów): bierzemy NAJGORSZY kolor gradientu dla danego tekstu
      const tla = e => { const c = cs(e, "backgroundColor"), g = cs(e, "backgroundImage"); const m = (c.match(/[\d.]+/g) || []).map(Number); if (m.length < 4 || m[3] > 0) return [c]; const l = g.match(/rgba?\([^)]+\)/g); return l && l.length ? l : [c]; };
      const kTlo = (el, bgEl) => Math.min(...tla(bgEl).map(b => kontrast(cs(el, "color"), b)));
      const root = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
      return {
        theme: SL.theme, pg: root("--pg") === v("--pg"), lcd: root("--lcd") === v("--lcd"),
        kBtn: kTlo(document.getElementById("bKeys"), document.getElementById("bKeys")),
        kLcd: kontrast(cs(document.querySelector("#empty b"), "color"), cs(document.getElementById("list"), "backgroundColor")),
        kSide: kTlo(document.querySelector("#side .none"), document.getElementById("side")),
        kRow: kTlo(document.querySelector('#win .row:not(.sel) span'), document.getElementById("list")),
        kSel: kontrast(cs(document.querySelector("#win .row.sel"), "color"), cs(document.querySelector("#win .row.sel"), "backgroundColor")),
        kHdr: kTlo(document.querySelector("#hdr button:not([aria-sort])"), document.getElementById("hdr")),
        kFold: kTlo(document.querySelector(".fl[data-id] .nm b"), document.querySelector(".fl[data-id] .nm")),
        kStatus: kontrast(cs(document.getElementById("status"), "color"), cs(document.getElementById("status"), "backgroundColor"))
      };
    }, i);
    if (m.theme !== i || !m.pg || !m.lcd || m.kBtn < 3 || m.kLcd < 3 || m.kSide < 3 || m.kStatus < 3 || m.kRow < 3 || m.kSel < 3 || m.kHdr < 3 || m.kFold < 3) zle.push({ i, ...m });
    await H.shot(s.page, "motyw_" + String(i).padStart(2, "0") + ".png");
  }
  c.ok(!zle.length, "każdy motyw: kolory z motywu, kontrast tekstu ≥ 3", zle);
  c.done(s.errors); await s.close();
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch { }
})().catch(e => { console.error(e); process.exit(2); });
