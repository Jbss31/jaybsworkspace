// Etap a: zakładka i kafelek w hubie, otwarcie modułu, gotowość, powrót F2, pasek zakładek mieści się w wąskim oknie.
const H = require("./harness");
(async () => {
  const c = H.checker("t_start");
  const s = await H.launch({ hubOnly: true, lang: "en" });
  const hub = await s.page.evaluate(() => ({
    tab: !!document.querySelector("#t-sample"), tile: !!document.querySelector('[data-open="sample"]'),
    tabs: document.querySelectorAll("#tabs button").length, tiles: document.querySelectorAll("#home .card").length
  }));
  c.ok(hub.tab, "hub ma zakładkę SAMPLE LIBRARY", hub);
  c.ok(hub.tile, "hub ma kafelek SAMPLE LIBRARY", hub);
  c.ok(hub.tabs === 9 && hub.tiles === 8, "pozostałe zakładki i kafelki są na miejscu (9 zakładek, 8 kafelków)", hub);
  await H.shot(s.page, "start_hub.png");

  // otwarcie kafelkiem (prawdziwe kliknięcie)
  await s.page.locator('[data-open="sample"]').scrollIntoViewIfNeeded();
  await s.page.click('[data-open="sample"]');
  const sl = await H.waitFrame(s.page, "sample");
  await sl.waitForFunction(() => window.SL && SL.diag && document.getElementById("status").textContent, null, { timeout: 30000 });
  await s.page.waitForTimeout(300);
  const st = await sl.evaluate(() => ({
    title: document.getElementById("title").textContent, status: document.getElementById("status").textContent,
    ready: SL.events.some(e => e.type === "start"), themed: SL.events.some(e => e.type === "theme"),
    empty: !!document.querySelector("#empty b"), w: innerWidth, h: innerHeight, scroll: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
    icons: document.querySelectorAll("[data-ico] svg").length
  }));
  c.ok(/SAMPLE LIBRARY/.test(st.title), "moduł pokazuje tytuł", st.title);
  c.ok(st.status.length > 5, "pasek stanu ma tekst", st.status);
  c.ok(st.ready && st.themed, "moduł zgłosił gotowość i dostał motyw z huba", st);
  c.ok(st.empty, "pusty ekran z opisem jest widoczny", st);
  c.ok(!st.scroll, "moduł mieści się w oknie (bez przewijania strony)", st);
  c.ok(st.icons >= 2, "ikony na przyciskach", st.icons);
  const hubState = await s.page.evaluate(() => ({ view: document.body.dataset.view, on: document.querySelector("#t-sample").classList.contains("on") }));
  c.ok(hubState.view === "sample" && hubState.on, "hub pokazuje moduł i podświetla zakładkę", hubState);
  await H.shot(s.page, "start_modul.png");

  // F2 w module wraca do huba; F8 zmienia motyw w całym programie
  await sl.locator("#list").focus();
  const th0 = await s.page.evaluate(() => +document.body.dataset.theme);
  await s.page.keyboard.press("F8"); await s.page.waitForTimeout(250);
  const th1 = await s.page.evaluate(() => +document.body.dataset.theme), thM = await sl.evaluate(() => SL.theme);
  c.ok(th1 !== th0 && thM === th1, "F8 w module zmienia motyw huba i modułu", { th0, th1, thM });
  await s.page.keyboard.press("F2"); await s.page.waitForTimeout(250);
  c.ok(await s.page.evaluate(() => document.body.dataset.view) === "hub", "F2 w module wraca do huba");

  // pasek zakładek: 9 zakładek musi się zmieścić w wąskim oknie (EN i PL, kilka motywów)
  const zle = [];
  for (const lang of ["en", "pl"]) {
    await s.page.evaluate(l => JI18N.hub(l), lang);
    for (const w of [900, 1000, 1120, 1280]) {
      await s.page.setViewportSize({ width: w, height: 700 });
      for (const th of [0, 2, 6, 9, 10, 15]) {
        await s.page.evaluate(i => applyTheme(i), th); await s.page.waitForTimeout(40);
        const m = await s.page.evaluate(() => { const t = document.getElementById("tabs"), r = t.getBoundingClientRect(); return { over: t.scrollWidth - t.clientWidth, right: Math.round(r.right), vw: innerWidth, page: document.documentElement.scrollWidth - innerWidth }; });
        if (m.over > 1 || m.right > m.vw || m.page > 0) zle.push({ lang, w, th, ...m });
      }
      if (w === 900) await H.shot(s.page, "start_hub_900_" + lang + ".png");
    }
  }
  c.ok(!zle.length, "pasek zakładek mieści się przy 900–1280 px (EN/PL, 6 motywów)", zle.slice(0, 6));
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
