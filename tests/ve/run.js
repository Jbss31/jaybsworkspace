// Testy Video Editora - uruchamianie jedną komendą, także na Windows w prawdziwym programie (Electron):
//   npm run test:ve                     szybki zestaw
//   npm run test:ve -- pelny            pełny zestaw (z motywami, tempem bitów i 5 losowymi Visualizer+)
//   npm run test:ve -- losowe 5         5 losowych testów Visualizer+ (losowe seedy)
//   npm run test:ve -- seed=12345       jeden losowy test z podanym seedem (powtórzenie znalezionego błędu)
//   npm run test:ve -- t_app t_scen     wybrane testy
//   npm run test:ve -- exe              zbudowany program (dist/win-unpacked/*.exe - patrz komunikat, jak go zbudować); exe=ścieżka = inny plik
// Wyniki: tests/dane-lokalne/raporty/<data_godzina>_test-ve/ i kopia w raporty/ostatni/ (folder ignorowany przez Gita):
//   raport.txt / raport.json (wyniki, seedy, czasy), logi/<test>.txt (pełne wyjście), zrzuty/<test>/ (zrzuty ekranu i klatki),
//   pomiary.txt (płynność, kl./s, czasy), konsola.txt (błędy konsoli i procesu głównego), system.json (Windows, Electron, karta graficzna).
"use strict";
const path = require("path"), fs = require("fs"), os = require("os"), cp = require("child_process");
const HERE = __dirname, ROOT = path.resolve(HERE, "../.."), LOCAL = process.env.JDATA || path.join(ROOT, "tests", "dane-lokalne");
const RAPORTY = path.join(LOCAL, "raporty");
const WIN = process.platform === "win32";

// ---- zestawy (jak w run.sh) ----
const STARE = "t_boot t_nav t_vz t_crv t_i18n_nowe t_vz_okno t_vz_przejscia t_vz_miks t_gif t_vz_wiele".split(" ");
const SZYBKI = "t_boot t_app t_scen t_svg t_przejscia_sciezki t_szuflada t_linia t_krzywe2 t_rytm t_ui1 t_ui2 t_viz_stary t_koder t_presety t_glosnosc t_seria t_mapa t_napisy t_vz_pomiar t_postep t_publ t_styl t_style t_kolor_pomiar t_kolor t_kadr t_czcionki t_losowe".split(" ");
// zbudowany program: start, eksport MP4 (procesor i karta graficzna, ffmpeg z programu), GIF, okna zapisu, seria z plikami obok filmu, kolory
const EXE_LISTA = "t_boot t_ui1 t_glosnosc t_koder t_gif t_napisy t_publ t_seria t_kolor t_kadr t_czcionki".split(" ");
const PELNY = [...STARE, ..."t_app t_scen t_svg t_przejscia_sciezki t_szuflada t_linia t_krzywe2 t_rytm t_ui1 t_ui2 t_eksport_klatki t_eksport_szybkosc t_bpm t_motywy t_viz_stary t_koder t_presety t_glosnosc t_seria t_mapa t_napisy t_vz_pomiar t_postep t_publ t_styl t_style t_kolor_pomiar t_kolor t_kadr t_czcionki t_losowe".split(" ")];
const args = process.argv.slice(2), env = { ...process.env };
let lista, zestaw = args[0] || "szybki";
const seedArg = args.find(a => /^seed=\d+$/i.test(a));
if (seedArg) { env.SEED = seedArg.split("=")[1]; lista = ["t_losowe"]; zestaw = "seed " + env.SEED; }
else if (zestaw === "szybki") { lista = SZYBKI; env.SZYBKO = "1"; env.KROTKO = "1"; }
else if (zestaw === "pelny") { lista = PELNY; env.LOSOWE_N = env.LOSOWE_N || "5"; }
else if (zestaw === "losowe") { lista = ["t_losowe"]; if (/^\d+$/.test(args[1] || "")) env.LOSOWE_N = args[1]; }
else if (zestaw === "stare") lista = STARE;
else if (zestaw === "exe" || /^exe=/.test(zestaw)) {
  let exe = /^exe=/.test(zestaw) ? zestaw.slice(4) : "";
  if (!exe) { const d = path.join(ROOT, "dist", "win-unpacked"); try { exe = fs.readdirSync(d).filter(f => /\.exe$/i.test(f) && !/uninstall|elevate/i.test(f)).map(f => path.join(d, f))[0] || ""; } catch { } }
  if (!exe || !fs.existsSync(exe)) {
    console.log("\nNie znalazłem zbudowanego programu (dist\\win-unpacked\\Jaybs Workspace.exe). Zbuduj go raz (kilka minut, wynik w folderze dist - nie trafia do Gita):\n\n  npx electron-builder --win dir \"--config.electronDist=node_modules/electron/dist\" --publish never\n\n(cudzysłów jest potrzebny w PowerShellu - bez niego dzieli argument na kropce)\n\nPotem:  npm run test:ve -- exe\n");
    process.exit(2);
  }
  env.JEXE = exe; lista = EXE_LISTA; zestaw = "exe: " + exe;
}
else { lista = args.filter(a => /^t_[a-z0-9_]+$/i.test(a)); zestaw = "wybrane"; }
lista = lista.filter(t => fs.existsSync(path.join(HERE, t + ".js")));
if (!lista.length) { console.log("Brak testów do uruchomienia. Przykład: npm run test:ve  albo  npm run test:ve -- t_app"); process.exit(2); }

// ---- wymagania ----
const need = m => { try { require.resolve(m, { paths: [ROOT, HERE] }); return true; } catch { return false; } };
if (!need("playwright") && !need("playwright-core")) {
  console.log("\nBrakuje biblioteki testowej. Zainstaluj ją raz (w folderze programu):\n\n  npm install --save-dev playwright-core@1.63.0\n");
  process.exit(2);
}
if (WIN) {
  env.JTEST_MODE = env.JTEST_MODE || "electron";
  // ffmpeg z programu (ffmpeg-static) na początku PATH - testy wołają „ffmpeg”
  try { const ff = require(path.join(ROOT, "node_modules", "ffmpeg-static")); if (ff && fs.existsSync(ff)) { env.FFMPEG = env.FFMPEG || ff; env.PATH = path.dirname(ff) + path.delimiter + (env.PATH || env.Path || ""); env.Path = env.PATH; } } catch { }
}
env.NODE_PATH = [env.NODE_PATH, path.join(ROOT, "node_modules")].filter(Boolean).join(path.delimiter);
env.FORCE_COLOR = "0";

// ---- folder wyników ----
const pad = n => String(n).padStart(2, "0"), d = new Date();
const stampTxt = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
const RUN = path.join(RAPORTY, stampTxt + "_test-ve");
fs.mkdirSync(path.join(RUN, "logi"), { recursive: true }); fs.mkdirSync(path.join(RUN, "zrzuty"), { recursive: true });
const OUT = path.join(env.JTEST_DIR || path.join(os.tmpdir(), "jaybs-tests"), "out");
fs.mkdirSync(OUT, { recursive: true });
const listFiles = d => { try { return fs.readdirSync(d).map(f => { const p = path.join(d, f); const st = fs.statSync(p); return { f, p, m: st.mtimeMs, dir: st.isDirectory(), size: st.size }; }); } catch { return []; } };

// ---- informacje o komputerze i programie (karta graficzna - dla pomiarów płynności i eksportu) ----
async function systemInfo() {
  const info = {
    data: new Date().toISOString(), zestaw, platforma: process.platform, system: os.release(), cpu: (os.cpus()[0] || {}).model, rdzenie: os.cpus().length,
    ram_GB: +(os.totalmem() / 2 ** 30).toFixed(1), node: process.version, tryb: env.JTEST_MODE || (WIN ? "electron" : "chromium")
  };
  if (info.tryb !== "electron") return info;
  try {
    for (const k of ["JTEST_MODE", "FFMPEG", "PATH", "JEXE"]) if (env[k]) process.env[k] = env[k];
    const H = require("./harness");
    const a = await H.launchApp({});
    info.electron = await a.app.evaluate(async ({ app, screen }) => ({
      spakowany: app.isPackaged, plik: process.execPath, wersje: { electron: process.versions.electron, chrome: process.versions.chrome }, gpu: app.getGPUFeatureStatus(),
      gpuInfo: await app.getGPUInfo("basic").catch(e => String(e)), ekran: screen.getPrimaryDisplay().size, skala: screen.getPrimaryDisplay().scaleFactor
    }));
    info.webcodecs = await a.page.evaluate(async () => {
      if (!window.VideoEncoder) return { VideoEncoder: false };
      const r = {}; for (const [n, codec] of [["H.264", "avc1.640028"], ["H.265", "hvc1.1.6.L120.90"]]) for (const hw of ["prefer-hardware", "prefer-software"]) {
        try { r[n + " " + hw] = (await VideoEncoder.isConfigSupported({ codec, width: 1920, height: 1080, bitrate: 8e6, framerate: 30, hardwareAcceleration: hw })).supported; } catch (e) { r[n + " " + hw] = "błąd: " + e.message; }
      }
      return r;
    });
    await a.close();
  } catch (e) { info.blad = String(e && e.message || e); }
  return info;
}

(async () => {
  const t00 = Date.now();
  console.log(`Testy Video Editora: ${zestaw} (${lista.length}) · tryb: ${env.JTEST_MODE || (WIN ? "electron" : "chromium")}\nWyniki: ${RUN}\n` + (WIN ? "Podczas testów otwiera się okno programu - nie ruszaj myszki ani klawiatury.\n" : ""));
  const sys = await systemInfo();
  fs.writeFileSync(path.join(RUN, "system.json"), JSON.stringify(sys, null, 2));
  const wyniki = [], pomiary = [], konsola = [];
  for (const t of lista) {
    const raportyPrzed = new Set(listFiles(RAPORTY).filter(x => x.dir).map(x => x.f)), outPrzed = new Map(listFiles(OUT).map(x => [x.f, x.m]));
    const s = Date.now(); console.log("=== " + t);
    const log = [];
    const code = await new Promise(res => {
      const ch = cp.spawn(process.execPath, [path.join(HERE, t + ".js")], { cwd: HERE, env, windowsHide: true });
      const on = d => { const x = String(d); process.stdout.write(x); log.push(x); };
      ch.stdout.on("data", on); ch.stderr.on("data", on);
      ch.on("close", c => res(c)); ch.on("error", e => { log.push(String(e)); res(-1); });
    });
    const txt = log.join(""), sek = Math.round((Date.now() - s) / 1000);
    fs.writeFileSync(path.join(RUN, "logi", t + ".txt"), txt);
    // wynik testu: ostatnia linia „nazwa: X OK, Y BŁĄD”; test losowy wypisuje linię na każdy seed („nazwa seed N: …”) - wtedy suma
    const ms = [...txt.matchAll(/^(\S+)( seed \d+)?: (\d+) OK, (\d+) BŁĄD/gm)], ps = ms.filter(x => x[2]);
    const m = ps.length ? [null, t, String(ps.reduce((a, x) => a + +x[3], 0)), String(ps.reduce((a, x) => a + +x[4], 0))] : (ms.length ? [null, ms[ms.length - 1][1], ms[ms.length - 1][3], ms[ms.length - 1][4]] : null);
    const bledy = txt.split(/\r?\n/).filter(l => /^\s*✗/.test(l)).map(l => l.trim().slice(0, 600));
    const seedy = [...new Set([...txt.matchAll(/seed[=: ]+(\d{3,})/gi)].map(x => x[1]))];
    wyniki.push({ test: t, ok: m ? +m[2] : 0, bledy: m ? +m[3] : (code === 0 ? 0 : 1), kod: code, sek, seedy, listaBledow: bledy, pominiety: /test pominięty/.test(txt) });
    for (const l of txt.split(/\r?\n/)) {
      if (/kl\.\/s|fps|ms\b|opóźnien|płynno|średnio|czas/i.test(l) && !/^\s*✗/.test(l)) pomiary.push(t + ": " + l.trim().slice(0, 400));
      if (/błędy konsoli|PAGEERR|CONSOLE|MAIN |Uncaught|Error:/.test(l)) konsola.push(t + ": " + l.trim().slice(0, 600));
    }
    // zrzuty: nowe pliki PNG/JPG z katalogu wyników testów
    const nowe = listFiles(OUT).filter(x => !x.dir && /\.(png|jpe?g)$/i.test(x.f) && outPrzed.get(x.f) !== x.m);
    if (nowe.length) { const zd = path.join(RUN, "zrzuty", t); fs.mkdirSync(zd, { recursive: true }); for (const x of nowe) fs.copyFileSync(x.p, path.join(zd, x.f)); }
    // raporty utworzone przez test (losowe Visualizer+, scenariusze: arkusze, OPIS.txt, projekt przy błędzie)
    const noweR = listFiles(RAPORTY).filter(x => x.dir && !raportyPrzed.has(x.f) && x.f !== path.basename(RUN) && x.f !== "ostatni").map(x => x.f);
    if (noweR.length) wyniki[wyniki.length - 1].raporty = noweR;
    console.log(`    (${t}: ${sek} s)`);
  }
  const suma = wyniki.reduce((a, w) => ({ ok: a.ok + w.ok, b: a.b + w.bledy }), { ok: 0, b: 0 }), min = ((Date.now() - t00) / 60000).toFixed(1);
  const lines = [
    `Testy Video Editora — ${stampTxt}`, `Zestaw: ${zestaw} · tryb: ${sys.tryb} · ${sys.platforma} · ${sys.cpu || ""} · RAM ${sys.ram_GB} GB` + (sys.electron ? ` · Electron ${sys.electron.wersje.electron}` + (sys.electron.spakowany ? " · ZBUDOWANY PROGRAM" : "") : ""),
    `Wynik: ${suma.ok} OK, ${suma.b} BŁĄD · czas ${min} min`, ""
  ];
  for (const w of wyniki) {
    lines.push(`${w.bledy || w.kod ? "✗" : "✓"} ${w.test}: ${w.ok} OK, ${w.bledy} BŁĄD (${w.sek} s)` + (w.pominiety ? " — POMINIĘTY" : "") + (w.seedy.length ? " · seedy: " + w.seedy.join(", ") : "") + (w.raporty ? " · raporty: " + w.raporty.join(", ") : ""));
    for (const b of w.listaBledow) lines.push("     " + b);
  }
  fs.writeFileSync(path.join(RUN, "raport.txt"), lines.join("\n") + "\n");
  fs.writeFileSync(path.join(RUN, "raport.json"), JSON.stringify({ stamp: stampTxt, zestaw, system: sys, suma, minuty: +min, wyniki }, null, 2));
  fs.writeFileSync(path.join(RUN, "pomiary.txt"), pomiary.join("\n") + "\n");
  fs.writeFileSync(path.join(RUN, "konsola.txt"), (konsola.length ? konsola.join("\n") : "(brak błędów konsoli)") + "\n");
  // kopia „ostatni” - zawsze ten sam folder dla Claude
  const LAST = path.join(RAPORTY, "ostatni");
  try { fs.rmSync(LAST, { recursive: true, force: true }); fs.cpSync(RUN, LAST, { recursive: true }); } catch (e) { console.log("(nie udało się skopiować do „ostatni”: " + e.message + ")"); }
  console.log("\n" + lines.slice(0, 3).join("\n"));
  console.log(`\nGotowe. Wyniki: ${RUN}\nNapisz w czacie z Claude, że testy się skończyły — przeczyta folder „raporty\\ostatni”.`);
  process.exit(suma.b ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
