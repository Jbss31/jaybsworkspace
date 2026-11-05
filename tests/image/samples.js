// Pliki testowe generowane w locie (nic nie trafia do repozytorium).
"use strict";
const path = require("path"), fs = require("fs");

async function makeSamples(sharp, dir) {
  const f = n => path.join(dir, n);
  // PNG 320×200 z przezroczystym tłem i kolorowym kołem
  const svgA = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><circle cx="160" cy="100" r="80" fill="#3a7bd5"/><rect x="40" y="40" width="60" height="60" fill="#f2c94c"/></svg>`;
  await sharp(Buffer.from(svgA)).png().toFile(f("alpha.png"));
  // animowany GIF 80×60, 6 klatek
  const frames = [];
  for (let k = 0; k < 6; k++) frames.push(await sharp({ create: { width: 80, height: 60, channels: 4, background: { r: 40 * k, g: 120, b: 255 - 40 * k, alpha: 1 } } }).png().toBuffer());
  await sharp(frames, { join: { animated: true } }).gif({ delay: 120, loop: 0 }).toFile(f("anim.gif"));
  // SVG
  fs.writeFileSync(f("logo.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120"><rect width="200" height="120" rx="16" fill="#222"/><text x="20" y="75" font-size="40" fill="#9dff5e" font-family="sans-serif">JAYBS</text></svg>`);
  // JPG 200×100 z EXIF orientation=6 (obrót o 90°) - wyświetlany 100×200
  await sharp({ create: { width: 200, height: 100, channels: 3, background: { r: 200, g: 60, b: 60 } } }).composite([{ input: { create: { width: 40, height: 100, channels: 3, background: { r: 20, g: 20, b: 20 } } }, left: 0, top: 0 }]).jpeg().withMetadata({ orientation: 6 }).toFile(f("exif6.jpg"));
  // "zdjęcie" 1200×800 z szumem (do porównań jakości)
  const W = 1200, H = 800, raw = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; raw[i * 3] = (x * 255 / W + ((i * 7919) % 31)) & 255; raw[i * 3 + 1] = (y * 255 / H) | 0; raw[i * 3 + 2] = ((x ^ y) & 255); }
  await sharp(raw, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 95 }).toFile(f("photo.jpg"));
  fs.writeFileSync(f("broken.png"), Buffer.from("\x89PNG\r\n\x1a\nto nie jest obraz"));
  fs.writeFileSync(f("old.bmp"), Buffer.from("BM0000"));
  fs.writeFileSync(f("notes.txt"), "x");
  return { png: f("alpha.png"), gif: f("anim.gif"), svg: f("logo.svg"), exif: f("exif6.jpg"), photo: f("photo.jpg"), broken: f("broken.png"), bmp: f("old.bmp"), txt: f("notes.txt") };
}
module.exports = { makeSamples };
