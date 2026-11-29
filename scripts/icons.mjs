// Draws the original ASCEND mark (hexagon frame + rising chevrons) and writes the PNG icons.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'icons');

// distance from point to segment, all in a -1..1 square
const segment = (x, y, ax, ay, bx, by) => {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
};
const HEX = Array.from({ length: 6 }, (_, i) => [0.88 * Math.sin((i * Math.PI) / 3), -0.88 * Math.cos((i * Math.PI) / 3)]);
const CHEVRONS = [[-0.34, 0, 0, -0.34], [0, -0.34, 0.34, 0], [-0.34, 0.36, 0, 0.02], [0, 0.02, 0.34, 0.36]];

const GOLD = [249, 200, 14];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
// signed distance to the pointy-top hexagon of circumradius r (negative inside)
const hexDistance = (x, y, r) =>
  Math.max(...[0, 60, 120].map((deg) => Math.abs(x * Math.cos((deg * Math.PI) / 180) + y * Math.sin((deg * Math.PI) / 180)))) - r * Math.cos(Math.PI / 6);

// Black plate, gold armour hexagon, chevrons cut out in black.
function colour(x, y) {
  const bg = mix([5, 5, 7], [34, 30, 14], 1 - Math.hypot(x, y + 0.35));
  const plate = hexDistance(x, y, 0.76);
  const rim = Math.min(...HEX.map((p, i) => segment(x, y, ...p, ...HEX[(i + 1) % 6])));
  const mark = Math.min(...CHEVRONS.map((c) => segment(x, y, ...c)));
  if (plate < 0) return mark < 0.09 ? [9, 9, 11] : mix([255, 232, 120], [196, 142, 0], (y + x * 0.35 + 0.75) / 1.5);
  if (rim < 0.022) return GOLD;
  return mix(bg, GOLD, Math.max(0, 1 - plate / 0.22) ** 2 * 0.3);
}

const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const head = Buffer.alloc(4), tail = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  tail.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, tail]);
};

// scale < 1 shrinks the mark into the maskable safe zone
function png(size, scale) {
  const rows = Buffer.alloc((size * 3 + 1) * size);
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < 3; sy++)
        for (let sx = 0; sx < 3; sx++) {
          const c = colour(((px + (sx + 0.5) / 3) / size * 2 - 1) / scale, ((py + (sy + 0.5) / 3) / size * 2 - 1) / scale);
          c.forEach((v, i) => (sum[i] += v));
        }
      sum.forEach((v, i) => (rows[py * (size * 3 + 1) + 1 + px * 3 + i] = Math.round(v / 9)));
    }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

mkdirSync(out, { recursive: true });
for (const [name, size, scale] of [['icon-192', 192, 1], ['icon-512', 512, 1], ['maskable-512', 512, 0.78], ['apple-180', 180, 0.92]])
  writeFileSync(join(out, `${name}.png`), png(size, scale));
console.log('Icons written to app/icons');
