// Pobiera modele AI dla MIDI Extractora do midi/models/ (te pliki NIE trafiają do Gita - patrz midi/models/.gitignore).
// Uruchamia się w GitHub Actions przed budowaniem .exe. Lokalnie: npm run models
// Każdy plik jest sprawdzany sumą SHA-256 (gdy jest wpisana poniżej). Pliku już pobranego i poprawnego nie pobiera ponownie.
// Duży model do rozdzielania ścieżek (Demucs) NIE jest tu pobierany - program pobierze go sam przy pierwszym użyciu.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MODELS = [
  {
    name: "Basic Pitch (Spotify, Apache-2.0)",
    url: "https://github.com/spotify/basic-pitch/raw/main/basic_pitch/saved_models/icassp_2022/nmp.onnx",
    file: path.join(__dirname, "..", "midi", "models", "basic-pitch", "nmp.onnx"),
    sha256: "2c3c1d144bfa61ad236e92e169c13535c880469a12a047d4e73451f2c059a0ec",   // sprawdzone 2026-11-05 (230 444 B)
    maxBytes: 20 * 1024 * 1024
  }
];

const sha = buf => crypto.createHash("sha256").update(buf).digest("hex");

async function getOne(m) {
  if (fs.existsSync(m.file)) {
    const h = sha(fs.readFileSync(m.file));
    if (!m.sha256 || h === m.sha256) { console.log("OK (już jest):", m.name, "sha256", h); return true; }
    console.log("Plik ma inną sumę kontrolną - pobieram ponownie:", m.name);
  }
  console.log("Pobieranie:", m.name);
  const r = await fetch(m.url, { redirect: "follow" });
  if (!r.ok) throw new Error("HTTP " + r.status + " dla " + m.url);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 1000 || buf.length > m.maxBytes) throw new Error("Nieoczekiwany rozmiar pliku: " + buf.length + " B");
  if (/^\s*</.test(buf.subarray(0, 64).toString("latin1"))) throw new Error("Zamiast modelu przyszła strona HTML - adres jest nieaktualny");
  const h = sha(buf);
  if (m.sha256 && h !== m.sha256) throw new Error("Zła suma kontrolna (" + h + "), oczekiwano " + m.sha256);
  fs.mkdirSync(path.dirname(m.file), { recursive: true });
  fs.writeFileSync(m.file, buf);
  console.log("Zapisano:", path.relative(process.cwd(), m.file), buf.length, "B, sha256", h);
  return true;
}

(async () => {
  let bad = 0;
  for (const m of MODELS) { try { await getOne(m); } catch (e) { bad++; console.error("BŁĄD:", m.name, "-", e.message); } }
  process.exit(bad ? 1 : 0);
})();
