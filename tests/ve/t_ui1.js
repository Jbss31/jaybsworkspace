// Seria UI, etap 1 (2026-11-07): naprawy zgłoszone przez użytkownika - (1) klik w środek filmu: klatka od razu (miniatura, potem dokładna
// z ffmpeg), (2) zwijanie sekcji Inspektora + „zwiń wszystko”, (3) efekt dodany w panelu widoczny na klipie („fx N”), klik = sekcja efektów,
// (4) miniatura w panelu mediów nie jest czarna (filmy zaczynające się od czerni).
const H = require("./harness"), N = require("./narzedzia"), path = require("path"), fs = require("fs"), cp = require("child_process");
(async () => {
  const c = H.checker("t_ui1"); const s = await H.launch({ sciezki: true }); const ve = s.ve, P = s.page; const shots = [];
  const D = path.join(__dirname, "..", "dane-lokalne", "video"), wait = ms => P.waitForTimeout(ms || 150);
  const v4k = fs.existsSync(D) ? fs.readdirSync(D).filter(f => /2160/.test(f)).map(f => path.join(D, f))[0] : null;
  const vid = v4k || path.join(H.OUT, "..", "media", "clip.webm");
  await H.importMedia(ve, [v4k || "clip.webm"]);
  await ve.evaluate(async () => { const a = [...VE.assets.values()][0]; await VE.opAddAsset(a.id, 0, null, true); VE.zoomFit(); VE.redraw(); });
  await ve.waitForFunction(() => { const a = [...VE.assets.values()][0]; return a.th && a.th.c.some(Boolean); }, null, { timeout: 60000 }).catch(() => { });
  // 1. klatka od razu po kliknięciu w środek klipu (linijka czasu)
  const tl = await H.box(ve, "#tl"), cid = await ve.evaluate(() => VE.proj.clips.find(q => q.k === "video").id);
  const x = await ve.evaluate(id => { const c = VE.clipById(id); return VE.TL.tx(c.s + c.d * 0.6); }, cid);
  const br = () => ve.evaluate(() => { const cv = document.getElementById("pv"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let s = [0, 0, 0], n = 0; for (let i = 0; i < d.length; i += 400) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; } return s.map(v => v / n); });
  const t0 = Date.now(); await P.mouse.click(tl.x + x, tl.y + 10); await wait(300);
  const b1 = await br(), w1 = await ve.evaluate(() => VE.R.pvWait);
  c.ok(b1[0] + b1[1] + b1[2] > 30, "0,3 s po kliknięciu w środek filmu podgląd nie jest czarny (miniatura / klatka)", { rgb: b1.map(Math.round), czeka: w1, plik: path.basename(vid) });
  await shot("po_0.3s");
  let ok = false; for (let i = 0; i < 60 && !ok; i++) { await wait(500); ok = await ve.evaluate(() => !VE.R.pvWait); }
  const tt = Date.now() - t0, info = await ve.evaluate(id => ({ qf: VE.R.qfN, ts: VE.srcTime(VE.clipById(id), VE.tm), el: VE.R.pvSrcInfo(VE.clipById(id)), err: VE.R.qfErr }), cid);
  c.ok(ok, "dokładna klatka w podglądzie (bez znaczka ⏳)", { ms: tt, ...info });
  // porównanie z klatką z ffmpeg w tym samym czasie źródła (średni kolor)
  const ref = cp.execFileSync("ffmpeg", ["-v", "error", "-ss", String(info.ts), "-i", vid, "-frames:v", "1", "-vf", "scale=64:36", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
  const rr = [0, 0, 0]; for (let i = 0; i < ref.length; i += 3) { rr[0] += ref[i]; rr[1] += ref[i + 1]; rr[2] += ref[i + 2]; } const n = ref.length / 3, rm = rr.map(v => v / n);
  const b2 = await br(), dd = Math.max(...b2.map((v, i) => Math.abs(v - rm[i])));
  c.ok(dd < 14, "kolor podglądu zgodny z klatką z ffmpeg w tym czasie (średnia różnica < 14)", { podglad: b2.map(Math.round), ffmpeg: rm.map(Math.round), roznica: Math.round(dd) });
  await shot("dokladna");
  // 2. zwijanie sekcji
  await ve.evaluate(id => VE.select([id]), cid); await wait(200);
  const sec = ve.locator("#insp .ih").first(), body = ve.locator("#insp .ib").first();
  const h0 = await body.evaluate(e => e.offsetHeight); await sec.click(); await wait(); const h1 = await body.evaluate(e => e.offsetHeight);
  c.ok(h0 > 10 && h1 === 0, "klik w nagłówek sekcji Inspektora zwija ją (wcześniej nie działało)", { h0, h1 });
  await sec.click(); await wait();
  await ve.locator("#insp .secall").click(); await wait();
  const all = await ve.evaluate(() => [...document.querySelectorAll("#insp .ib")].map(e => e.offsetHeight));
  c.ok(all.length > 2 && all.every(v => v === 0), "przycisk ⊟: wszystkie sekcje zwinięte", all);
  await shot("zwiniete");
  await ve.locator("#insp .secall").click(); await wait();
  // 3. efekt dodany w panelu: znaczek „fx 1” na klipie, klik pokazuje sekcję efektów
  await ve.evaluate(() => { const s = [...document.querySelectorAll("#insp select")].find(x => /Dodaj efekt/.test(x.options[0].textContent)); s.value = s.options[1].value; s.dispatchEvent(new Event("change")); });
  await wait(250);
  const fb = await ve.evaluate(id => { const c = VE.clipById(id), r = VE.TL.rows.find(q => q.tr.id === c.tr && !q.sub); return { b: VE.TL.fxBadge(c, VE.TL.tx(c.s), VE.TL.tx(VE.endOf(c)), r.y + 2, r.h - 4, VE.KLN.labelW.get(c.id)), n: c.fx.length }; }, cid);
  c.ok(fb.n === 1 && fb.b && fb.b.s === "fx 1", "efekt z panelu: znaczek „fx 1” na klipie", fb);
  await ve.evaluate(() => { VE.secOpen = {}; VE.inspect(); document.getElementById("insp").scrollTop = 0; });
  await ve.evaluate(() => { const h = [...document.querySelectorAll("#insp .ih")].find(e => /Efekty klipu/.test(e.textContent)); if (h && !h.classList.contains("shut")) h.click(); });
  await P.mouse.move(tl.x + fb.b.x + 6, tl.y + fb.b.y + 5); await wait(150);
  const tip = await ve.evaluate(() => document.getElementById("tl").title);
  await P.mouse.click(tl.x + fb.b.x + 6, tl.y + fb.b.y + 5); await wait(500);
  const open = await ve.evaluate(() => { const h = [...document.querySelectorAll("#insp .ih")].find(e => /Efekty klipu/.test(e.textContent)); return h && !h.classList.contains("shut"); });
  c.ok(/Efekty klipu: /.test(tip) && open, "podpowiedź z nazwą efektu; klik w „fx” otwiera sekcję efektów w Inspektorze", { tip, open });
  await shot("fx");
  // 4. warstwa korekcyjna: paski + zasięg (zrzut)
  await ve.evaluate(() => { VE.opAddFx("grade"); VE.redraw(); }); await wait(200); await shot("warstwa");
  // 5. miniatura w panelu mediów nie jest czarna
  const lum = await ve.evaluate(() => { const a = [...VE.assets.values()][0], cv = a.poster; if (!cv) return null; const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let s = 0, k = 0; for (let i = 0; i < d.length; i += 16) { s += d[i] * .2126 + d[i + 1] * .7152 + d[i + 2] * .0722; k++; } return Math.round(s / k); });
  c.ok(lum != null && lum >= 22, "miniatura w panelu mediów nie jest czarna", lum);

  async function shot(n) { const f = path.join(H.OUT, "ui1_" + n + ".png"); await P.screenshot({ path: f }); shots.push({ file: f, label: n }); }
  const dir = N.raportDir("ui1"); await N.arkusz(shots, path.join(dir, "zrzuty.png"), 2, 760); console.log("  raport:", dir);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
