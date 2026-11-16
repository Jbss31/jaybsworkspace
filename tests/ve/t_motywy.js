// Wygląd: 18 motywów × PL/EN. Dla każdego: zrzut całego okna Video Editora (zaznaczony klip, panel diagnostyki), kontrola uciętych /
// wystających napisów na przyciskach i nagłówkach, w EN - polskie teksty (znaki ąćęłńóśźż) w napisach i podpowiedziach.
// Arkusze zrzutów do przejrzenia: tests/dane-lokalne/raporty/<data>-motywy/arkusz_pl.png i arkusz_en.png
const H = require("./harness"), N = require("./narzedzia"), path = require("path");
(async () => {
  const c = H.checker("t_motywy"); const s = await H.launch(); const ve = s.ve, P = s.page;
  await H.importMedia(ve, ["k1.webm", "beat.wav", "pic.png"]);
  await ve.evaluate(async () => {
    const a = [...VE.assets.values()]; for (const x of a) await VE.opAddAsset(x.id, x.kind === "audio" ? 0 : VE.projDur(), null, true);
    VE.opAddViz2(); VE.seek(2); VE.opAddText(); VE.zoomFit();
    VE.select([VE.proj.clips.find(c => c.k === "video").id]); VE.diag.toggle(true);
  });
  const names = await P.evaluate(() => window.JTHEMES.names);
  c.ok(names.length === 18, "18 motywów", names.length);
  const dir = N.raportDir("motywy"), shots = { pl: [], en: [] }, problemy = [];
  for (const lang of ["pl", "en"]) {
    await P.evaluate(l => JI18N.hub(l), lang); await P.waitForTimeout(300);
    for (let i = 0; i < names.length; i++) {
      await P.evaluate(i => applyTheme(i), i); await P.waitForTimeout(250);
      const f = path.join(dir, `${lang}_${String(i).padStart(2, "0")}.png`); await P.screenshot({ path: f });
      shots[lang].push({ file: f, label: `${lang.toUpperCase()} ${i} ${names[i]}` });
      const r = await ve.evaluate(lang => {
        const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
        const ucięte = [], wystaje = [], polskie = [], W = innerWidth;
        for (const e of document.querySelectorAll("button, .ph, .ih, .ihead b, label, #tcbox, #crvh b, #diag b")) {
          if (!vis(e) || e.closest("#plist")) continue;
          const cs = getComputedStyle(e), t = (e.textContent || "").trim(); if (!t) continue;
          if (e.scrollWidth > e.clientWidth + 2 && cs.textOverflow !== "ellipsis" && cs.overflow !== "visible") ucięte.push(t.slice(0, 30));
          const r = e.getBoundingClientRect(); if (r.right > W + 1) wystaje.push(t.slice(0, 30));
        }
        if (lang === "en") {
          const PL = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
          const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let n; (n = tw.nextNode());) {
            const el = n.parentElement; if (!el || !vis(el) || el.closest("#plist,#pname,script,style,[data-noi18n]")) continue;
            const t = n.nodeValue.trim(); if (t && PL.test(t) && !/Mój film/.test(t)) polskie.push(t.slice(0, 60));
          }
          for (const e of document.querySelectorAll("[title]")) { const t = e.getAttribute("title"); if (PL.test(t) && !e.closest("#plist")) polskie.push("podpowiedź: " + t.slice(0, 60)); }
          for (const o of document.querySelectorAll("option")) if (PL.test(o.textContent) && !o.closest("#plist")) polskie.push("lista: " + o.textContent.slice(0, 40));
        }
        // kontrast (WCAG) tekstu na tle: panel diagnostyki, licznik czasu, przyciski, nagłówki paneli
        const rgb = x => {
          let m = /rgba?\(([^)]+)\)/.exec(x); if (m) { const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; }
          m = /color\(srgb ([^)]+)\)/.exec(x); if (m) { const v = m[1].split(/[ /]+/).filter(Boolean).map(Number); return { r: v[0] * 255, g: v[1] * 255, b: v[2] * 255, a: v.length > 3 ? v[3] : 1 }; } // color-mix()
          return null;
        };
        const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
        const bgOf = e => { let acc = null; for (let x = e; x; x = x.parentElement) { if (getComputedStyle(x).backgroundImage !== "none") return null; /* gradient: nie da się policzyć - pomijamy */ const b = rgb(getComputedStyle(x).backgroundColor); if (b && b.a > 0) { if (!acc) acc = b; else acc = { r: acc.r * acc.a + b.r * (1 - acc.a), g: acc.g * acc.a + b.g * (1 - acc.a), b: acc.b * acc.a + b.b * (1 - acc.a), a: Math.min(1, acc.a + b.a * (1 - acc.a)) }; if (acc.a >= .99) return acc; } } return acc || { r: 0, g: 0, b: 0, a: 1 }; };
        const kontrast = [];
        for (const e of document.querySelectorAll("#diag pre, #diag b, #tcbox, #bar button, .ph, .ih, #tlbar button, #status span, .ih .sum, .gl")) { // seria UI: pasek osi, pasek stanu, podsumowania sekcji, podpisy grup
          if (!vis(e)) continue; const fg = rgb(getComputedStyle(e).color), bg = bgOf(e); if (!fg || !bg) continue;
          const L1 = lum(fg), L2 = lum(bg), k = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
          if (k < 3) kontrast.push((e.id || e.className || e.tagName) + ": " + k.toFixed(2));
        }
        return { ucięte: [...new Set(ucięte)], wystaje: [...new Set(wystaje)], polskie: [...new Set(polskie)], kontrast: [...new Set(kontrast)] };
      }, lang);
      if (r.ucięte.length || r.wystaje.length || r.polskie.length || r.kontrast.length) problemy.push({ lang, motyw: i + " " + names[i], ...r });
    }
  }
  await N.arkusz(shots.pl, path.join(dir, "arkusz_pl.png"), 6, 400);
  await N.arkusz(shots.en, path.join(dir, "arkusz_en.png"), 6, 400);
  N.zapisz(path.join(dir, "problemy.json"), problemy);
  const uc = problemy.filter(p => p.ucięte.length || p.wystaje.length), pl = problemy.filter(p => p.polskie.length);
  for (const p of problemy.slice(0, 8)) console.log("  ", p.lang, p.motyw, JSON.stringify({ ucięte: p.ucięte, wystaje: p.wystaje, polskie: p.polskie.slice(0, 6), kontrast: p.kontrast }));
  c.ok(!uc.length, "18 motywów × PL/EN: brak uciętych / wystających napisów na przyciskach i nagłówkach", uc.map(p => [p.lang, p.motyw, p.ucięte, p.wystaje]).slice(0, 6));
  const ko = problemy.filter(p => p.kontrast.length);
  c.ok(!ko.length, "kontrast tekstu ≥ 3:1 (panel diagnostyki, czas, przyciski, nagłówki) we wszystkich motywach", ko.map(p => [p.lang, p.motyw, p.kontrast.slice(0, 4)]).slice(0, 8));
  c.ok(!pl.length, "EN: brak polskich tekstów (napisy, podpowiedzi, listy)", pl.length ? [...new Set(pl.flatMap(p => p.polskie))].slice(0, 15) : []);
  console.log("  arkusze:", dir);
  await P.evaluate(() => { JI18N.hub("pl"); applyTheme(0); });
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
