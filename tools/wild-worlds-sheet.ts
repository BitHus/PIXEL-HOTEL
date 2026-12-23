// THE WILD WORLDS SHEET (gen 4, shared/src/realm/gen4): one world of each kind from above, plus the first camera view at its arrival.
// npx tsx tools/wild-worlds-sheet.ts [first seed] [out.png]   (default docs/art-sheets/wild-worlds-gen4.png)
// A map from the rules' own cells in the game's block colours, not a screenshot: trees are dots and cones, there is no light or texture.
import sharp from 'sharp';
import { kindColors } from '../client/src/three/realm/realmLooks.ts';
import { cell2 } from '../shared/src/realm/gen2/world.ts';
import { WORLD_KINDS } from '../shared/src/realm/gen4/config.ts';
import { type World4, world4, worldKindOf } from '../shared/src/realm/gen4/world.ts';
import { R_AIR, R_WATER, REALM_BASE_PALETTE_4 } from '../shared/src/realm/grid.ts';

const from = Number(process.argv[2] ?? 1);
const out = process.argv[3] ?? 'docs/art-sheets/wild-worlds-gen4.png';
type Rgb = [number, number, number];
const WATER: Rgb = [64, 158, 205];
/** The game's block colours are linear light 0..1. */
const lin = (v: number): number => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const toScreen = (c: readonly number[]): Rgb => [lin(c[0]!), lin(c[1]!), lin(c[2]!)];
const col = (k: number, face: 'top' | 'side'): Rgb => (k === R_WATER ? WATER : toScreen(kindColors(REALM_BASE_PALETTE_4[k]!)[face]));
const css = (c: Rgb, f = 1): string => `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(255, v * f)))).join(',')})`;
const topOf = (w: World4, x: number, z: number): number => {
  let y = 24;
  while (y > 0 && cell2(w, x, y, z) === R_AIR) y--;
  return y;
};

const S = 5;
function plan(w: World4, ox: number, oy: number): string {
  let s = '';
  for (let z = 0; z < w.d; z++)
    for (let x = 0; x < w.w; x++) {
      const y = topOf(w, x, z);
      const k = cell2(w, x, y, z);
      const left = x > 0 && z > 0 ? Math.max(topOf(w, x - 1, z), topOf(w, x, z - 1)) : y;
      const deep = k === R_WATER && w.water[z * w.w + x]! > 1 ? 0.84 : 1;
      s += `<rect x="${ox + x * S}" y="${oy + z * S}" width="${S + 0.3}" height="${S + 0.3}" fill="${css(col(k, 'top'), k === R_WATER ? deep : (0.8 + (y - 8) * 0.03) * (left > y ? 0.78 : 1))}"/>`;
    }
  for (const t of w.trees) s += `<circle cx="${ox + (t.x + 0.5) * S}" cy="${oy + (t.z + 0.5) * S}" r="${S * 0.95}" fill="#265c42" stroke="#193c3e"/>`;
  const ring = (x: number, z: number, c: string, r: number): string => `<circle cx="${ox + (x + 0.5) * S}" cy="${oy + (z + 0.5) * S}" r="${r}" fill="none" stroke="#181425" stroke-width="5"/><circle cx="${ox + (x + 0.5) * S}" cy="${oy + (z + 0.5) * S}" r="${r}" fill="none" stroke="${c}" stroke-width="2.5"/>`;
  return s + ring(w.door.x, w.door.z, '#ffffff', 9) + ring(w.landmark.x, w.landmark.z, '#feae34', 30) + ring(w.find.x, w.find.z, '#ff0044', 9);
}

/** The first camera view (yaw 45, pitch 30, orthographic), centred on the arrival; painted back to front. */
function view(w: World4, ox: number, oy: number, W: number, H: number, px: number, id: string): string {
  const cy0 = w.top[w.door.z * w.w + w.door.x]! + 1.8;
  const P = (x: number, y: number, z: number): string => {
    const dx = x - w.door.x - 0.5;
    const dz = z - w.door.z - 0.5;
    return `${(ox + W / 2 + (dx - dz) * Math.SQRT1_2 * px).toFixed(1)},${(oy + H * EYE + ((dx + dz) * Math.SQRT1_2 * 0.5 - (y - cy0) * 0.866) * px).toFixed(1)}`;
  };
  const at = (x: number, y: number, z: number): number => cell2(w, x, y, z);
  const trees = new Set(w.trees.map((t) => t.z * w.w + t.x));
  let s = '';
  const R = 34;
  for (let sum = w.door.x + w.door.z - 2 * R; sum <= w.door.x + w.door.z + R; sum++)
    for (let x = Math.max(0, w.door.x - R); x <= Math.min(w.w - 1, w.door.x + R); x++) {
      const z = sum - x;
      if (z < 0 || z >= w.d || Math.abs(x - w.door.x - (z - w.door.z)) > R) continue;
      for (let y = 5; y < 25; y++) {
        const k = at(x, y, z);
        if (k === R_AIR) continue;
        const f = 0.9 + (y - 8) * 0.012;
        const open = (n: number): boolean => n === R_AIR || (n === R_WATER && k !== R_WATER);
        if (open(at(x, y, z + 1))) s += `<polygon points="${P(x, y, z + 1)} ${P(x + 1, y, z + 1)} ${P(x + 1, y + 1, z + 1)} ${P(x, y + 1, z + 1)}" fill="${css(col(k, 'side'), f * 0.95)}"/>`;
        if (open(at(x + 1, y, z))) s += `<polygon points="${P(x + 1, y, z)} ${P(x + 1, y, z + 1)} ${P(x + 1, y + 1, z + 1)} ${P(x + 1, y + 1, z)}" fill="${css(col(k, 'side'), f * 0.8)}"/>`;
        if (open(at(x, y + 1, z))) s += `<polygon points="${P(x, y + 1, z)} ${P(x + 1, y + 1, z)} ${P(x + 1, y + 1, z + 1)} ${P(x, y + 1, z + 1)}" fill="${css(col(k, 'top'), f)}" stroke="rgba(0,0,0,0.10)" stroke-width="0.5"/>`;
      }
      const t = w.top[z * w.w + x]! + 1;
      if (trees.has(z * w.w + x)) s += `<polygon points="${P(x + 0.1, t + 0.6, z + 0.9)} ${P(x + 0.9, t + 0.6, z + 0.1)} ${P(x + 0.5, t + 3.4, z + 0.5)}" fill="#265c42"/>`;
      if (x === w.door.x && z === w.door.z) s += `<polygon points="${P(x + 0.25, t, z + 0.75)} ${P(x + 0.75, t, z + 0.25)} ${P(x + 0.75, t + 1.3, z + 0.25)} ${P(x + 0.25, t + 1.3, z + 0.75)}" fill="#e43b44" stroke="#fff"/>`;
    }
  return `<clipPath id="${id}"><rect x="${ox}" y="${oy}" width="${W}" height="${H}"/></clipPath><rect x="${ox}" y="${oy}" width="${W}" height="${H}" fill="#8fc9ee"/><g clip-path="url(#${id})">${s}</g>`;
}

const pad = 16;
const PW = 96 * S;
const VH = 560;
/** Where the arrival stands in the view, from the top: low, so the whole landmark shows. */
const EYE = 0.68;
const px = 24;
const text = (x: number, y: number, t: string, size = 15): string => `<text x="${x}" y="${y}" font-family="sans-serif" font-size="${size}" fill="#fff">${t}</text>`;
let body = '';
WORLD_KINDS.forEach((k, n) => {
  let seed = from;
  while (worldKindOf(seed) !== k) seed++;
  const w = world4(seed);
  const x = pad + n * (PW + pad);
  body += text(x, 28, `${k} (seed ${seed})`, 20) + plan(w, x, 40) + view(w, x, 56 + PW, PW, VH, px, `v${n}`);
  // The part a phone of 360 x 780 shows at zoom 1 (14 blocks high).
  const ph = 14 * px;
  body += `<rect x="${x + PW / 2 - (ph * 360) / 780 / 2}" y="${56 + PW + VH * EYE - ph / 2}" width="${(ph * 360) / 780}" height="${ph}" fill="none" stroke="#fff" stroke-dasharray="6 5"/>`;
});
const w = pad + 5 * (PW + pad);
const h = 56 + PW + VH + 34;
body += text(pad, h - 11, 'White ring = arrival, gold = landmark, red = hidden find. Below: the first camera view from the arrival (red figure); dashed = a 360 x 780 phone at zoom 1.');
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#262b44"/>${body}</svg>`), { unlimited: true }).png({ palette: true, colours: 256 }).toFile(out);
console.log(out);
