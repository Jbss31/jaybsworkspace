// Image Converter - ścieżka pliku wynikowego. Etap b: obok źródła albo w wybranym folderze, ta sama nazwa z nowym rozszerzeniem;
// gdy plik już istnieje (albo byłby to sam plik źródłowy) - dopisujemy numer: "zdjęcie (2).webp". Oryginał nigdy nie jest nadpisywany.
"use strict";
const path = require("path");

const same = (a, b) => process.platform === "win32" || /^[a-z]:[\\/]/i.test(a) ? a.toLowerCase() === b.toLowerCase() : a === b;

// exists(p) -> bool (fs.existsSync albo atrapa w testach); taken = Set ścieżek zarezerwowanych w tej sesji (pliki w trakcie zapisu)
function outputPath(input, ext, outDir, exists, taken) {
  const dir = outDir || path.dirname(input);
  const base = path.parse(input).name;
  const busy = p => same(p, input) || exists(p) || (taken && [...taken].some(t => same(t, p)));
  let p = path.join(dir, base + "." + ext);
  for (let n = 2; busy(p); n++) {
    if (n > 9999) throw new Error("Too many files with the same name.");
    p = path.join(dir, base + " (" + n + ")." + ext);
  }
  return p;
}

module.exports = { outputPath };
