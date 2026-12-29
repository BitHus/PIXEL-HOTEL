// 3D GRAND HOTEL pieces (GH2, docs/PLAN-GRAND-HOTEL.md 1.4): the 12 hotel-only types, CODE-BUILT in the house family (rounded boxes, warm
// oak / walnut / brass, the wood and stone RAMPS of core/ramps.ts, plum as the hotel's own accent). Built facing +z, centred on the footprint,
// floor at y = 0; wall pieces have their back on the wall plane (z = W) and y = 0 at the item's bottom (as models/wall.ts).
// The types live in shared/data/hotelRooms.json, not in the furniture registry, so models.ts never sees them: hotelModel() builds and caches.
// ART POLISH LIST (for the art lead, later): every piece here is a first pass; see docs/NOTES.md GRAND HOTEL LOBBY (art polish).
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { bl, brass, bx, cy, fire, glow, instance, ring, rod, type Build } from './common.ts';

const W = -0.06; // the wall plane
/** The reception desk's top (units): bell and ledger stand on it. */
export const DESK_TOP = 1.06;

/** One reception desk piece (1 cell): a walnut top with a green leather inlay over an oak front, a brass foot rail. */
function desk(g: THREE.Group, w: number, d: number): void {
  bx(g, w * 0.98, 0.94, d * 0.8, 'oak', 0, 0.04, 0.02, 0.04);
  bx(g, w * 0.86, 0.6, 0.03, 'sand', 0, 0.2, d * 0.42, 0.01);
  bx(g, w * 0.98, 0.06, d * 0.8, 'walnut', 0, 0, 0.02, 0.02);
  bx(g, w * 1.02, 0.08, d * 0.92, 'walnut', 0, DESK_TOP - 0.08, 0, 0.03);
  bx(g, w * 0.84, 0.012, d * 0.56, 'forest', 0, DESK_TOP, -0.02, 0);
  rod(g, [-w * 0.5, 0.16, d * 0.5], [w * 0.5, 0.16, d * 0.5], 0.025, brass());
}

function bell(g: THREE.Group): void {
  cy(g, 0.13, 0.14, 0.03, 'walnut', 0, 0, 0, 12);
  const dome = bl(g, 0.1, brass(), 0, 0.04, 0, 1);
  dome.scale.y = 0.75;
  cy(g, 0.015, 0.015, 0.06, brass(), 0, 0.1, 0, 6);
  bl(g, 0.025, brass(), 0, 0.17, 0, 0);
}

function ledger(g: THREE.Group): void {
  bx(g, 0.5, 0.025, 0.34, 'crimson', 0, 0, 0, 0.01);
  for (const s of [-1, 1]) bx(g, 0.22, 0.035, 0.3, 'cream', s * 0.115, 0.02, 0, 0.01).rotation.z = -s * 0.06;
  bx(g, 0.03, 0.005, 0.38, 'crimson', 0.05, 0.06, 0.02, 0);
}

/** The key rack: an oak frame with a honeycomb of 28 little walnut boxes; 13 hold a brass key with a coloured tag. */
function keyRack(g: THREE.Group, w: number): void {
  const h = 1.36;
  bx(g, w * 0.98, h, 0.08, 'oak', 0, 0.1, W + 0.04, 0.03);
  const cols = 7;
  const rows = 4;
  const cw = (w * 0.9) / cols;
  const ch = (h - 0.2) / rows;
  const tags: PaletteName[] = ['cream', 'plum', 'green', 'lime', 'steel', 'orange', 'rust', 'butter', 'crimson', 'sky', 'gold', 'clay', 'rose'];
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = -w * 0.45 + cw * (c + 0.5);
      const y = 0.2 + ch * r;
      bx(g, cw * 0.84, ch * 0.8, 0.05, 'walnut', x, y + ch * 0.1, W + 0.1, 0);
      if ((r * cols + c) % 2 === 0 && k < tags.length) {
        rod(g, [x, y + ch * 0.75, W + 0.12], [x, y + ch * 0.35, W + 0.14], 0.012, brass(), 5);
        bx(g, 0.06, 0.08, 0.015, tags[k++]!, x + 0.02, y + ch * 0.22, W + 0.15, 0);
      }
    }
  }
  bx(g, w * 0.5, 0.12, 0.04, brass(), 0, h + 0.02, W + 0.05, 0.01);
}

/** The notice board: oak frame, cork, five pinned cards (cream, butter, lime), one red pin each. */
function noticeBoard(g: THREE.Group, w: number): void {
  bx(g, w * 0.98, 1.34, 0.08, 'oak', 0, 0.06, W + 0.04, 0.03);
  bx(g, w * 0.86, 1.14, 0.03, 'clay', 0, 0.16, W + 0.09, 0);
  const cards: [number, number, PaletteName, number][] = [[-0.5, 0.9, 'cream', 0.08], [0.1, 0.95, 'butter', -0.06], [0.55, 0.75, 'cream', 0.1], [-0.35, 0.35, 'lime', -0.05], [0.35, 0.3, 'butter', 0.04]];
  for (const [x, y, c, tilt] of cards) {
    bx(g, 0.36, 0.3, 0.012, c, x * (w / 1.9), y, W + 0.11, 0).rotation.z = tilt;
    bl(g, 0.03, 'red', x * (w / 1.9), y + 0.26, W + 0.13, 0);
  }
}

/** A room portrait: a gilt frame, a small picture of a room (wall, floor, a bed and a lamp) and a brass name plate under it. */
function portrait(g: THREE.Group, w: number): void {
  bx(g, w * 0.98, 0.82, 0.07, brass(), 0, 0.12, W + 0.035, 0.02);
  bx(g, w * 0.8, 0.32, 0.02, 'sand', 0, 0.54, W + 0.08, 0);
  bx(g, w * 0.8, 0.3, 0.02, 'oak', 0, 0.24, W + 0.08, 0);
  bx(g, w * 0.34, 0.12, 0.02, 'crimson', -w * 0.15, 0.3, W + 0.095, 0);
  bx(g, 0.05, 0.14, 0.02, 'butter', w * 0.26, 0.4, W + 0.095, 0);
  bx(g, w * 0.6, 0.1, 0.04, 'butter', 0, 0, W + 0.05, 0.01);
}

/** The fire bowl (2 x 2): a low round brick-and-stone ring, a brass rim, three logs, an ember bed and the room's ONE real light. */
function fireBowl(g: THREE.Group, w: number): void {
  const r = Math.min(w, 2) * 0.42;
  cy(g, r, r * 1.06, 0.32, 'clay', 0, 0, 0, 16);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    bx(g, 0.2, 0.1, 0.03, 'rust', Math.sin(a) * r * 1.02, 0.1 + (i % 2) * 0.1, Math.cos(a) * r * 1.02, 0).rotation.y = a;
  }
  ring(g, r * 1.0, 0.045, brass(), 0, 0.34, 0, 18);
  cy(g, r * 0.86, r * 0.86, 0.03, 'outline', 0, 0.3, 0, 16);
  cy(g, r * 0.7, r * 0.7, 0.02, glow('orange', 1.3), 0, 0.33, 0, 12);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    rod(g, [Math.sin(a) * r * 0.55, 0.36, Math.cos(a) * r * 0.55], [-Math.sin(a) * r * 0.15, 0.5, -Math.cos(a) * r * 0.15], 0.06, 'walnut', 6);
  }
  fire(g, 0, 0.42, 0, 0.32, 2.2, 7);
  fire(g, 0.12, 0.4, 0.08, 0.2, 0, 3);
  fire(g, -0.1, 0.4, -0.08, 0.18, 0, 3);
}

/** The lift gate (2 cells, on the back wall): a dark shaft, a brass lattice in two folding halves, a half-moon floor dial with a needle and an amber lamp. */
function liftGate(g: THREE.Group, w: number): void {
  const h = 1.75;
  bx(g, w * 0.86, h, 0.04, 'night', 0, 0, W + 0.02, 0);
  for (const s of [-1, 1]) bx(g, 0.16, h + 0.12, 0.14, 'walnut', s * (w / 2 - 0.12), 0, W + 0.07, 0.02);
  bx(g, w - 0.04, 0.16, 0.16, 'walnut', 0, h, W + 0.08, 0.02);
  const half = (w * 0.86) / 2;
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 4; i++) rod(g, [s * (0.02 + (half * i) / 4), 0.04, W + 0.1], [s * (0.02 + (half * i) / 4), h - 0.04, W + 0.1], 0.014, brass(), 5);
    for (let k = 0; k < 4; k++) {
      const y0 = 0.1 + k * 0.42;
      rod(g, [s * 0.04, y0, W + 0.11], [s * (half - 0.04), y0 + 0.38, W + 0.11], 0.01, brass(), 4);
      rod(g, [s * (half - 0.04), y0, W + 0.11], [s * 0.04, y0 + 0.38, W + 0.11], 0.01, brass(), 4);
    }
  }
  const dial = cy(g, 0.3, 0.3, 0.05, brass(), 0, 0, 0, 14);
  dial.rotation.x = Math.PI / 2;
  dial.position.set(0, h + 0.2, W + 0.08);
  dial.scale.set(1, 1, 0.5);
  bx(g, 0.02, 0.2, 0.02, 'ink', 0.05, h + 0.2, W + 0.12, 0).rotation.z = -0.5;
  bl(g, 0.06, glow('orange', 1.6), w / 2 - 0.12, h + 0.32, W + 0.1, 0);
}

function lectern(g: THREE.Group): void {
  bx(g, 0.36, 0.06, 0.36, 'walnut', 0, 0, 0, 0.02);
  bx(g, 0.12, 0.78, 0.12, 'oak', 0, 0.06, 0, 0.02);
  const top = bx(g, 0.56, 0.06, 0.42, 'oak', 0, 0.84, 0, 0.02);
  top.rotation.x = 0.35;
  const page = bx(g, 0.48, 0.03, 0.34, 'cream', 0, 0.9, 0.02, 0.01);
  page.rotation.x = 0.35;
  bx(g, 0.03, 0.005, 0.3, 'crimson', 0.05, 0.94, 0.06, 0).rotation.x = 0.35;
}

/** The welcome chest: a round-lidded walnut trunk with brass bands and key plate, a soft glow while the gift waits (GH8 opens it). */
function chest(g: THREE.Group): void {
  bx(g, 0.72, 0.4, 0.5, 'oak', 0, 0, 0, 0.04);
  const lid = cy(g, 0.25, 0.25, 0.72, 'oak', 0, 0, 0, 10);
  lid.rotation.z = Math.PI / 2;
  lid.position.set(0, 0.4, 0);
  lid.scale.set(1, 1, 1);
  for (const x of [-0.24, 0.24]) bx(g, 0.05, 0.42, 0.52, brass(), x, 0, 0, 0.01);
  bx(g, 0.12, 0.14, 0.03, brass(), 0, 0.26, 0.26, 0.01);
  bl(g, 0.05, glow('butter', 1.2), 0, 0.68, 0, 0);
}

/** The fiddle rug (6 x 3, walkable). 28 DEC (audit: "a hot pink sheet with yellow rings"): a village weave. A madder-red field in uneven stripes, an
 * indigo border with a row of ochre lozenges, a cream line either side of it, six woven roundels as the steps of the dance (worn in the middle), knotted
 * fringes on the short ends. All one mesh with its own colours: the weave is in the geometry's stripes, not in a picture. */
function fiddleRug(g: THREE.Group, w: number, d: number): void {
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const tri = (pts: readonly (readonly [number, number])[], y: number, tone: string, k = 1): void => {
    c.set(tone).multiplyScalar(k);
    for (let i = 1; i + 1 < pts.length; i++) for (const [x, z] of [pts[0]!, pts[i]!, pts[i + 1]!]) { pos.push(x, y, z); col.push(c.r, c.g, c.b); }
  };
  const quad = (x0: number, z0: number, x1: number, z1: number, y: number, tone: string, k = 1): void => tri([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], y, tone, k);
  const [W2, D2] = [w * 0.47, d * 0.48];
  const [RED, WINE, INDIGO, OCHRE, CREAM, MOSS] = ['#9c3b32', '#7f2c2f', '#2f3d5e', '#c08a45', '#d9c39a', '#5d6b45'];
  quad(-W2, -D2, W2, D2, 0.012, INDIGO!);
  // Cream lines, then the field in woven stripes: each a little lighter or darker, as hand-dyed wool is.
  quad(-W2 + 0.07, -D2 + 0.07, W2 - 0.07, D2 - 0.07, 0.014, CREAM!);
  quad(-W2 + 0.11, -D2 + 0.11, W2 - 0.11, D2 - 0.11, 0.016, INDIGO!, 0.92);
  const [fx, fz] = [W2 - 0.46, D2 - 0.46];
  quad(-fx - 0.05, -fz - 0.05, fx + 0.05, fz + 0.05, 0.018, CREAM!);
  const N = 26;
  for (let i = 0; i < N; i++) {
    const [a, b] = [-fx + (i / N) * fx * 2, -fx + ((i + 1) / N) * fx * 2];
    const wine = i % 13 === 3 || i % 13 === 9;
    quad(a, -fz, b, fz, 0.02, wine ? WINE! : RED!, 0.92 + ((i * 7) % 5) * 0.045);
  }
  // The lozenges in the border, ochre and moss in turn.
  const lozenge = (x: number, z: number, along: boolean, k: number): void => {
    const [a, b] = along ? [0.15, 0.1] : [0.1, 0.15];
    const at = (s: number): (readonly [number, number])[] => [[x - a * s, z], [x, z + b * s], [x + a * s, z], [x, z - b * s]];
    tri(at(1), 0.02, k % 2 ? OCHRE! : CREAM!);
    tri(at(0.52), 0.022, k % 2 ? RED! : MOSS!);
  };
  const edge = 0.285;
  const nx = Math.round((w * 0.88) / 0.42);
  for (const s of [-1, 1]) {
    for (let i = 0; i < nx; i++) lozenge(-W2 + edge + (i / (nx - 1)) * (W2 - edge) * 2, s * (D2 - edge), true, i);
    for (let i = 1; i < 5; i++) lozenge(s * (W2 - edge), -D2 + edge + (i / 5) * (D2 - edge) * 2, false, i);
  }
  // Six roundels: a toothed ring, an indigo ground, an ochre rosette round a red heart; the wool is worn pale where the feet turn.
  const disc = (x: number, z: number, r: number, n: number, y: number, tone: string, tooth = 0, k = 1): void =>
    void Array.from({ length: n }, (_, i) => { const at = (j: number): readonly [number, number] => { const q = (j / n) * Math.PI * 2; const e = r * (j % 2 ? 1 - tooth : 1); return [x + Math.sin(q) * e, z + Math.cos(q) * e]; }; tri([[x, z], at(i), at(i + 1)], y, tone, k); });
  for (let i = 0; i < 6; i++) {
    const x = -w * 0.27 + (i % 3) * w * 0.27;
    const z = i < 3 ? -d * 0.165 : d * 0.165;
    disc(x, z, 0.4, 32, 0.022, CREAM!, 0.12);
    disc(x, z, 0.33, 16, 0.024, i % 2 ? MOSS! : INDIGO!);
    disc(x, z, 0.25, 16, 0.026, OCHRE!, 0.24);
    disc(x, z, 0.17, 12, 0.027, i % 2 ? RED! : WINE!);
    disc(x, z, 0.09, 8, 0.028, CREAM!);
  }
  // The fringe: short knotted strands, uneven.
  for (const s of [-1, 1]) for (let i = 0; i < 34; i++) {
    const z = -D2 + 0.03 + (i / 33) * (D2 * 2 - 0.06);
    const [x0, x1] = [s * W2, s * (W2 + 0.09 + ((i * 5) % 4) * 0.012)];
    const pts: (readonly [number, number])[] = [[x0, z - 0.022], [x0, z + 0.022], [x1, z + 0.012 + ((i * 3) % 3) * 0.006], [x1, z - 0.012]];
    tri(s > 0 ? [...pts] : [...pts].reverse(), 0.012, CREAM!, 0.82 + (i % 3) * 0.07);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(new THREE.Mesh(geo, WOOL));
}
const WOOL = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });

/** A door plate frame (the name, stars, hat and ribbon are a canvas texture on its face: hotel/plates3d.ts). */
function plate(g: THREE.Group, w: number): void {
  bx(g, w * 0.98, 0.42, 0.05, brass(), 0, 0, W + 0.025, 0.02);
}

/** Steps of the grand staircase (front to back) and their rise (units). */
const STAIR_STEPS = 6;
const STAIR_RISE = 0.19;

/**
 * The GRAND STAIRCASE (2 x 2, 7 Dec; replaces the lone brass post + the two flat runners that read as "a random floating pole"): six SOLID
 * oak steps rising toward the back wall (every step is a block down to the floor, so nothing hangs in the air at any camera turn), walnut
 * side walls, a crimson runner with brass stair rods, a sloped rail on turned balusters, two newel posts with lit lantern caps and a crimson rope
 * between them with a small cream sign: the upper floors go by lift. Its arch on the wall is a separate wall piece (upper_arch) that hides
 * with the cut-away back wall.
 */
function grandStair(g: THREE.Group, w: number, d: number): void {
  const sd = (d * 0.95) / STAIR_STEPS;
  const front = d * 0.475;
  const inner = w * 0.7;
  const side = w * 0.08;
  for (let i = 0; i < STAIR_STEPS; i++) {
    const top = (i + 1) * STAIR_RISE;
    const z = front - (i + 0.5) * sd;
    // The step body down to the floor, its tread and nosing, the runner over tread and riser, a brass rod in the crease.
    bx(g, inner, top - 0.04, sd, 'oak', 0, 0, z, 0);
    bx(g, inner + 0.02, 0.04, sd + 0.02, 'cream', 0, top - 0.04, z, 0.012);
    bx(g, inner * 0.56, 0.012, sd * 0.9, 'crimson', 0, top, z - sd * 0.04, 0);
    bx(g, inner * 0.56, STAIR_RISE - 0.03, 0.012, 'crimson', 0, top - STAIR_RISE + 0.01, z + sd / 2 + 0.006, 0);
    rod(g, [-inner * 0.3, top + 0.012, z - sd / 2 + 0.02], [inner * 0.3, top + 0.012, z - sd / 2 + 0.02], 0.014, brass(), 5);
    // The side walls step up with the treads (solid to the floor), a little higher than them.
    for (const s of [-1, 1]) bx(g, side, top + 0.1, sd, 'oak', s * (inner / 2 + side / 2), 0, z, 0);
  }
  // A short landing on top against the wall, and the runner's gold edge lines.
  bx(g, inner, STAIR_STEPS * STAIR_RISE, 0.06, 'walnut', 0, 0, -front - 0.01, 0);
  for (const s of [-1, 1]) rod(g, [s * inner * 0.28, STAIR_RISE + 0.016, front - sd / 2], [s * inner * 0.28, STAIR_STEPS * STAIR_RISE + 0.016, front - (STAIR_STEPS - 0.5) * sd], 0.008, 'gold', 4);
  // The rail: newel posts at the foot, turned balusters on every other step, a sloped walnut handrail with a brass cap at the top.
  const railY = 0.72;
  for (const s of [-1, 1]) {
    const x = s * (inner / 2 + side / 2);
    bx(g, side * 1.6, 0.98, side * 1.6, 'walnut', x, 0, front - 0.06, 0.02);
    bx(g, side * 1.9, 0.06, side * 1.9, 'oak', x, 0.98, front - 0.06, 0.02);
    // A small lit lantern globe on each newel: the stair foot reads in the dark back corner (glow material, no real light).
    cy(g, 0.06, 0.08, 0.04, brass(), x, 1.04, front - 0.06, 8);
    bl(g, 0.085, glow('butter', 1.5), x, 1.16, front - 0.06, 1);
    cy(g, 0.03, 0.06, 0.05, brass(), x, 1.24, front - 0.06, 8);
    for (let i = 1; i < STAIR_STEPS; i += 2) {
      const z = front - (i + 0.5) * sd;
      cy(g, 0.022, 0.03, railY, 'oak', x, (i + 1) * STAIR_RISE + 0.1, z, 6);
    }
    rod(g, [x, 0.98, front - 0.06], [x, STAIR_STEPS * STAIR_RISE + 0.1 + railY, -front + sd / 2], 0.04, 'walnut', 6);
  }
  // The crimson rope between the newels (sagging, hooked on brass rings) and the small sign on it.
  const pts: [number, number, number][] = [];
  const half = inner / 2 + side / 2;
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    pts.push([-half + t * half * 2, 0.78 - Math.sin(t * Math.PI) * 0.16, front - 0.02]);
  }
  for (let i = 0; i < 6; i++) rod(g, pts[i]!, pts[i + 1]!, 0.032, 'crimson', 6);
  for (const s of [-1, 1]) ring(g, 0.05, 0.016, brass(), s * half, 0.79, front - 0.02, 8);
  bx(g, 0.34, 0.16, 0.025, 'cream', 0, 0.5, front + 0.01, 0.01);
  bx(g, 0.22, 0.02, 0.03, 'plum', 0, 0.6, front + 0.012, 0);
  bx(g, 0.18, 0.02, 0.03, 'walnut', 0, 0.55, front + 0.012, 0);
}

/** The UPPER FLOORS ARCH (wall, over the staircase's top): a round-headed opening into a dim upper hall with a lantern glow and the next
 * steps going on up, a walnut frame with a keystone and a small brass plate. A wall piece: it hides with the cut-away back wall. */
function upperArch(g: THREE.Group, w: number): void {
  const ow = w * 0.62;
  const oh = 0.62;
  const r = ow / 2;
  // The opening: dark back, the upper hall's floor and two more steps going up, a lantern glow far inside.
  bx(g, ow, oh, 0.02, 'night', 0, 0, W + 0.03, 0);
  const head = cy(g, r, r, 0.02, 'night', 0, 0, 0, 14);
  head.rotation.x = Math.PI / 2;
  head.position.set(0, oh, W + 0.04);
  head.scale.set(1, 1, 1);
  for (let i = 0; i < 2; i++) bx(g, ow * 0.8, 0.05, 0.03, i === 0 ? 'dusk' : 'night', 0, 0.06 + i * 0.12, W + 0.05, 0);
  bx(g, ow * 0.42, 0.04, 0.03, 'plum', 0, 0.06, W + 0.065, 0);
  bl(g, 0.06, glow('orange', 1.4), ow * 0.22, oh * 0.95, W + 0.05, 0);
  // The frame: two jambs, a ring of voussoirs round the head, a keystone, a sill.
  for (const s of [-1, 1]) bx(g, 0.12, oh, 0.1, 'walnut', s * (r + 0.06), 0, W + 0.05, 0.02);
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI - (i / n) * Math.PI;
    const v = bx(g, 0.13, 0.1, 0.1, 'walnut', Math.cos(a) * (r + 0.06), oh + Math.sin(a) * (r + 0.06) - 0.05, W + 0.05, 0.015);
    v.rotation.z = a - Math.PI / 2;
  }
  bx(g, 0.12, 0.16, 0.12, 'oak', 0, oh + r - 0.02, W + 0.06, 0.02);
  bx(g, ow + 0.34, 0.05, 0.14, 'oak', 0, -0.02, W + 0.06, 0.02);
  bx(g, 0.36, 0.09, 0.03, brass(), 0, oh + r + 0.16, W + 0.04, 0.01);
}

/** Every hotel-only piece by type id. */
export const HOTEL_MODELS: Record<string, Build> = {
  hotel_desk: (g, w, d) => desk(g, w, d),
  desk_bell: (g) => bell(g),
  guest_ledger: (g) => ledger(g),
  key_pigeonholes: (g, w) => keyRack(g, w),
  hotel_notice_board: (g, w) => noticeBoard(g, w),
  portrait_frame: (g, w) => portrait(g, w),
  fire_bowl: (g, w) => fireBowl(g, w),
  lift_gate: (g, w) => liftGate(g, w),
  welcome_lectern: (g) => lectern(g),
  welcome_chest: (g) => chest(g),
  fiddle_rug: (g, w, d) => fiddleRug(g, w, d),
  door_plate: (g, w) => plate(g, w),
  grand_stair: (g, w, d) => grandStair(g, w, d),
  upper_arch: (g, w) => upperArch(g, w),
};

/** A hotel piece's model (footprint in world px, as in the data); cached per type and size like furnitureModel. */
export function hotelModel(typeId: string, wPx: number, dPx: number): THREE.Group {
  const build = HOTEL_MODELS[typeId];
  const g = instance(`hotel:${typeId}:${wPx}x${dPx}`, (raw) => build?.(raw, wPx / U, dPx / U));
  g.userData.typeId = typeId;
  return g;
}

/** A landing doorway (2 cells, on the back wall): an oak frame, a plank door with a brass knob, a mat in the owner's colour. Gold frame = your door. */
export function landingDoorway(mat: PaletteName, own: boolean): THREE.Group {
  return instance(`hotel:doorway:${mat}:${own ? 1 : 0}`, (g) => {
    const w = 2;
    const h = 1.75;
    const frame = own ? brass() : 'oak';
    for (const s of [-1, 1]) bx(g, 0.16, h + 0.12, 0.14, frame, s * (w / 2 - 0.12), 0, 0.06, 0.02);
    bx(g, w - 0.04, 0.18, 0.16, frame, 0, h, 0.07, 0.02);
    bx(g, w - 0.4, h, 0.05, 'walnut', 0, 0, 0.02, 0.01);
    for (let i = 1; i < 4; i++) bx(g, 0.02, h - 0.1, 0.06, 'outline', -w / 2 + 0.2 + ((w - 0.4) / 4) * i, 0.05, 0.03, 0);
    bl(g, 0.05, brass(), w / 4, 0.85, 0.08, 0);
    bx(g, w - 0.5, 0.03, 0.6, mat, 0, 0, 0.45, 0.01);
  });
}

