// Okno „Zmień wygląd…” Visualizer+: ostrzeżenie raz na uruchomienie programu, ukryty silnik nie zabiera fokusu klawiatury,
// suwak głośności w naturalnej wielkości z przeciąganym polem wartości (prawdziwa mysz).
const H = require("./harness"), fs = require("fs"), os = require("os"), path = require("path");
(async () => {
  const c = H.checker("t_vz_okno");
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), "jaybs-profil-"));
  const vis = (fr) => fr.evaluate(() => getComputedStyle(document.getElementById("wrn")).display !== "none");
  const setup = async (s) => {
    await H.importMedia(s.ve, ["beat.wav"]);
    await s.ve.evaluate(async () => { const a = [...VE.assets.values()][0]; await VE.opAddAsset(a.id, 0, null, true); VE.seek(1); });
    await s.ve.click("#bviz2"); await s.page.waitForTimeout(300);
    await s.ve.evaluate(() => VE.selectIds([VE.proj.clips.find(x => x.k === "viz2").id]));
  };
  const openDlg = async (s) => { await s.ve.click("#vzchange"); await s.ve.waitForSelector("#vzdlg #vzedit"); const f = await (await s.ve.$("#vzedit")).contentFrame(); await f.waitForSelector("#wok", { state: "attached" }); await s.page.waitForTimeout(500); return f; };
  const closeDlg = async (s) => { await s.ve.click("#vzno"); await s.page.waitForTimeout(150); };

  // ---- uruchomienie 1 ----
  let s = await H.launch({ profile: prof }); const P = s.page;
  await setup(s); await P.waitForTimeout(2500); // ukryty silnik zdążył się załadować
  const foc = await s.ve.evaluate(() => { const a = document.activeElement; return a ? a.tagName + "#" + a.id : ""; });
  c.ok(!/^IFRAME/.test(foc), "ukryty silnik Visualizer+ nie zabiera fokusu", foc);
  await P.keyboard.press("Space"); await P.waitForTimeout(500);
  c.ok(await s.ve.evaluate(() => VE.isPlaying()), "spacja włącza odtwarzanie po dodaniu Visualizer+");
  await P.keyboard.press("Space"); await P.waitForTimeout(200);
  const engF = P.frames().filter(x => /visualizer\/index\.html\?vz=1&eng=1/.test(x.url()));
  const engWarn = []; for (const x of engF) engWarn.push(await x.evaluate(() => getComputedStyle(document.getElementById("wrn")).display));
  c.ok(engWarn.length > 0 && engWarn.every(d => d === "none"), "w ukrytym silniku ostrzeżenie się nie pokazuje", engWarn);
  let f = await openDlg(s);
  c.ok(await vis(f), "1. otwarcie okna w tym uruchomieniu: ostrzeżenie widoczne");
  // naturalna wielkość: brak pomniejszania ramki
  const geo = await s.ve.evaluate(() => { const f = document.getElementById("vzedit"), r = f.getBoundingClientRect(); return { w: r.width, cw: f.clientWidth, tr: getComputedStyle(f).transform }; });
  c.ok(geo.tr === "none" && Math.abs(geo.w - geo.cw) < 2 && geo.w > 1000, "okno wyglądu w naturalnej wielkości (bez pomniejszania)", geo);
  await f.click("#wok"); await P.waitForTimeout(100);
  c.ok(!(await vis(f)), "„I understand” chowa ostrzeżenie");
  // głośność: suwak + pole wartości
  const vb = await f.$eval("#vol", e => { const r = e.getBoundingClientRect(); return { w: r.width }; });
  c.ok(vb.w >= 150, "suwak głośności ma co najmniej 150 px", vb);
  const vv = await (await f.$("#volv")).boundingBox();
  c.ok((await f.$eval("#volv", e => e.textContent)) === "80%", "pole wartości pokazuje 80%");
  await P.mouse.move(vv.x + vv.width / 2, vv.y + vv.height / 2); await P.mouse.down(); await P.mouse.move(vv.x + vv.width / 2 - 60, vv.y + vv.height / 2, { steps: 10 }); await P.mouse.up(); await P.waitForTimeout(80);
  let st = await f.evaluate(() => ({ t: document.getElementById("volv").textContent, r: +document.getElementById("vol").value, a: au.volume }));
  c.ok(st.r < .8 && Math.abs(st.a - st.r) < 1e-9 && st.t === Math.round(st.r * 100) + "%", "przeciągnięcie pola w lewo ścisza (suwak, dźwięk i liczba zgodne)", st);
  const r0 = st.r; await P.keyboard.down("Shift"); await P.mouse.move(vv.x + vv.width / 2, vv.y + vv.height / 2); await P.mouse.down(); await P.mouse.move(vv.x + vv.width / 2 + 40, vv.y + vv.height / 2, { steps: 10 }); await P.mouse.up(); await P.keyboard.up("Shift"); await P.waitForTimeout(80);
  st = await f.evaluate(() => ({ r: +document.getElementById("vol").value }));
  c.ok(st.r > r0 && st.r - r0 < .1, "Shift = precyzyjnie (mała zmiana)", { r0, r: st.r });
  // klik w suwak myszą
  const sb = await (await f.$("#vol")).boundingBox();
  await P.mouse.click(sb.x + sb.width * .25, sb.y + sb.height / 2); await P.waitForTimeout(80);
  st = await f.evaluate(() => ({ t: document.getElementById("volv").textContent, a: au.volume }));
  c.ok(st.a > .1 && st.a < .4 && st.t === Math.round(st.a * 100) + "%", "klik w suwak ustawia głośność i liczbę", st);
  // dwuklik na suwaku = 80 %
  await P.mouse.dblclick(sb.x + sb.width * .6, sb.y + sb.height / 2); await P.waitForTimeout(80);
  st = await f.evaluate(() => ({ t: document.getElementById("volv").textContent, a: au.volume }));
  c.ok(st.t === "80%" && Math.abs(st.a - .8) < 1e-9, "dwuklik na suwaku przywraca 80%", st);
  // klik w liczbę = wpisanie wartości
  await P.mouse.click(vv.x + vv.width / 2, vv.y + vv.height / 2); await P.waitForTimeout(80);
  await P.keyboard.press("Control+A"); await P.keyboard.type("35"); await P.keyboard.press("Enter"); await P.waitForTimeout(80);
  st = await f.evaluate(() => ({ t: document.getElementById("volv").textContent, a: au.volume }));
  c.ok(st.t === "35%" && Math.abs(st.a - .35) < 1e-9, "klik w liczbę + wpisanie 35 + Enter", st);
  await closeDlg(s);
  f = await openDlg(s);
  c.ok(!(await vis(f)), "2. otwarcie w tym samym uruchomieniu: brak ostrzeżenia");
  await closeDlg(s);
  // moduł Visualizer w tym samym uruchomieniu: też bez ostrzeżenia
  await P.evaluate(() => show("visualizer")); let vf = null;
  for (let i = 0; i < 100 && !vf; i++) { vf = P.frames().find(x => /modules\/visualizer\/index\.html/.test(x.url()) && !/vz=1/.test(x.url())); if (!vf) await P.waitForTimeout(100); }
  await vf.waitForSelector("#wrn", { state: "attached" }); await P.waitForTimeout(500);
  c.ok(!(await vis(vf)), "moduł Visualizer w tym samym uruchomieniu: brak ostrzeżenia");
  c.ok((await vf.$eval("#volv", e => e.textContent)) === "80%", "moduł Visualizer: nowe pole głośności jest");
  const errs1 = s.errors.slice(); await s.close();

  // ---- uruchomienie 2 (ten sam profil = ten sam localStorage, nowy sessionStorage) ----
  s = await H.launch({ profile: prof });
  await setup(s); f = await openDlg(s);
  c.ok(await vis(f), "po ponownym uruchomieniu programu ostrzeżenie znów raz się pokazuje");
  await f.check("#wnc"); await f.click("#wok"); await s.page.waitForTimeout(50);
  const errs2 = s.errors.slice(); await s.close();

  // ---- uruchomienie 3: wyłączone na stałe ----
  s = await H.launch({ profile: prof });
  await s.page.evaluate(() => show("visualizer")); await s.page.waitForTimeout(1500);
  vf = s.page.frames().find(x => /modules\/visualizer\/index\.html/.test(x.url()) && !/vz=1/.test(x.url()));
  c.ok(vf && !(await vis(vf)), "po „Don't show this again”: moduł Visualizer bez ostrzeżenia po restarcie");
  await s.page.evaluate(() => show("videoeditor")); await setup(s); f = await openDlg(s);
  c.ok(!(await vis(f)), "po „Don't show this again”: okno wyglądu bez ostrzeżenia po restarcie");
  await s.page.screenshot({ path: H.OUT + "/vz_okno.png" });
  c.done([...errs1, ...errs2, ...s.errors]); await s.close();
  fs.rmSync(prof, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(2); });
