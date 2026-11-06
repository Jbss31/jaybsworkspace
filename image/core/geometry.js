// Image Converter - geometria: obrót wg EXIF, obrót użytkownika, odbicia, kadrowanie i zmiana rozmiaru.
// Czysta logika (bez sharp): z opisu pliku (probe) i ustawień liczy plan operacji, który pipeline.js wykonuje w sharp.
//
// Obroty i odbicia: sharp zawsze wykonuje odbicie PRZED obrotem (niezależnie od kolejności wywołań) i nie obraca animacji
// o 90°. Dlatego składamy wszystko (EXIF + obrót + odbicia) w jedno przekształcenie macierzą 2×2 i rozkładamy je na
// "odbicie poziome (flop) + obrót o r°" - dokładnie w kolejności, w jakiej robi to sharp.
"use strict";

// macierze w układzie ekranu (x w prawo, y w dół); obrót o 90° zgodnie z ruchem wskazówek zegara
const ROT = { 0: [1, 0, 0, 1], 90: [0, -1, 1, 0], 180: [-1, 0, 0, -1], 270: [0, 1, -1, 0] };
const MH = [-1, 0, 0, 1];   // odbicie lewo-prawo
const MV = [1, 0, 0, -1];   // odbicie góra-dół
const I = ROT[0];
const mul = (A, B) => [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3]];
const eq = (A, B) => A.every((v, i) => v === B[i]);
// korekta wyświetlania dla znacznika EXIF orientation 1..8 (najpierw odbicie, potem obrót)
const EXIF = { 1: [0, 0], 2: [1, 0], 3: [0, 180], 4: [1, 180], 5: [1, 270], 6: [0, 90], 7: [1, 90], 8: [0, 270] };
const ofExif = o => { const [m, r] = EXIF[o] || EXIF[1]; return m ? mul(ROT[r], MH) : ROT[r]; };
// macierz -> {flop, rotate}: M = Rot(r)·MH^flop
function decompose(M) {
  const det = M[0] * M[3] - M[1] * M[2];
  const R = det > 0 ? M : mul(M, MH);
  for (const r of [0, 90, 180, 270]) if (eq(R, ROT[r])) return { flop: det < 0, rotate: r };
  throw new Error("geometry: bad matrix");
}

// współrzędne kotwicy (kadr / wypełnienie) -> przesunięcie 0..1 w poziomie i pionie
const ANCHOR_XY = { centre: [.5, .5], top: [.5, 0], bottom: [.5, 1], left: [0, .5], right: [1, .5], "top-left": [0, 0], "top-right": [1, 0], "bottom-left": [0, 1], "bottom-right": [1, 1] };
// nazwy pozycji sharp dla resize({fit:"cover"})
const SHARP_POS = { centre: "centre", top: "top", bottom: "bottom", left: "left", right: "right", "top-left": "left top", "top-right": "right top", "bottom-left": "left bottom", "bottom-right": "right bottom", attention: "attention" };

// info: wynik probe (width/height PO obrocie EXIF, orientation, pages); S: ustawienia po sanitize
function plan(info, S, opts) {
  const E = S.edit, Z = S.size, warnings = [];
  const scale = opts && opts.scale > 0 ? opts.scale : 1;               // powiększenie rasteryzacji SVG
  const turned = info.orientation >= 5 && info.orientation <= 8;
  const rawW = (turned ? info.height : info.width) * scale, rawH = (turned ? info.width : info.height) * scale;
  // 1) obroty i odbicia (EXIF najpierw, potem obrót użytkownika, na końcu odbicia)
  let M = E.autoRotate ? ofExif(info.orientation || 1) : I;
  M = mul(ROT[E.rotate], M);
  if (E.flipH) M = mul(MH, M);
  if (E.flipV) M = mul(MV, M);
  const t = decompose(M);
  let W = Math.round(t.rotate % 180 ? rawH : rawW), H = Math.round(t.rotate % 180 ? rawW : rawH);
  // 2) kadrowanie (we współrzędnych po obrocie)
  let crop = null, trim = 0;
  if (E.crop === "ratio") {
    const q = E.ratioW / E.ratioH;
    let cw = W, ch = H;
    if (W / H > q) cw = Math.max(1, Math.round(H * q)); else ch = Math.max(1, Math.round(W / q));
    const [ax, ay] = ANCHOR_XY[E.cropAnchor] || ANCHOR_XY.centre;
    if (cw !== W || ch !== H) crop = { left: Math.round((W - cw) * ax), top: Math.round((H - ch) * ay), width: cw, height: ch };
  } else if (E.crop === "margins") {
    const l = Math.round(W * E.ml / 100), r = Math.round(W * E.mr / 100), tp = Math.round(H * E.mt / 100), b = Math.round(H * E.mb / 100);
    if (l + r >= W || tp + b >= H) warnings.push("Crop margins are too big – nothing would be left. The image is not cropped.");
    else if (l || r || tp || b) crop = { left: l, top: tp, width: W - l - r, height: H - tp - b };
  } else if (E.crop === "trim") trim = E.trim;
  if (crop) { W = crop.width; H = crop.height; }
  // 3) zmiana rozmiaru (wymiary po przycięciu "trim" nie są znane z góry - wtedy W/H = null)
  const known = !trim;
  let resize = null, outW = known ? W : null, outH = known ? H : null, target = null;
  const noEn = Z.noEnlarge;
  if (Z.mode === "percent" && Z.percent !== 100) {
    if (known) {
      const w = Math.max(1, Math.round(W * Z.percent / 100)), h = Math.max(1, Math.round(H * Z.percent / 100));
      if (!(noEn && Z.percent > 100)) { resize = { width: w, height: h, fit: "fill" }; outW = w; outH = h; }
    } else resize = { percent: Z.percent };   // po "trim": przeliczane w pipeline po poznaniu wymiarów
  } else if (Z.mode === "long") {
    resize = { width: Z.long, height: Z.long, fit: "inside", withoutEnlargement: noEn };
    target = { long: Z.long };
    if (known) { const k = Z.long / Math.max(W, H); if (!(noEn && k > 1)) { outW = Math.max(1, Math.round(W * k)); outH = Math.max(1, Math.round(H * k)); } }
  } else if (Z.mode === "px" && (Z.width || Z.height)) {
    const w = Z.width || null, h = Z.height || null;
    if (w && h) {
      const exact = !Z.lock || Z.fit !== "fit";
      target = { width: w, height: h, exact };
      // dokładny rozmiar + "nie powiększaj" + za mały obraz: zachowujemy PROPORCJE celu w mniejszym rozmiarze
      // (np. okładka 3000×3000 z obrazu 1200×800 -> kwadrat 800×800, a nie prostokąt 1200×800)
      let tw = w, th = h;
      if (exact && noEn && known) {
        const s = Z.lock && Z.fit === "pad" ? Math.min(1, Math.max(W / w, H / h)) : Math.min(1, W / w, H / h);
        if (s < 1) { tw = Math.max(1, Math.round(w * s)); th = Math.max(1, Math.round(h * s)); }
      }
      if (!Z.lock) resize = { width: tw, height: th, fit: "fill" };
      else if (Z.fit === "fill") resize = { width: tw, height: th, fit: "cover", position: SHARP_POS[Z.anchor] || "centre" };
      else if (Z.fit === "pad") resize = { width: tw, height: th, fit: "contain", position: SHARP_POS[Z.anchor === "attention" ? "centre" : Z.anchor] || "centre", pad: true };
      else resize = { width: w, height: h, fit: "inside", withoutEnlargement: noEn };
      if (exact && !known) resize.withoutEnlargement = noEn;   // po "trim" wymiarów nie znamy - zostaje ochrona sharp
    } else {
      resize = { width: w || undefined, height: h || undefined, withoutEnlargement: noEn };
      target = { width: w, height: h };
    }
    if (known) {   // przewidywane wymiary (dokładne podaje podgląd)
      const sw = w ? w / W : h / H, sh = h ? h / H : w / W;
      let k1 = sw, k2 = sh;
      if (w && h && Z.lock) { if (Z.fit === "fit") k1 = k2 = Math.min(sw, sh); else if (Z.fit === "fill") k1 = k2 = Math.max(sw, sh); else k1 = k2 = Math.min(sw, sh); }
      if (w && h && (!Z.lock || Z.fit !== "fit")) { outW = resize.width; outH = resize.height; }
      else if (!(noEn && Math.max(k1, k2) > 1)) { outW = Math.max(1, Math.round(W * k1)); outH = Math.max(1, Math.round(H * k2)); }
    }
  }
  // animacje: sharp nie obraca wielostronicowych obrazów o 90°/270° (180° = dwa odbicia)
  const animRotate90 = t.rotate === 90 || t.rotate === 270;
  // "reszta" po automatycznym obrocie wg EXIF (sharp autoOrient): to samo przekształcenie, ale liczone od obrazu już obróconego.
  // Dzięki autoOrient sharp zeruje znacznik orientacji - inaczej AVIF/HEIF i TIFF zapisują go dalej i przeglądarki obracają drugi raz.
  const o = info.orientation || 1, Ex = ofExif(o), after = o > 1 ? decompose(mul(M, [Ex[0], Ex[2], Ex[1], Ex[3]])) : null;   // M · Ex⁻¹ (Ex⁻¹ = transpozycja)
  return {
    flop: t.flop, rotate: t.rotate, after, crop, trim, resize, outW, outH, target, warnings, animRotate90,
    identity: !t.flop && !t.rotate && !crop && !trim && !resize
  };
}

// ile razy powiększyć rasteryzację SVG, żeby nie skalować w górę gotowej bitmapy (najwyżej do ~16k px)
function svgScale(info, S) {
  const p = plan(info, Object.assign({}, S, { size: Object.assign({}, S.size, { noEnlarge: false }) }));
  if (!p.outW || !p.outH) return 1;
  const base = plan(info, Object.assign({}, S, { size: Object.assign({}, S.size, { mode: "none" }) }));
  const k = Math.max(p.outW / base.outW, p.outH / base.outH);
  return k > 1 ? Math.min(k, 16384 / Math.max(info.width, info.height), 2400 / 72) : 1;
}

module.exports = { plan, svgScale, decompose, ofExif, ANCHOR_XY, SHARP_POS };
