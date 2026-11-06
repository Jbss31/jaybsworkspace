// Image Converter - przebieg konwersji jednego obrazu: odczyt -> obrót/odbicia (EXIF + użytkownik, core/geometry.js) -> kadr ->
// zmiana rozmiaru -> tło dla przezroczystości -> zapis w formacie -> DPI (core/dpi.js).
// Biblioteka sharp jest przekazywana z zewnątrz (proces roboczy albo test), dzięki czemu ten plik nie zależy od Electrona.
"use strict";
const fs = require("fs");
const F = require("./formats");
const G = require("./geometry");
const DPI = require("./dpi");
const BMP = require("./codecs/bmp");
const ICO = require("./codecs/ico");
const PSD = require("./codecs/psd");
const X = require("./exif");
const MK = require("./mark");

const LIMIT_PIXELS = 268402689;   // ok. 16384 × 16384 - ochrona przed "bombami" (domyślna granica sharp)

// ---------- własne kodeki (BMP, ICO, PSD): rozpoznanie po zawartości pliku, odczyt z pamięcią podręczną ----------
function sniff(file) {
  let fd, b = Buffer.alloc(8);
  try { fd = fs.openSync(file, "r"); fs.readSync(fd, b, 0, 8, 0); } catch { return null; } finally { if (fd !== undefined) try { fs.closeSync(fd); } catch {} }
  if (b[0] === 0x42 && b[1] === 0x4D) return "bmp";
  if (b.toString("latin1", 0, 4) === "8BPS") return "psd";
  if (b[0] === 0 && b[1] === 0 && (b[2] === 1 || b[2] === 2) && b[3] === 0 && b.readUInt16LE(4) > 0) return "ico";
  return null;
}
const decoded = new Map();   // ścieżka|czas|rozmiar -> zdekodowany obraz (najwyżej 3, pamięć)
function decodeCodec(file, codec) {
  let st; try { st = fs.statSync(file); } catch (e) { throw new Error("Cannot read the file."); }
  if (st.size > 1024 * 1048576) throw new Error("The file is too big (over 1 GB).");
  const key = file + "|" + st.mtimeMs + "|" + st.size;
  if (decoded.has(key)) { const v = decoded.get(key); decoded.delete(key); decoded.set(key, v); return v; }
  const buf = fs.readFileSync(file);
  const v = codec === "bmp" ? BMP.decode(buf) : codec === "ico" ? ICO.decode(buf) : PSD.decode(buf);
  decoded.set(key, v); while (decoded.size > 3) decoded.delete(decoded.keys().next().value);
  return v;
}
// otwarcie pliku w sharp: zwykłe formaty z pliku, własne kodeki z pikseli w pamięci
function openInput(sharp, file, info, inOpts) {
  if (info && info.codec) {
    const d = decodeCodec(file, info.codec);
    if (d.png) return sharp(d.png, { limitInputPixels: LIMIT_PIXELS, failOn: "error" });
    return sharp(d.data, { raw: { width: d.width, height: d.height, channels: d.channels }, limitInputPixels: LIMIT_PIXELS });
  }
  return sharp(file, inOpts);
}
function probeCodec(file, codec) {
  const size = safeSize(file);
  try {
    const head = fs.readFileSync(file).subarray(0, codec === "ico" ? 6 + 16 * 256 + 64 : 64 * 1024);
    let m;
    if (codec === "bmp") m = BMP.probe(head);
    else if (codec === "ico") { const full = fs.readFileSync(file); m = ICO.probe(full); }
    else {
      m = PSD.probe(head);
      if (m.depth !== 8 && m.depth !== 16) return { ok: false, error: "PSD with {0}-bit colour is not supported (only 8 and 16 bit).".replace("{0}", m.depth), size };
      if (!["rgb", "grayscale", "cmyk", "indexed"].includes(m.mode)) return { ok: false, error: "PSD colour mode “{0}” is not supported (RGB, grayscale, CMYK and indexed are).".replace("{0}", m.mode), size };
    }
    const label = codec === "ico" ? "ICO" + (m.sizes && m.sizes.length > 1 ? " (" + m.sizes[0] + "–" + m.sizes[m.sizes.length - 1] + ")" : "") : codec === "psd" ? (m.psb ? "PSB" : "PSD") + (m.mode === "cmyk" ? " CMYK" : "") : "BMP";
    return { ok: true, format: codec, codec, label, width: m.width, height: m.height, pages: 1, hasAlpha: !!m.hasAlpha || codec === "psd", space: "", icc: false, exif: false, orientation: 1, density: null, size, cmyk: m.mode === "cmyk" };
  } catch (e) { return { ok: false, error: "Not a supported image (" + firstLine(e) + ").", size }; }
}

// opis pliku źródłowego (wymiary po obrocie wg EXIF, klatki animacji, przezroczystość)
async function probe(sharp, file) {
  const msg = F.unsupportedByExt(file);
  if (msg) return { ok: false, error: msg, size: safeSize(file) };
  const codec = sniff(file);
  if (codec) return probeCodec(file, codec);
  let m;
  try { m = await sharp(file, { limitInputPixels: LIMIT_PIXELS }).metadata(); }
  catch (e) { return { ok: false, error: "Not a supported image (" + firstLine(e) + ").", size: safeSize(file) }; }
  if (m.format === "heif" && m.compression !== "av1") return { ok: false, error: F.HEIC_MSG, size: safeSize(file) };
  const turned = m.orientation >= 5 && m.orientation <= 8;
  const pages = m.pages || 1;
  const h = pages > 1 && m.pageHeight ? m.pageHeight : m.height;
  return {
    ok: true, format: m.format, label: F.IN_LABEL[m.format] || String(m.format).toUpperCase(),
    width: turned ? h : m.width, height: turned ? m.width : h, pages,
    hasAlpha: !!m.hasAlpha, space: m.space || "", icc: !!m.icc, iccName: m.icc ? X.iccName(m.icc) : "", exif: !!m.exif, gps: X.hasGps(m.exif), xmp: !!m.xmp, iptc: !!m.iptc, orientation: m.orientation || 1,
    density: m.density || null, size: safeSize(file)
  };
}
function safeSize(f) { try { return fs.statSync(f).size; } catch { return 0; } }
function firstLine(e) { return String(e && e.message || e).split("\n")[0].replace(/^Input file /, "").slice(0, 160); }

const hexRgb = h => ({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16), alpha: 1 });

// ustawienia "szybkie" do podglądu: niższy wysiłek kodowania (prawie nie zmienia wyglądu, a bardzo skraca czas)
function fastSettings(S) {
  const f = JSON.parse(JSON.stringify(S));
  f.avif.effort = Math.min(f.avif.effort, 2); f.webp.effort = Math.min(f.webp.effort, 2); f.png.level = Math.min(f.png.level, 1);
  return f;
}
// czy format zapisuje obraz bez strat (wtedy podgląd "po" = "przed", nie trzeba nic kodować)
function isLossless(S) {
  return S.format === "png" && !S.png.palette || S.format === "ico" || S.format === "webp" && S.webp.lossless || S.format === "avif" && S.avif.lossless || S.format === "tiff" && S.tiff.compression !== "jpeg";
}

// zbudowanie potoku sharp (asynchronicznie: przy "przytnij brzegi" potrzebny jest pierwszy przebieg); zwraca też ostrzeżenia.
// Opcje: o.lossless - obraz "przed" do podglądu (ta sama geometria, PNG, przezroczystość zachowana);
// o.maxEdge - ogranicz dłuższy bok wyniku (podgląd w rozmiarze ekranu); o.fast - niższy wysiłek kodowania;
// o.geometry - sama geometria bez tła i formatu (do próbek rozmiaru i fragmentów 100%), zawsze pierwsza klatka.
async function build(sharp, file, info, Sraw, o) {
  o = o || {};
  let S = F.sanitize(o.lossless ? Object.assign({}, Sraw, { format: "png", png: { level: 1, palette: false }, keepAnimation: false }) : Sraw);
  if (o.geometry) S.keepAnimation = false;
  const out = F.OUT[S.format], warnings = [];
  const scale = info.format === "svg" ? G.svgScale(info, S) : 1;
  const g = G.plan(info, S, { scale });
  warnings.push(...g.warnings);
  const animIn = info.pages > 1;
  let keepAnim = animIn && S.keepAnimation && out.anim;
  if (keepAnim && g.animRotate90) { keepAnim = false; warnings.push("Animated images cannot be turned by 90°: only the first frame is saved."); }
  else if (keepAnim && g.trim) { keepAnim = false; warnings.push("Trimming borders works on still images: only the first frame is saved."); }
  else if (animIn && !keepAnim && !o.lossless && !o.geometry) warnings.push(out.anim ? "Animation off: only the first frame is saved." : out.label + " cannot store animation: only the first frame is saved.");
  const inOpts = { animated: keepAnim, limitInputPixels: LIMIT_PIXELS, failOn: "error" };
  if (scale > 1) inOpts.density = 72 * scale;
  let img;
  try { img = openInput(sharp, file, info, inOpts); } catch (e) { throw new Error(firstLine(e)); }
  // obrót i odbicia (sharp: odbicie przed obrotem; animację o 180° obracamy dwoma odbiciami)
  if (keepAnim && g.rotate === 180) { if (!g.flop) img = img.flop(); img = img.flip(); }
  else if (g.after && !keepAnim && !info.codec) { img = img.autoOrient(); if (g.after.flop) img = img.flop(); if (g.after.rotate) img = img.rotate(g.after.rotate); }
  else { if (g.flop) img = img.flop(); if (g.rotate) img = img.rotate(g.rotate); }
  if (g.crop) img = img.extract(g.crop);
  let geo = g;
  if (g.trim) {   // pierwszy przebieg: obrót + kadr + przycięcie brzegów -> surowe piksele; rozmiar planujemy od nowa dla przyciętego obrazu
    const r = await img.trim({ threshold: g.trim }).raw().toBuffer({ resolveWithObject: true });
    img = sharp(r.data, { raw: { width: r.info.width, height: r.info.height, channels: r.info.channels } });
    const S0 = Object.assign({}, S, { edit: Object.assign({}, S.edit, { autoRotate: false, rotate: 0, flipH: false, flipV: false, crop: "none" }) });
    geo = G.plan({ width: r.info.width, height: r.info.height, orientation: 1, pages: 1 }, S0);
  }
  let resize = geo.resize;
  const fullW = geo.outW, fullH = geo.outH;   // wymiary pełnego wyniku (pierwsza klatka)
  let k = 1;
  if (o.maxEdge && fullW && fullH && Math.max(fullW, fullH) > o.maxEdge) {
    k = o.maxEdge / Math.max(fullW, fullH);
    const w = Math.max(1, Math.round(fullW * k)), h = Math.max(1, Math.round(fullH * k));
    resize = resize && (resize.fit === "cover" || resize.fit === "contain") ? Object.assign({}, resize, { width: w, height: h, withoutEnlargement: false }) : { width: w, height: h, fit: "fill" };
  }
  if (resize) {
    const ro = Object.assign({}, resize); delete ro.pad;
    if (ro.position === "attention") ro.position = sharp.strategy.attention;
    if (resize.pad) ro.background = out.alpha || o.geometry ? { r: 0, g: 0, b: 0, alpha: 0 } : hexRgb(S.background);
    img = img.resize(ro);
  }
  const res = { S, out, warnings, animated: keepAnim, plan: geo, full: { w: fullW, h: fullH }, k, info };
  // znak wodny na obrazie w docelowym rozmiarze (podgląd: w zmniejszonym - te same proporcje); o.noMark - obraz "przed"
  if (!o.geometry && !o.noMark && MK.active(S.mark) && fullW && fullH) {
    const W = Math.max(1, Math.round(fullW * k)), H = Math.max(1, Math.round(fullH * k)), pages = keepAnim ? info.pages : 1;
    const L = await MK.layers(sharp, S.mark, W, H * pages, pages, H);
    warnings.push(...L.warnings);
    if (L.layers.length) img = img.composite(L.layers);   // sharp nakłada warstwy po obrocie, kadrze i zmianie rozmiaru
  }
  if (info.cmyk && !o.lossless && !o.geometry) warnings.push("CMYK colours from PSD are converted approximately (without a colour profile).");
  if (o.geometry) { res.img = img; return res; }
  if (!out.alpha && (info.hasAlpha || (resize && resize.pad))) {
    img = img.flatten({ background: S.background });
    if (info.hasAlpha && !o.lossless) warnings.push("Transparency replaced with the background colour " + S.background + ".");
  }
  if (S.edit.dpi && !DPI.DPI_FORMATS.includes(S.format) && !o.lossless) warnings.push(out.label + " does not store DPI – the DPI setting is ignored.");
  const [fmt, opts] = F.sharpOutput(o.fast ? fastSettings(S) : S);
  res.post = S.format === "bmp" || S.format === "ico" ? S.format : null;   // dokończenie w post(): własny zapis BMP / ICO
  if (!o.lossless) img = metadata(img, S, info, o.lossless ? [] : warnings);
  res.img = fmt === "raw" ? img.raw() : img.toFormat(fmt, opts);
  return res;
}

// METADANE i kolory. Domyślnie sharp usuwa wszystkie metadane i przelicza kolory do sRGB (bez dołączania profilu).
// Zachowanie: EXIF (+ XMP, gdy GPS zostaje - XMP też potrafi zawierać lokalizację); IPTC nie jest przenoszony.
// Znacznik orientacji i GPS poprawia potem post() w gotowym pliku (exif.js).
function metadata(img, S, info, warnings) {
  const M = S.meta, lab = F.OUT[S.format].label;
  if (M.keep) {
    if (X.EXIF_FORMATS.includes(S.format)) { img = img.keepExif(); if (!M.removeGps && img.keepXmp) img = img.keepXmp(); }
    else warnings.push(lab + " does not store metadata (EXIF) – it is removed.");
  }
  if (M.icc !== "srgb") {
    if (!X.ICC_FORMATS.includes(S.format)) warnings.push(lab + " does not store a colour profile – colours are converted to sRGB.");
    else if (M.icc === "keep" && info.icc && !/cmyk/i.test(info.space || "") && !info.cmyk) img = img.keepIccProfile();
    else img = img.withIccProfile("srgb");   // "dołącz sRGB" albo "zostaw", gdy źródło nie ma profilu / jest CMYK
    if (M.icc === "keep" && info.icc && (/cmyk/i.test(info.space || "") || info.cmyk)) warnings.push("A CMYK colour profile cannot be kept in this format – colours are converted to sRGB (with the sRGB profile).");
  }
  return img;
}

// ostrzeżenie, gdy "nie powiększaj" zatrzymało zmianę rozmiaru (w, h = wymiary pełnego wyniku)
function sizeWarnings(b, w, h) {
  const S = b.S, t = b.plan.target, out = [];
  if (t && S.size.noEnlarge && w && h) {
    if (t.exact && (w < t.width || h < t.height) || t.long && Math.max(w, h) < t.long || !t.exact && !t.long && (t.width && w < t.width || t.height && h < t.height))
      out.push("The image is smaller than the target size and was not enlarged (“Don't enlarge” is on).");
  }
  return out;
}

// po zakodowaniu: DPI w pliku i ostrzeżenie, gdy "nie powiększaj" zatrzymało zmianę rozmiaru
function finish(b, data, w, h) {
  data = DPI.setDpi(data, b.S.format, b.S.edit.dpi);
  // obraz jest już obrócony: znacznik orientacji = 1 (zachowany EXIF; TIFF zapisuje orientację zawsze), GPS wyczyszczony na życzenie
  const M = b.S.meta || {};
  if (M.keep && X.EXIF_FORMATS.includes(b.S.format) || b.S.format === "tiff") X.patch(data, b.S.format, { orientation: true, removeGps: !!(M.keep && M.removeGps), dpi: b.S.format === "tiff" ? 0 : b.S.edit.dpi });
  return { data, warnings: b.warnings.concat(sizeWarnings(b, w, h)) };
}
// pełne dokończenie po zakodowaniu (r = wynik toBuffer({resolveWithObject})): BMP i ICO - własny zapis, potem DPI i ostrzeżenia
async function post(sharp, b, r) {
  let data = r.data, w = r.info.width, h = r.info.pageHeight || r.info.height;
  if (b.post === "bmp") data = BMP.encode(r.data, r.info.width, r.info.height, r.info.channels);
  else if (b.post === "ico") {
    const imgs = [];
    for (const n of b.S.ico.sizes) imgs.push({ size: n, png: await sharp(r.data).resize(n, n, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toBuffer() });
    data = ICO.encode(imgs);
  }
  const fin = finish(b, data, w, h);
  return { data: fin.data, warnings: fin.warnings, width: w, height: h };
}

module.exports = { probe, build, finish, post, openInput, sizeWarnings, fastSettings, isLossless, hexRgb, LIMIT_PIXELS };
