// Etap a: język. Po polsku nie zostaje żaden angielski tekst (moduł, kafelek huba, panel diagnostyki, okno skrótów), nic nie jest ucięte.
const H = require("./harness");
// teksty takie same w obu językach (nazwy własne, skróty, liczby)
const STALE = /^(SAMPLE LIBRARY|BPM|Format|↻|★|☆|–|s|Sample Library|⌨ \?|✕|0|F2|F3|F8|F11|\?|Ctrl \+ Shift \+ D|Program|OPEN ▶|[\d\s.,:×·\/%-]*)$/;
const zbierz = () => {
  const out = [], vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { const t = n.nodeValue.trim(), p = n.parentElement; if (t && p && !p.closest("script,style,[data-noi18n],option") && vis(p)) out.push(t); }
  for (const e of document.querySelectorAll("[title],[placeholder],[aria-label]")) for (const a of ["title", "placeholder", "aria-label"]) { const v = e.getAttribute(a); if (v && v.trim()) out.push(v.trim()); }
  return [...new Set(out)];
};
(async () => {
  const c = H.checker("t_i18n");
  const s = await H.launch({ lang: "en" }), sl = s.sl;
  await sl.locator("#list").focus();
  await s.page.keyboard.press("Control+Shift+D"); await s.page.waitForTimeout(400);
  const en = await sl.evaluate(zbierz);
  const enPanel = await sl.evaluate(() => document.querySelector("#diag pre").textContent);
  c.ok(en.length > 25, "zebrane teksty modułu po angielsku", en.length);

  await s.page.evaluate(() => JI18N.hub("pl")); await s.page.waitForTimeout(600);
  const pl = await sl.evaluate(zbierz);
  const zostaly = pl.filter(t => en.includes(t) && !STALE.test(t));
  c.ok(!zostaly.length, "po polsku nie zostaje angielski tekst w module", zostaly.slice(0, 10));
  const st = await sl.evaluate(() => ({ title: document.getElementById("title").textContent, status: document.getElementById("status").textContent, add: document.getElementById("bAdd").textContent.trim(), lang: JI18N.lang }));
  c.ok(st.lang === "pl" && /PRZEGLĄDAJ/.test(st.title) && /Dodaj folder/.test(st.add), "tytuł i przyciski po polsku", st);
  const plPanel = await sl.evaluate(() => document.querySelector("#diag pre").textContent);
  c.ok(/Biblioteka/.test(plPanel) && /Ostatnie zdarzenia/.test(plPanel) && !/Library|Recent events|Memory:/.test(plPanel), "panel diagnostyki po polsku", plPanel.slice(0, 160));
  c.ok(enPanel !== plPanel, "panel zmienił język");
  const rap = await sl.evaluate(() => SL.diag.report());
  c.ok(/raport diagnostyczny/.test(rap) && /Etap/.test(rap), "raport do schowka po polsku", rap.slice(0, 140));

  // nic nie ucięte: przyciski i pola paska mieszczą swój tekst (EN i PL), przy 1400 i 900 px
  const uciete = async () => sl.evaluate(() => [...document.querySelectorAll("button,.ro,label,#side h2,#side span,.empty span,.empty b")].filter(e => e.getBoundingClientRect().width > 0 && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2) && getComputedStyle(e).display !== "inline").map(e => (e.id || e.tagName) + ":" + e.textContent.trim().slice(0, 30)));
  for (const w of [1400, 900]) {
    await s.page.setViewportSize({ width: w, height: 700 }); await s.page.waitForTimeout(150);
    const u = await uciete(); c.ok(!u.length, "PL " + w + " px: teksty nie są ucięte", u);
    const sc = await sl.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight);
    c.ok(!sc, "PL " + w + " px: moduł mieści się w oknie");
    await H.shot(s.page, "i18n_pl_" + w + ".png");
  }
  // okno skrótów po polsku
  await sl.click("#bKeys"); await s.page.waitForTimeout(250);
  const k = await sl.evaluate(() => document.getElementById("jkeys-ovl").textContent);
  c.ok(/Tryb diagnostyczny/.test(k) && /Powrót do huba/.test(k) && !/Diagnostic mode|Back to hub/.test(k), "okno skrótów po polsku", k.slice(0, 200));
  await s.page.keyboard.press("Escape");

  // hub: kafelek po polsku
  await s.page.evaluate(() => show("hub")); await s.page.waitForTimeout(200);
  const tile = await s.page.evaluate(() => document.querySelector('[data-open="sample"]').closest(".card").textContent);
  c.ok(/Wszystkie Twoje sample/.test(tile) && /wyszukiwanie, filtry i tagi/.test(tile) && !/All your samples/.test(tile), "kafelek huba po polsku", tile.slice(0, 120));
  // inne kafelki bez zmian tłumaczenia (kolizja kluczy między słownikami)
  const ren = await s.page.evaluate(() => document.querySelector('[data-open="renamer"]').closest(".card").textContent);
  c.ok(/BPM i klucz automatycznie/.test(ren), "kafelek Beat Renamera ma swoje dotychczasowe tłumaczenie", ren.slice(0, 200));

  await s.page.evaluate(() => JI18N.hub("en")); await s.page.waitForTimeout(400);
  c.ok(/BROWSE/.test(await sl.evaluate(() => document.getElementById("title").textContent)), "powrót do angielskiego działa");
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
