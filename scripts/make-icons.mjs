// Generates the favicon, Apple touch icon and manifest icons from a square
// source logo. The whole logo is scaled down, never cropped or recolored.
//
//   node scripts/make-icons.mjs "brand/<file>.png"
//
// For now the source is the full logo. When the emblem-only file arrives,
// rerun with it (Phase 8 also adds maskable icons with a safe zone).
import path from "node:path";
import sharp from "sharp";

const source = process.argv[2];
if (!source) {
  console.error('Usage: node scripts/make-icons.mjs "brand/<file>.png"');
  process.exit(1);
}

const meta = await sharp(source).metadata();
if (meta.width !== meta.height) {
  console.error(`Source must be square, got ${meta.width}x${meta.height}.`);
  process.exit(1);
}

const outputs = [
  ["src/app/icon.png", 48],
  ["src/app/apple-icon.png", 180],
  ["public/icons/icon-192.png", 192],
  ["public/icons/icon-512.png", 512],
];

for (const [file, size] of outputs) {
  await sharp(source).resize(size, size, { kernel: "lanczos3" }).png({ compressionLevel: 9 }).toFile(file);
  console.log(`${path.normalize(file)} ${size}x${size}`);
}
