// Cuts the emblem (dome, crowns and couple) out of the confirmed full logo,
// without the name and tagline. The emblem itself is not redrawn, recolored
// or stretched: it is cut along the empty gap above the text, then centred on
// a square of the logo's own background colour.
//
//   node scripts/make-emblem.mjs
//
// Writes brand/emblem.png (1024 x 1024). Rerun make-icons.mjs with it after.
import sharp from "sharp";

const SOURCE = "brand/betedokimas enhanced logo recent 3.png";
const OUTPUT = "brand/emblem.png";
const SIZE = 1024;
// Share of the square's height the emblem fills. Below 0.8 keeps it inside
// the safe zone of maskable icons (Phase 8).
const FILL = 0.76;
// How far a pixel must differ from the background to count as part of the logo.
const INK_THRESHOLD = 90;

const { data, info } = await sharp(SOURCE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H, channels: C } = info;
const at = (x, y) => (y * W + x) * C;
const bg = [data[at(5, 5)], data[at(5, 5) + 1], data[at(5, 5) + 2]];
const isInk = (x, y) => {
  const i = at(x, y);
  return Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) > INK_THRESHOLD;
};

// Find the first band of rows with ink (the emblem) and its horizontal extent.
let top = -1, bottom = -1, left = W, right = -1;
for (let y = 0; y < H; y++) {
  let rowHasInk = false;
  for (let x = 0; x < W; x++) {
    if (isInk(x, y)) {
      rowHasInk = true;
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  }
  if (rowHasInk && top < 0) top = y;
  if (!rowHasInk && top >= 0) { bottom = y - 1; break; }
}
if (top < 0 || bottom < 0) throw new Error("Could not find the emblem band.");

// A few pixels of margin keep anti-aliased edges, but never reach the text.
const pad = 4;
const region = {
  left: Math.max(0, left - pad),
  top: Math.max(0, top - pad),
  width: Math.min(W, right + pad + 1) - Math.max(0, left - pad),
  height: Math.min(H, bottom + pad + 1) - Math.max(0, top - pad),
};

const emblemHeight = Math.round(SIZE * FILL);
const emblem = await sharp(SOURCE)
  .removeAlpha()
  .extract(region)
  .resize({ height: emblemHeight, kernel: "lanczos3" }) // keeps the aspect ratio
  .png()
  .toBuffer({ resolveWithObject: true });

const background = { r: bg[0], g: bg[1], b: bg[2] };
await sharp({ create: { width: SIZE, height: SIZE, channels: 3, background } })
  .composite([{
    input: emblem.data,
    left: Math.round((SIZE - emblem.info.width) / 2),
    top: Math.round((SIZE - emblem.info.height) / 2),
  }])
  .png({ compressionLevel: 9 })
  .toFile(OUTPUT);

console.log(`emblem rows ${top}-${bottom}, columns ${left}-${right}; background rgb(${bg.join(",")})`);
console.log(`${OUTPUT} ${SIZE}x${SIZE}, emblem ${emblem.info.width}x${emblem.info.height}`);
