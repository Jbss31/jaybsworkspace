// Szybkość eksportu w PRAWDZIWEJ aplikacji (Electron): klip 4K (plik użytkownika, jeśli jest) eksportowany do 1080p 60 kl./s -
// dawny sposób (przewijanie <video> na każdą klatkę) vs nowy (ffmpeg po kolei). Nowy musi być wyraźnie szybszy.
const H = require("./harness"), N = require("./narzedzia"), fs = require("fs"), path = require("path");
(async () => {
  const c = H.checker("t_eksport_szybkosc");
  if (!N.maElectron()) { console.log("  ℹ brak Electrona - test pominięty"); c.done([]); return; }
  const L = N.lokalne(); let src = L.video.find(f => N.probe(f).w >= 3000 && /^[\x20-\x7e]*$/.test(f));
  if (!src) src = path.join(H.MEDIA, "idx4k.mp4");
  if (!fs.existsSync(src)) { console.log("  ℹ brak pliku 4K - test pominięty"); c.done([]); return; }
  const a = await N.launchApp({ lang: "pl" }); const P = a.page;
  try {
    await P.click('[data-open="videoeditor"]'); const ve = await N.veFrame(P);
    await ve.waitForSelector(".ovl .mbox", { timeout: 20000 }); await ve.locator(".ovl .mbox button", { hasText: "Utwórz" }).click();
    await ve.setInputFiles("#fin", [src]);
    await ve.waitForFunction(() => { const x = [...VE.assets.values()]; return x.length && x.every(q => q.state === "ready"); }, null, { timeout: 120000 });
    const wyn = {};
    for (const stary of [true, false]) {
      await ve.evaluate(st => { VE.R.exNoFr = st; VE.proj.fps = 60; VE.proj.w = 1920; VE.proj.h = 1080; VE.proj.clips = []; const x = [...VE.assets.values()][0], tr = VE.proj.tracks.filter(t => t.k === "v").pop(); VE.proj.clips.push(VE.mkClip("video", tr.id, 0, Math.min(x.dur, 8), { a: x.id, name: "4k" })); VE.commit("t"); }, stary);
      const e = await N.eksport(ve, { fmt: "mp4", t0: 2, t1: 3.5, res: "1080", timeout: 900000 });
      const tm = (e.msg.match(/Średnio na klatkę:[^Z]*/) || [""])[0].trim();
      wyn[stary ? "dawny" : "nowy"] = { ok: e.ok, sek: e.sek, kls: +(90 / e.sek).toFixed(1), tm, tryb: await ve.evaluate(() => VE.R.exFrLast || []) };
      if (e.file) { const x = N.analizaPliku(e.file); c.ok(e.ok && x.frames === 90 && x.frozenRun <= 2, (stary ? "dawny" : "nowy") + " sposób: 90 klatek 1080p60, bez zamrożeń", { frames: x.frames, frozenRun: x.frozenRun }); }
    }
    console.log("  " + path.basename(src) + " → 1080p 60 kl./s, 1,5 s:", JSON.stringify(wyn));
    c.ok(wyn.nowy.tryb.includes("ffmpeg"), "nowy sposób użyty (ffmpeg po kolei)", wyn.nowy.tryb);
    c.ok(wyn.nowy.sek < wyn.dawny.sek / 2, "eksport co najmniej 2× szybszy niż dawny sposób", { dawny: wyn.dawny.kls + " kl./s", nowy: wyn.nowy.kls + " kl./s" });
    N.zapisz(path.join(N.raportDir("eksport-szybkosc"), "wynik.json"), wyn);
  } catch (e) { c.ok(false, "wyjątek: " + (e && e.message || e)); }
  c.ok(!a.main.length, "proces główny bez błędów", a.main.slice(0, 3));
  c.done(a.errors); await a.close();
})().catch(e => { console.error(e); process.exit(2); });
