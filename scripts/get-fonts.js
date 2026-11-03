// Pobiera darmowe czcionki Google Fonts (licencja OFL) z paczek npm @fontsource,
// kopiuje je do ./fonts i tworzy fonts/fonts.js (lista czcionek dla programu).
// Uruchamia się automatycznie w GitHub Actions. Lokalnie: node scripts/get-fonts.js
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const LIST = [
  ["Press Start 2P","press-start-2p"],["Silkscreen","silkscreen"],["VT323","vt323"],["DotGothic16","dotgothic16"],["Tiny5","tiny5"],
  ["Orbitron","orbitron"],["Audiowide","audiowide"],["Michroma","michroma"],["Syncopate","syncopate"],["Iceland","iceland"],["Megrim","megrim"],
  ["Major Mono Display","major-mono-display"],["Share Tech Mono","share-tech-mono"],["Unica One","unica-one"],["Squada One","squada-one"],["Tourney","tourney"],
  ["Black Ops One","black-ops-one"],["Saira Stencil One","saira-stencil-one"],["Wallpoet","wallpoet"],["Russo One","russo-one"],["Staatliches","staatliches"],
  ["Bungee","bungee"],["Bungee Inline","bungee-inline"],["Bungee Shade","bungee-shade"],["Faster One","faster-one"],["Monoton","monoton"],["Fascinate Inline","fascinate-inline"],
  ["Rubik Glitch","rubik-glitch"],["Rubik Wet Paint","rubik-wet-paint"],["Rubik Mono One","rubik-mono-one"],["Righteous","righteous"],
  ["Nosifer","nosifer"],["Creepster","creepster"],["Eater","eater"],["Butcherman","butcherman"],["Frijole","frijole"],["Metal Mania","metal-mania"],
  ["Pirata One","pirata-one"],["UnifrakturCook","unifrakturcook"],["Cinzel Decorative","cinzel-decorative"],["New Rocker","new-rocker"],["Jolly Lodger","jolly-lodger"],
  ["Special Elite","special-elite"],["Permanent Marker","permanent-marker"],["Rock Salt","rock-salt"],["Bangers","bangers"],["Lobster","lobster"],["Pacifico","pacifico"],
  ["Shrikhand","shrikhand"],["Great Vibes","great-vibes"],["Knewave","knewave"],["Titan One","titan-one"],["Luckiest Guy","luckiest-guy"],["Chewy","chewy"],
  ["Sigmar One","sigmar-one"],["Erica One","erica-one"],["Fredericka the Great","fredericka-the-great"],["Anton","anton"],["Bebas Neue","bebas-neue"],
  ["Sancreek","sancreek"],["Rye","rye"],["Plaster","plaster"],["Black Han Sans","black-han-sans"],["Dela Gothic One","dela-gothic-one"],["Reggae One","reggae-one"],
  ["Rampart One","rampart-one"],["Londrina Solid","londrina-solid"],["Londrina Shadow","londrina-shadow"],["Fugaz One","fugaz-one"],["Racing Sans One","racing-sans-one"]
];

const root = path.join(__dirname, "..");
const tmp = path.join(root, ".fontcache");
const out = path.join(root, "modules", "visualizer", "fonts");
fs.mkdirSync(out, { recursive: true });
fs.mkdirSync(tmp, { recursive: true });
if (!fs.existsSync(path.join(tmp, "package.json"))) fs.writeFileSync(path.join(tmp, "package.json"), '{"name":"fontcache","private":true}');

function install(ids) {
  try {
    execSync("npm install --no-audit --no-fund " + ids.map(i => "@fontsource/" + i).join(" "), { cwd: tmp, stdio: "ignore", timeout: 900000 });
    return true;
  } catch (e) { return false; }
}

if (!process.env.FONTS_SKIP_INSTALL) {
  const ids = LIST.map(x => x[1]);
  if (!install(ids)) {
    console.log("Instalacja zbiorcza nie powiodła się - instaluję pojedynczo...");
    for (const id of ids) if (!install([id])) console.log("  pominięto:", id);
  }
}

const manifest = [];
for (const [name, id] of LIST) {
  const dir = path.join(tmp, "node_modules", "@fontsource", id, "files");
  if (!fs.existsSync(dir)) continue;
  const cand = fs.readdirSync(dir)
    .map(f => ({ f, m: f.match(/-latin-(\d+|wght)-normal\.woff2$/) }))
    .filter(x => x.m)
    .map(x => ({ f: x.f, w: x.m[1] === "wght" ? "100 900" : +x.m[1] }));
  if (!cand.length) continue;
  const pick = cand.find(x => x.w === 400) || cand.sort((a, b) => (+a.w || 0) - (+b.w || 0))[0];
  const dest = id + ".woff2";
  fs.copyFileSync(path.join(dir, pick.f), path.join(out, dest));
  manifest.push({ n: name, f: dest, w: pick.w });
}
fs.writeFileSync(path.join(out, "fonts.js"), "window.FONTLIST=" + JSON.stringify(manifest) + ";\n");
console.log("Czcionki w paczce: " + manifest.length + " / " + LIST.length);
