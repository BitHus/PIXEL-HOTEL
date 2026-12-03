// BAR PIECE ICON (coder O16, 3 Dec): the catalog / bag / placing picture of 'bar' (one modular bar piece), redrawn to match the 3D model
// (client/src/three/models/tavern.ts barRun w=1): clay top with a sand lip and a dark shadow line under the overhang, a front with two
// raised oak-framed sand panels on a tan face, a brass foot rail, a dark plinth; oak side (darker than the lit front). Same 2:1 above-front view as the R11 block cubes
// (the game camera: front face lower-left, side face lower-right). Replaces the R11 PixelLab picture (steep angle, ribbed dark box).
// node art-src/ui-icons/bar-piece.mjs [outDir]   (default: client/src/assets/sprites/icons; the old PNG goes to art-src/ui-icons/old/r11/ once)
import fs from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
process.env.ICON_OUTLINE ??= 'tone'; // like the block cubes: the dark side face would turn near-black with 'lit'
const { inPoly, render, toPng, recentre } = await import('./family.mjs');

const OUTDIR = process.argv[2] ?? 'client/src/assets/sprites/icons';
const OLD = 'art-src/ui-icons/old/r11';
const P = { rust: 0, clay: 1, cream: 2, sand: 3, oak: 4, walnut: 5, outline: 6, orange: 9, gold: 10, butter: 11, ink: 25, tan: 31 };

// Proportions from the game camera (yaw 45, pitch 30, ortho): a 1 x 1 cell is 2:1 on top (HW wide each side, HW/2 tall each side) and the
// 1.12-unit-tall piece shows sides of 1.12 * cos 30 / sqrt 2 * 2 HW = about 1.37 HW px. HW 12 -> top 12 px, sides 16 px (a block cube icon is 14 + 14).
const HW = 12, CX = 16, T0 = 2, H = 16, X0 = CX - HW, X1 = CX + HW, Q = HW / 2;
const TOP = inPoly([[CX, T0], [X1, T0 + Q], [CX, T0 + 2 * Q], [X0, T0 + Q]]);
const LEFT = inPoly([[X0, T0 + Q], [CX, T0 + 2 * Q], [CX, T0 + 2 * Q + H], [X0, T0 + Q + H]]);
const RIGHT = inPoly([[CX, T0 + 2 * Q], [X1, T0 + Q], [X1, T0 + Q + H], [CX, T0 + 2 * Q + H]]);
// face-local: u across the face (0..HW), v down the face (0..H)
const local = (face, x, y) => {
  const X = x + 0.5, Y = y + 0.5;
  if (face === 'L') { const u = X - X0; return [u, Y - (T0 + Q) - u * 0.5]; }
  const u = X - CX; return [u, Y - (T0 + 2 * Q) + u * 0.5];
};

const SLAB = 2.2, SHADOW = 3.1, RAIL = [12.2, 13.3], PLINTH = 14.5;
function front(x, y) {
  const [u, v] = local('L', x, y);
  if (v < SLAB) return P.rust; // the clay top's front edge
  if (v < SHADOW) return P.outline; // shadow under the overhang
  if (v >= PLINTH) return P.outline; // dark plinth
  if (v >= RAIL[0] && v < RAIL[1]) return u < 1 ? P.orange : P.gold; // brass foot rail
  // two raised panels: oak frame, sand inset
  for (const [u0, u1] of [[1, 6], [7, 12]]) {
    if (u >= u0 && u < u1 && v >= 4.5 && v < 11.5) return u < u0 + 1 || u >= u1 - 1 || v < 5.5 || v >= 10.5 ? P.oak : P.sand;
  }
  return P.tan;
}
function side(x, y) {
  const [u, v] = local('R', x, y);
  if (v < SLAB) return P.rust;
  if (v < SHADOW) return P.outline;
  if (v >= PLINTH) return P.ink;
  if (v >= RAIL[0] && v < RAIL[1] && u < 1.2) return P.orange; // the rail's cut end at the corner
  return P.oak;
}
const face = (m, fn) => ({ m, shade: 'flat', edge: null, ramp: (x, y) => [0, fn(x, y), 0] });
const px = render([face(TOP, () => P.clay), face(LEFT, front), face(RIGHT, side)], (set) => {
  // the sand lip along the top's two front edges (model: sand strip on the front edge), brighter on the lit front
  for (let x = X0 + 1; x <= X1 - 1; x++) {
    const yl = Math.round(T0 + Q + (x - X0) * 0.5), yr = Math.round(T0 + 2 * Q - (x - CX) * 0.5);
    if (x < CX && TOP(x, yl - 1)) set(x, yl - 1, P.sand);
    if (x > CX && TOP(x, yr - 1)) set(x, yr - 1, P.orange);
  }
});

fs.mkdirSync(OUTDIR, { recursive: true });
const f = path.join(OUTDIR, 'bar.png');
if (OUTDIR.startsWith('client') && fs.existsSync(f)) { fs.mkdirSync(OLD, { recursive: true }); if (!fs.existsSync(path.join(OLD, 'bar.png'))) fs.copyFileSync(f, path.join(OLD, 'bar.png')); }
fs.writeFileSync(f, PNG.sync.write(toPng(recentre(px))));
console.log('wrote', f);
