// Image Converter - ścieżka pliku wynikowego.
// Folder: obok źródła albo w wybranym folderze (opcjonalnie z zachowaniem podfolderów: rel = ścieżka względna z dodanego folderu).
// Gdy plik już istnieje: "number" - dopisujemy numer "zdjęcie (2).webp", "skip" - pomijamy, "overwrite" - zastępujemy.
// Zawsze: oryginał nigdy nie jest nadpisywany, a dwa pliki z tej samej partii nigdy nie zapiszą się pod tą samą nazwą.
"use strict";
const path = require("path");

const winLike = p => process.platform === "win32" || /^[a-z]:[\\/]/i.test(p);
const same = (a, b) => winLike(a) ? a.toLowerCase() === b.toLowerCase() : a === b;
const inSet = (set, p) => !!set && [...set].some(t => same(t, p));

// ścieżka względna podfolderu: tylko zwykłe nazwy (bez "..", bez dysku i ścieżek bezwzględnych)
function safeRel(rel) {
  if (!rel) return "";
  const parts = String(rel).split(/[\\/]+/).filter(Boolean);
  if (parts.some(x => x === ".." || x === "." || /[:*?"<>|\u0000-\u001f]/.test(x))) return "";
  return parts.join(path.sep);
}

// exists(p) -> bool; taken = Set ścieżek zarezerwowanych/zapisanych w tej partii; base - nazwa bez rozszerzenia (wzorzec nazw), domyślnie nazwa źródła
function outputPath(input, ext, dir, exists, taken, base) {
  dir = dir || path.dirname(input);
  base = base || path.parse(input).name;
  const busy = p => same(p, input) || exists(p) || inSet(taken, p);
  let p = path.join(dir, base + "." + ext);
  for (let n = 2; busy(p); n++) {
    if (n > 9999) throw new Error("Too many files with the same name.");
    p = path.join(dir, base + " (" + n + ")." + ext);
  }
  return p;
}

// pełna decyzja: {out, action:"write"|"replace"|"skip"}
function decide(input, ext, dir, mode, exists, taken, base) {
  dir = dir || path.dirname(input);
  base = base || path.parse(input).name;
  const plain = path.join(dir, base + "." + ext);
  if ((mode === "skip" || mode === "overwrite") && !same(plain, input) && !inSet(taken, plain) && exists(plain))
    return { out: plain, action: mode === "skip" ? "skip" : "replace" };
  return { out: outputPath(input, ext, dir, exists, taken, base), action: "write" };
}

module.exports = { outputPath, decide, safeRel, same };
