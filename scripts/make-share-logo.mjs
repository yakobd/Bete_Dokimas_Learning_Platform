// Makes the small copy of the full logo used in the share images
// (src/lib/shareImage.tsx). The whole logo is scaled down, never cropped,
// stretched or recolored.
//
//   node scripts/make-share-logo.mjs
import sharp from "sharp";

const source = "public/brand/logo-full.png";
const target = "src/assets/share-logo.png";
const meta = await sharp(source).metadata();
if (meta.width !== meta.height) {
  console.error(`Source must be square, got ${meta.width}x${meta.height}.`);
  process.exit(1);
}
await sharp(source).resize(360, 360, { kernel: "lanczos3" }).png({ compressionLevel: 9 }).toFile(target);
console.log(`${target} 360x360`);
