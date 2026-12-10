// Draws GRIT's launcher icon — the dumbbell mark — at every size Android and the
// web app need, straight into PNG. No image library: the shapes are rounded
// rectangles, so a few dozen lines of rasteriser is cheaper than a dependency.
//
//   node scripts/make-icons.mjs
//
// Writes android/app/src/main/res/mipmap-*/ and public/icons/. The same artwork
// is drawn by hand in src/components/Logo.tsx; change both together.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const TEAL = "#0F6B60";
const BAR = "#F4F8F6";
const KNURL = "#A8BEB8";
const GOLD_TOP = "#FAD27A";
const GOLD_BOT = "#D98C12";

/** The mark, in a 100 x 100 space: one loaded dumbbell, straight on. */
const ART = [
  // bar
  { r: [22, 46, 56, 8, 4], fill: BAR },
  // knurling in the middle of the bar
  ...[44, 48, 52, 56].map((x) => ({ r: [x, 47.2, 1.4, 5.6, 0.7], fill: KNURL })),
  // inner plates
  { r: [26, 34, 11, 32, 3.5], grad: [GOLD_TOP, GOLD_BOT] },
  { r: [63, 34, 11, 32, 3.5], grad: [GOLD_TOP, GOLD_BOT] },
  // outer plates
  { r: [14, 28, 11, 44, 3.5], grad: [GOLD_TOP, GOLD_BOT] },
  { r: [75, 28, 11, 44, 3.5], grad: [GOLD_TOP, GOLD_BOT] },
];

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Is (x, y) inside the rounded rectangle? */
function inRR(x, y, [rx, ry, w, h, rad]) {
  if (x < rx || y < ry || x > rx + w || y > ry + h) return false;
  const cx = Math.min(Math.max(x, rx + rad), rx + w - rad);
  const cy = Math.min(Math.max(y, ry + rad), ry + h - rad);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= rad * rad;
}

/**
 * size   - pixels square
 * bg     - background colour, or null for transparent
 * art    - fraction of the canvas the mark spans (the rest is padding)
 * round  - clip everything to a circle
 */
function draw({ size, bg = null, art = 0.84, round = false }) {
  const px = new Float64Array(size * size * 4); // straight RGBA, 0..255 with 0..1 alpha
  const SS = 4; // samples per pixel edge
  const span = size * art;
  const off = (size - span) / 2;
  const toUnit = (p) => ((p - off) / span) * 100; // pixel -> the 100 x 100 art space

  if (bg) {
    const c = hex(bg);
    for (let i = 0; i < size * size; i++) {
      px[i * 4] = c[0];
      px[i * 4 + 1] = c[1];
      px[i * 4 + 2] = c[2];
      px[i * 4 + 3] = 1;
    }
  }

  for (const shape of ART) {
    const [rx, ry, w, h] = shape.r;
    const top = hex(shape.grad ? shape.grad[0] : shape.fill);
    const bot = hex(shape.grad ? shape.grad[1] : shape.fill);
    const a0 = shape.alpha ?? 1;
    // pixel bounding box, with a pixel of slack for the antialiasing
    const x0 = Math.max(0, Math.floor(off + (rx / 100) * span) - 1);
    const x1 = Math.min(size - 1, Math.ceil(off + ((rx + w) / 100) * span) + 1);
    const y0 = Math.max(0, Math.floor(off + (ry / 100) * span) - 1);
    const y1 = Math.min(size - 1, Math.ceil(off + ((ry + h) / 100) * span) + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let hits = 0;
        let sy = 0;
        for (let j = 0; j < SS; j++) {
          for (let i = 0; i < SS; i++) {
            const ux = toUnit(x + (i + 0.5) / SS);
            const uy = toUnit(y + (j + 0.5) / SS);
            if (inRR(ux, uy, shape.r)) {
              hits++;
              sy += uy;
            }
          }
        }
        if (!hits) continue;
        const cov = (hits / (SS * SS)) * a0;
        const c = shape.grad ? mix(top, bot, Math.min(1, Math.max(0, (sy / hits - ry) / h))) : top;
        const k = (y * size + x) * 4;
        const da = px[k + 3];
        const na = cov + da * (1 - cov);
        for (let ch = 0; ch < 3; ch++) {
          px[k + ch] = na === 0 ? 0 : (c[ch] * cov + px[k + ch] * da * (1 - cov)) / na;
        }
        px[k + 3] = na;
      }
    }
  }

  if (round) {
    const c = size / 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let hits = 0;
        for (let j = 0; j < 4; j++) {
          for (let i = 0; i < 4; i++) {
            const dx = x + (i + 0.5) / 4 - c;
            const dy = y + (j + 0.5) / 4 - c;
            if (dx * dx + dy * dy <= c * c) hits++;
          }
        }
        px[(y * size + x) * 4 + 3] *= hits / 16;
      }
    }
  }

  const out = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size * 4; i += 4) {
    out[i] = Math.round(px[i]);
    out[i + 1] = Math.round(px[i + 1]);
    out[i + 2] = Math.round(px[i + 2]);
    out[i + 3] = Math.round(px[i + 3] * 255);
  }
  return out;
}

// ---- PNG container ----
const TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function write(rel, opts) {
  const file = join(ROOT, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, png(opts.size, draw(opts)));
  return `${rel} ${opts.size}px`;
}

// Android: ic_launcher and ic_launcher_round are the legacy icons, the
// foreground is the 108dp adaptive layer whose middle 72dp must hold the art.
const DENSITIES = [
  ["mdpi", 48, 108],
  ["hdpi", 72, 162],
  ["xhdpi", 96, 216],
  ["xxhdpi", 144, 324],
  ["xxxhdpi", 192, 432],
];
const done = [];
for (const [d, legacy, fg] of DENSITIES) {
  const base = `android/app/src/main/res/mipmap-${d}`;
  done.push(write(`${base}/ic_launcher.png`, { size: legacy, bg: TEAL, art: 0.84 }));
  done.push(write(`${base}/ic_launcher_round.png`, { size: legacy, bg: TEAL, art: 0.8, round: true }));
  done.push(write(`${base}/ic_launcher_foreground.png`, { size: fg, bg: null, art: 0.62 }));
}
// Android 12+ draws the start screen itself: the icon goes in a 288dp box and anything
// outside the middle 192dp circle is cut off. Its own file, drawn small, so the circle can
// never reach it — and so changing the launcher icon cannot change the start screen.
// xxxhdpi, not nodpi: nodpi would be used at 1:1 pixels and swamp a small screen.
done.push(write("android/app/src/main/res/drawable-xxxhdpi/splash_icon.png", { size: 1152, bg: null, art: 0.52 }));

done.push(write("public/icons/icon-192.png", { size: 192, bg: TEAL, art: 0.84 }));
done.push(write("public/icons/icon-512.png", { size: 512, bg: TEAL, art: 0.84 }));
done.push(write("public/icons/maskable-512.png", { size: 512, bg: TEAL, art: 0.58 }));

console.log(`Wrote ${done.length} icons:\n  ${done.join("\n  ")}`);
