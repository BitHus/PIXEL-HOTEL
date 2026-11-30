// EXPERIMENT (owner decision 30 Nov: ONE icon family): grow the outline of the painterly item PNGs (sprites/icons, 219) and skill icons (ui/skills, 99)
// to a 2 px #181425 outline, WITHOUT touching the live files. node art-src/ui-icons/itempass.mjs  (repo root)
// Rule: the existing 1 px outer edge is recoloured #181425 when it is already dark (else kept), then one (dark edge) or two (light edge) rings of #181425
// are added around the silhouette. Nothing else changes (colours inside stay). A figure that already touches the canvas border is clipped (counted).
// Writes art-src/ui-icons/itempass/<icons|skills>/<name>.png and the 24-item before/after sheet docs/art-sheets/ui-icons-itempass.png.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { PNG } from 'pngjs';

const OUT = [0x18, 0x14, 0x25];
const SETS = [['icons', 'client/src/assets/sprites/icons'], ['skills', 'client/src/assets/ui/skills']];
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]];

function pass(png) {
  const { width: w, height: h } = png;
  const out = new PNG({ width: w, height: h });
  png.data.copy(out.data);
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && out.data[(y * w + x) * 4 + 3] > 0;
  const setOut = (x, y) => { const o = (y * w + x) * 4; out.data[o] = OUT[0]; out.data[o + 1] = OUT[1]; out.data[o + 2] = OUT[2]; out.data[o + 3] = 255; };
  // outer edge pixels (4-neighbour to nothing)
  const edge = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y) && N4.some(([dx, dy]) => !solid(x + dx, y + dy))) edge.push([x, y]);
  let dark = 0;
  for (const [x, y] of edge) { const o = (y * w + x) * 4; if ((out.data[o] + out.data[o + 1] + out.data[o + 2]) / 3 < 95) dark++; }
  const darkEdge = edge.length > 0 && dark / edge.length > 0.6;
  if (darkEdge) for (const [x, y] of edge) setOut(x, y);
  const ring = (nb) => {
    const add = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!solid(x, y) && nb.some(([dx, dy]) => solid(x + dx, y + dy))) add.push([x, y]);
    for (const [x, y] of add) setOut(x, y);
  };
  ring(N8);
  if (!darkEdge) ring(N4);
  let touch = false;
  for (let i = 0; i < w; i++) for (const [x, y] of [[i, 0], [i, h - 1], [0, i], [w - 1, i]]) if (png.data[(y * w + x) * 4 + 3] > 0) touch = true;
  return { out, touch, darkEdge };
}

let total = 0, touching = 0, light = 0;
const done = [];
for (const [set, dir] of SETS) {
  const od = path.join('art-src/ui-icons/itempass', set);
  fs.mkdirSync(od, { recursive: true });
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.png')).sort()) {
    const png = PNG.sync.read(fs.readFileSync(path.join(dir, f)));
    const r = pass(png);
    fs.writeFileSync(path.join(od, f), PNG.sync.write(r.out));
    total++; if (r.touch) touching++; if (!r.darkEdge) light++;
    done.push({ set, name: f.slice(0, -4), src: path.join(dir, f), dst: path.join(od, f), touch: r.touch });
  }
}
console.log('itempass', total, 'files; clipped at canvas border:', touching, '; light edge (2 rings):', light);

// 24 samples: spread over the icons set (tools, food, drinks, ore, clothes, furniture ...) + 4 skills
const icons = done.filter((d) => d.set === 'icons'), skills = done.filter((d) => d.set === 'skills');
const pick = (a, n) => Array.from({ length: n }, (_, i) => a[Math.floor((i * a.length) / n)]);
const sample = [...pick(icons, 20), ...pick(skills, 4)];
const COLS = 6, CW = 140, CH = 150;
const SW = COLS * CW, SH = Math.ceil(sample.length / COLS) * CH + 20;
const img = new PNG({ width: SW, height: SH });
const put = (x, y, r, g, b, a = 1) => { if (x < 0 || y < 0 || x >= SW || y >= SH) return; const o = (y * SW + x) * 4; img.data[o] = Math.round(img.data[o] * (1 - a) + r * a); img.data[o + 1] = Math.round(img.data[o + 1] * (1 - a) + g * a); img.data[o + 2] = Math.round(img.data[o + 2] * (1 - a) + b * a); img.data[o + 3] = 255; };
for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) put(x, y, 0x26, 0x2b, 0x44);
const blit = (p, ox, oy, k) => { for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) { const o = (y * p.width + x) * 4, a = p.data[o + 3] / 255; if (!a) continue; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) put(ox + x * k + i, oy + y * k + j, p.data[o], p.data[o + 1], p.data[o + 2], a); } };
const labels = [];
sample.forEach((d, i) => {
  const x0 = (i % COLS) * CW, y0 = 20 + Math.floor(i / COLS) * CH;
  labels.push([d.name, x0 + 4, y0 + 10]);
  blit(PNG.sync.read(fs.readFileSync(d.src)), x0 + 2, y0 + 14, 2);
  blit(PNG.sync.read(fs.readFileSync(d.dst)), x0 + 70, y0 + 14, 2);
  blit(PNG.sync.read(fs.readFileSync(d.src)), x0 + 22, y0 + 84, 1);
  blit(PNG.sync.read(fs.readFileSync(d.dst)), x0 + 86, y0 + 84, 1);
});
const out = 'docs/art-sheets/ui-icons-itempass.png';
fs.writeFileSync(out, PNG.sync.write(img));
try {
  const args = [out, '-fill', 'white', '-pointsize', '11'];
  for (const [t, x, y] of labels) args.push('-annotate', `+${x}+${y}`, t);
  args.push('-annotate', '+4+13', 'ITEM PASS experiment: before (left) / after 2 px outline (right), 2x and 1x', out);
  execFileSync('convert', args);
} catch { /* sheet still valid */ }
console.log('sheet', out, SW, 'x', SH);
