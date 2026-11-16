// Eksport: klatki źródła z ffmpeg po kolei (2026-11-07) zamiast przewijania <video> na każdą klatkę.
// Plik testowy 4K z numerowanymi klatkami (jasność = numer klatki, klatki kluczowe co 5 s) - każda klatka eksportu musi pochodzić
// z właściwej klatki źródła: początek klipu w środku pliku (in), tempo 1,5×, przejście, 60 kl./s. Klip odwrócony i klatka stop
// idą dawnym sposobem (przewijanie). Tryb harnessa „ścieżki” (pliki ze ścieżką, ffmpeg w Node - jak w programie).
const H = require("./harness"), N = require("./narzedzia"), fs = require("fs"), path = require("path"), cp = require("child_process");
(async () => {
  const c = H.checker("t_eksport_klatki");
  const src = path.join(H.MEDIA, "idx4k.mp4");
  if (!fs.existsSync(src)) cp.execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=gray:s=3840x2160:r=30:d=10,geq=lum='20+2*mod(N\\,90)':cb=128:cr=128", "-f", "lavfi", "-i", "sine=f=220:d=10", "-c:v", "libx264", "-preset", "ultrafast", "-g", "150", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", src]);
  // wzorzec: jasność środka każdej klatki źródła (po tym samym zmniejszeniu)
  const ref = cp.execFileSync("ffmpeg", ["-v", "error", "-i", src, "-vf", "scale=1280:720:flags=bicubic,crop=2:2:639:359", "-f", "rawvideo", "-pix_fmt", "gray", "-"]);
  const REF = []; for (let i = 0; i < ref.length; i += 4) REF.push(ref[i]);
  const s = await H.launch({ sciezki: true }); const ve = s.ve;
  await H.importMedia(ve, ["idx4k.mp4"]);
  const a = await ve.evaluate(() => { const x = [...VE.assets.values()][0]; return { path: !!x.path, w: x.w, h: x.h, dur: x.dur }; });
  c.ok(a.path && a.w === 3840, "plik 4K wczytany ze ścieżką (tryb jak w programie)", a);
  // odczyt klatek eksportu: numer klatki źródła z jasności (najbliższa wartość we wzorcu wokół oczekiwanej)
  const sprawdz = async (nazwa, setup, t0, t1, oczek, stary) => {
    await ve.evaluate(([setup, stary]) => { VE.R.exNoFr = !!stary; VE.proj.fps = 30; VE.proj.w = 1280; VE.proj.h = 720; VE.proj.clips = []; VE.proj.trans = []; const x = [...VE.assets.values()][0], tr = VE.proj.tracks.filter(t => t.k === "v").pop();
      for (const q of setup) { const cl = VE.mkClip("video", tr.id, q.s, q.d, { a: x.id, name: "idx", in: q.in || 0, speed: q.speed || 1, rev: !!q.rev, freeze: !!q.freeze }); cl.tf.fit = "stretch"; VE.proj.clips.push(cl); }
      if (setup.trans) VE.proj.trans.push({ id: VE.uid(), a: VE.proj.clips[0].id, b: VE.proj.clips[1].id, type: "fade", d: 1 });
      VE.fixTrans(); VE.commit("t"); }, [setup, stary]);
    const e = await N.eksport(ve, { fmt: "mp4", t0, t1, res: "720", timeout: 600000 });
    if (!e.ok) { c.ok(false, nazwa + ": eksport", e.msg); return null; }
    const o = cp.execFileSync("ffmpeg", ["-v", "error", "-i", e.file, "-vf", "crop=2:2:639:359", "-f", "rawvideo", "-pix_fmt", "gray", "-"]);
    const zle = []; let n = 0;
    for (let k = 0; k * 4 < o.length; k++) { n++; const tm = t0 + k / 30, ex = oczek(tm); if (ex == null) continue; if (Math.abs(o[k * 4] - REF[ex]) > 3) zle.push([k, o[k * 4], REF[ex], ex]); }
    const tryb = await ve.evaluate(() => VE.R.exFrLast || []);
    console.log(`  ${nazwa}: ${n} klatek, ${e.sek} s, źle: ${zle.length}`, zle.slice(0, 3), "tryb:", tryb.join(",") || "przewijanie");
    return { zle, n, sek: e.sek, tryb };
  };
  const F = t => Math.floor(t * 30 + 1e-6);
  // 1. zwykły klip od 0, 2-4 s
  let r = await sprawdz("klip od 0", [{ s: 0, d: 10 }], 2, 4, tm => F(tm));
  c.ok(r && !r.zle.length && r.tryb.includes("ffmpeg"), "klip od 0: każda klatka z właściwej klatki źródła (ffmpeg)", r && r.zle.slice(0, 3));
  // 2. klip z początkiem w środku pliku (in = 3,37 s) i przesunięty na osi (s = 1)
  r = await sprawdz("in 3,37 s, s = 1 s", [{ s: 1, d: 5, in: 3.37 }], 1.5, 3.5, tm => F(3.37 + (tm - 1)));
  c.ok(r && !r.zle.length, "klip z przesuniętym początkiem źródła: klatki właściwe", r && r.zle.slice(0, 3));
  // 3. tempo 1,5×
  r = await sprawdz("tempo 1,5×", [{ s: 0, d: 6, speed: 1.5 }], 1, 3, tm => F(tm * 1.5));
  c.ok(r && !r.zle.length, "tempo 1,5×: klatki właściwe", r && r.zle.slice(0, 3));
  // 4. dwa klipy z przejściem: poza przejściem klatki właściwe (w przejściu mieszanka - pomijamy), oba klipy po kolei
  const setup4 = [{ s: 0, d: 3, in: 0 }, { s: 3, d: 3, in: 5 }]; setup4.trans = true;
  r = await sprawdz("2 klipy + przejście", setup4, 1.5, 4.5, tm => tm < 2.5 ? F(tm) : tm >= 3.5 ? F(5 + tm - 3) : null);
  c.ok(r && !r.zle.length, "dwa klipy z przejściem: klatki właściwe przed i po przejściu", r && r.zle.slice(0, 3));
  // 5. klip odwrócony - dawny sposób (przewijanie), wynik nadal poprawny (tolerancja ±1 klatka - przewijanie bywa niedokładne)
  r = await sprawdz("odwrócony", [{ s: 0, d: 4, in: 2, rev: true }], 1, 2, tm => F(2 + 4 - tm - 1e-3));
  c.ok(r && !r.tryb.includes("ffmpeg"), "klip odwrócony: dawny sposób (bez ffmpeg po kolei)", r && r.tryb);
  // 6. porównanie czasu: dawny sposób na tym samym fragmencie (60 klatek)
  const st = await sprawdz("klip od 0 - DAWNY sposób", [{ s: 0, d: 10 }], 2, 4, tm => F(tm), true);
  console.log(`  porównanie (60 klatek 4K → 720p): dawny ${st && st.sek} s (źle: ${st && st.zle.length}), nowy ${r ? "" : ""}`);
  c.ok(st && !st.tryb.includes("ffmpeg"), "flaga R.exNoFr wyłącza nowy sposób (do porównań)", st && st.tryb);
  // 7. wideo na cały kadr zakrywa warstwy pod sobą (nie są dekodowane); pomniejszone / półprzezroczyste / z zanikaniem - nie zakrywa
  const pk = await ve.evaluate(() => {
    VE.R.exNoFr = false; VE.proj.w = 3840; VE.proj.h = 2160; VE.proj.clips = []; VE.proj.trans = []; const x = [...VE.assets.values()][0], vt = VE.proj.tracks.filter(t => t.k === "v");
    const dol = VE.mkClip("video", vt[vt.length - 1].id, 0, 6, { a: x.id }), gora = VE.mkClip("video", vt[vt.length - 2].id, 1, 4, { a: x.id }); VE.proj.clips.push(dol, gora); VE.commit("t");
    const n = () => VE.R.plan(2).length, out = { pelny: n() };
    gora.tf.sc = .5; out.pomniejszony = n(); gora.tf.sc = 1;
    gora.tf.alpha = .7; out.krycie70 = n(); gora.tf.alpha = 1;
    gora.vfi = 2; out.narastanie = n(); out.poNarastaniu = VE.R.plan(3.5).length; gora.vfi = 0;
    VE.proj.w = 1080; VE.proj.h = 1920; out.innaProporcja = n(); gora.tf.fit = "fill"; out.wypelnij = n(); gora.tf.fit = "fit"; VE.proj.w = 3840; VE.proj.h = 2160;
    return out;
  });
  c.ok(pk.pelny === 1 && pk.pomniejszony === 2 && pk.krycie70 === 2 && pk.narastanie === 2 && pk.poNarastaniu === 1 && pk.innaProporcja === 2 && pk.wypelnij === 1,
    "wideo na cały kadr zakrywa warstwy pod sobą (pomniejszone, półprzezroczyste, w trakcie narastania, z pasami - nie)", pk);
  c.done(s.errors); await s.close();
})().catch(e => { console.error(e); process.exit(2); });
