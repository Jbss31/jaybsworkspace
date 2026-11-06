// Image Converter - wzorce nazw plików wynikowych, np. "{name}_{w}x{h}" -> "zdjecie_1920x1080".
// Czysta logika (bez Node): używana przez silnik (prawdziwe nazwy) i przez interfejs (przykład pod polem wzorca).
"use strict";

// {name} nazwa źródła bez rozszerzenia · {ext} rozszerzenie źródła · {format} format wyniku · {w} {h} wymiary wyniku
// {n} kolejny numer w partii ({n:3} = 001) · {date} data RRRR-MM-DD · {time} godzina GG-MM-SS · {folder} folder źródła
const TOKENS = ["name", "n", "w", "h", "format", "date", "time", "folder", "ext"];
const DEFAULT = "{name}";
const DEFAULT_ZIP = "images {date}";

const pad2 = x => String(x).padStart(2, "0");
const stamp = d => ({ date: d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()), time: pad2(d.getHours()) + "-" + pad2(d.getMinutes()) + "-" + pad2(d.getSeconds()) });

// nazwa dozwolona w Windows: bez znaków specjalnych, bez kropek/spacji na końcu, bez nazw zarezerwowanych, rozsądna długość
function clean(s, fallback) {
  s = String(s).replace(/[\u0000-\u001f<>:"/\\|?*]/g, "_").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "");
  if (!s) s = fallback || "image";
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(s)) s = "_" + s;
  return s.slice(0, 180).replace(/[. ]+$/, "") || "image";
}

// v: {name, ext, format, w, h, n, date, time, folder}; nieznane znaczniki zostają jak są
function expand(pattern, v) {
  const p = typeof pattern === "string" && pattern.trim() ? pattern : DEFAULT;
  const s = p.replace(/\{([a-z]+)(?::(\d))?\}/gi, (m, k, d) => {
    k = k.toLowerCase();
    if (k === "n") return String(v.n || 1).padStart(d ? Math.min(9, +d) : 1, "0");
    return v[k] !== undefined && v[k] !== null && v[k] !== "" ? String(v[k]) : (k === "w" || k === "h" ? "0" : m);
  });
  return clean(s, v.name);
}
const sanitizePattern = (p, def) => typeof p === "string" ? p.replace(/[\u0000-\u001f]/g, "").slice(0, 120) : def;

module.exports = { TOKENS, DEFAULT, DEFAULT_ZIP, expand, clean, stamp, sanitizePattern };
