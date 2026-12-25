// KERMIS 25 DEC: WHERE THE FAIR STANDS (it was a disc with a black rim in a starry sky). The ground runs on out of sight like round the square: a painted
// ground (snow or grass, winding trodden paths, a cobbled round in the middle), then open land that melts into the sky colour; the town's wall with its
// gate and roofs in the west where the road comes from, woods on the other sides, and close by the fair's own back field: painted carts, a pretzel stand,
// an apple stand, a ticket hut. All of it lies outside the walked room (shared carnival.json), so nothing changes in where you can walk.
// SIGHT RULE (yard/yardPlan.ts sightTop): what stands `out` cells from the fence is low enough not to hide the field when the camera looks from there.
import * as THREE from 'three';
import { CARNIVAL, CARNIVAL_BOOTHS } from '@pixel-hotel/shared';
import { between, COBBLE_GREY, cobble, type G, type Line, paintCobbles, paintFoot, paintGrass, paintPaths, paintRingCobbles, paintSnow, paintSpot } from '../nature/groundPaint.ts';
import { painted } from '../nature/paint3d.ts';
import { bush, footBlot, grass, type NatureLook, rock, tree } from '../nature/plants3d.ts';
import { hash2 } from '../outdoors/outdoorKit.ts';
import { boxFaces, cone, disc, plate, poly, shell, tint, type Tone, tube } from '../square/townPieces3d.ts';
import { rampart, tower } from '../yard/yard3d.ts';
import { ballProfile, beam, BERRY, BLUE, bulb, CORAL, counter, CREAM, DARK, hem, HONEY, IRON, keg, lineEdge, MINT, type P, post, roundCloth, Sheet, SNOW, STONE, turnedThing, type V3, WOOD, WOOD_DARK, WOOD_LIGHT } from './carnivalKit3d.ts';
import { CAROUSEL, WHEEL } from './carnivalRides3d.ts';
import { BIG_TENT } from './carnivalTents3d.ts';

/** How far the painted ground reaches past the room on every side (cells), and its texels a cell. */
export const MARGIN = 11;
const PX = 24;
const [W, H] = [CARNIVAL.w, CARNIVAL.h];
/** The cobbled round where the paths cross. */
const ROUND = { x: 12.5, z: 6.4, r: 1.9 } as const;
const ROAD_Z = CARNIVAL.exit.row + 1;
/** The town wall in the west. */
const TOWN_X = -10.4;

const PATHS: readonly { pts: Line; w: number }[] = [
  { pts: [[-MARGIN - 1, ROAD_Z], [-6, ROAD_Z - 0.3], [0, ROAD_Z], [6, ROAD_Z], [12, ROAD_Z], [18, ROAD_Z], [BIG_TENT.x - 1, ROAD_Z]], w: 2.3 },
  { pts: [[7.2, 3.6], [12, 3.7], [17, 3.6], [21.7, 3.6]], w: 1.5 },
  { pts: [[8.2, 10.7], [13, 10.8], [18, 10.7]], w: 1.4 },
  { pts: [[12.6, 3.6], [12.7, 7], [12.6, 10.7]], w: 1.7 },
  // The quiet loop along the south fence.
  { pts: [[6.6, 7.6], [6.9, 10.4], [8.6, 12.6], [13, 12.9], [17.6, 12.5], [20.6, 11.2], [20.9, 8.6]], w: 1.1 },
  { pts: [[18, 10.7], [20.3, 9.6], [20.9, 7.4]], w: 1.1 },
  { pts: [[7.4, 3.6], [6.9, 5], [7.3, 6.6]], w: 1.1 },
];

/** The painted ground, MARGIN cells wider than the room on every side; its rim is the plain colour the open land goes on in. */
export function groundTexture(snow: boolean): THREE.CanvasTexture {
  const [cols, rows] = [W + 2 * MARGIN, H + 2 * MARGIN];
  const canvas = document.createElement('canvas');
  canvas.width = cols * PX;
  canvas.height = rows * PX;
  const g = canvas.getContext('2d') as G;
  paintGrass(g, cols, rows, PX, { snow });
  if (snow) paintSnow(g, cols, rows, PX, 0.95);
  // The rim fades to the land's plain tone, before the road is laid over it.
  const n = 14;
  g.fillStyle = snow ? between('white', 'silver', 0.5, 0.2) : between('green', 'lime', 0.34, 0.2);
  for (let i = 0; i < n; i++) {
    const d = ((i + 1) / n) * 3 * PX;
    g.fillRect(0, 0, canvas.width, d);
    g.fillRect(0, canvas.height - d, canvas.width, d);
    g.fillRect(0, 0, d, canvas.height);
    g.fillRect(canvas.width - d, 0, d, canvas.height);
  }
  g.save();
  g.translate(MARGIN * PX, MARGIN * PX);
  paintPaths(g, PATHS, PX, { snow });
  paintCobbles(g, [ROUND.x - 3, ROUND.z - 3, ROUND.x + 3, ROUND.z + 3], PX, COBBLE_GREY, (x, y) => { const d = Math.hypot(x - ROUND.x, y - ROUND.z); return d < ROUND.r ? 0 : 1 - (d - ROUND.r) / 1.1; }, 0.4, 5);
  paintRingCobbles(g, ROUND.x, ROUND.z, 0.5, ROUND.r, PX, COBBLE_GREY, 0.42, 3);
  for (const [dx, dz] of [[0, 0], [0.32, 0.08], [-0.3, 0.12], [0.05, -0.32], [-0.08, 0.36]] as const) cobble(g, (ROUND.x + dx) * PX, (ROUND.z + dz) * PX, 0.18 * PX, 0.15 * PX, dx, between('silver', 'steel', 0.25));
  // Everything stands on the ground: a soft dark foot.
  for (const b of CARNIVAL_BOOTHS) paintFoot(g, b.col + 0.1, b.row + 0.1, 2.8, 1.85, PX, 0.45, 0.34);
  paintFoot(g, CARNIVAL.prizeBooth.col + 0.1, CARNIVAL.prizeBooth.row + 0.1, 3.8, 1.85, PX, 0.45, 0.34);
  for (const f of CARNIVAL.fences) paintFoot(g, f.col + 0.35, f.row, 0.3, 6, PX, 0.3, 0.26);
  paintSpot(g, BIG_TENT.x, BIG_TENT.z, BIG_TENT.r + 0.75, PX, 0.42);
  paintSpot(g, CAROUSEL.x, CAROUSEL.z, CAROUSEL.r + 0.8, PX, 0.4);
  paintFoot(g, WHEEL.x - 1.8, WHEEL.z - 1, 3.6, 2, PX, 0.5, 0.3);
  for (const c of YARD) paintFoot(g, c.x - c.w / 2, c.z - c.d / 2, c.w, c.d, PX, 0.4, 0.32);
  g.restore();
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}
const uvPlane = (x0: number, z0: number, x1: number, z1: number, pos: number[], uv: number[]): void => {
  const u = (x: number): number => (x + MARGIN) / (W + 2 * MARGIN);
  const v = (z: number): number => 1 - (z + MARGIN) / (H + 2 * MARGIN);
  for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]] as const) {
    pos.push(x, 0, z);
    uv.push(u(x), v(z));
  }
};
const flatGeo = (pos: number[], uv: number[]): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
};
/** The walked field (the floor the taps hit) and the frame of ground round it: two meshes, one texture. */
export function groundGeometries(): { field: THREE.BufferGeometry; round: THREE.BufferGeometry } {
  const [a, b]: [number[], number[]] = [[], []];
  uvPlane(0, 0, W, H, a, b);
  const [c, d]: [number[], number[]] = [[], []];
  const M = MARGIN;
  for (const [x0, z0, x1, z1] of [[-M, -M, W + M, 0], [-M, H, W + M, H + M], [-M, 0, 0, H], [W, 0, W + M, H]] as const) uvPlane(x0, z0, x1, z1, c, d);
  return { field: flatGeo(a, b), round: flatGeo(c, d) };
}

/** The open land beyond the painted ground: big soft patches in the ground's own tone. */
export function openLand(p: P, snow: boolean): void {
  const c = (a: string): THREE.Color => new THREE.Color(a);
  const css = (s: string): THREE.Color => c(s.replace(/rgba\((\d+),(\d+),(\d+),.*\)/, 'rgb($1,$2,$3)'));
  const base = css(snow ? between('white', 'silver', 0.5) : between('green', 'lime', 0.34));
  const low = css(snow ? between('white', 'silver', 0.8) : between('green', 'forest', 0.25));
  const M = MARGIN;
  const xs = [-52, -38, -28, -20, -M + 0.3, 0, 11, W, W + M - 0.3, 42, 50, 62, 74];
  const zs = [-50, -38, -28, -20, -M + 0.3, 0, H, H + M - 0.3, 34, 42, 52, 64];
  const [pos, col]: [number[], number[]] = [[], []];
  const tone = (x: number, z: number): THREE.Color => {
    const out = Math.max(-M - x, x - W - M, -M - z, z - H - M);
    return base.clone().lerp(low, out <= 0 ? 0 : Math.abs(Math.sin(x * 0.31 + z * 0.17)) * 0.7);
  };
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) {
    const [x0, x1, z0, z1] = [xs[i]!, xs[i + 1]!, zs[j]!, zs[j + 1]!];
    if (x0 >= -M && x1 <= W + M && z0 >= -M && z1 <= H + M) continue;
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]] as const) {
      pos.push(x, 0, z);
      const t = tone(x, z);
      col.push(t.r, t.g, t.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_v, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  p.add(painted(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true })), 'none'));
}

/** The trodden road where the painted ground has ended: the paint's own mean colour. */
function roadTone(snow: boolean): THREE.Material {
  const m = (tint('clay', 'steel', 0.34) as THREE.MeshStandardMaterial).clone();
  m.color.multiply(snow ? new THREE.Color().setRGB(0.87, 1.225, 1.29) : new THREE.Color().setRGB(0.66, 0.86, 0.5));
  return m;
}

const outOf = (x: number, z: number): number => Math.hypot(Math.max(0, -x, x - W), Math.max(0, -z, z - H));

/** A house behind the town wall, whole on every side: plaster in a timber frame, a gable roof (ridge along z), lit windows. */
function townHouse(p: P, x: number, z: number, w: number, d: number, roof: Tone, snow: boolean): void {
  const [h, top] = [2.5, 4.4];
  painted(shell(p, d, h, w, CREAM, x, 0, z), 'none');
  painted(shell(p, d + 0.1, 0.5, w + 0.1, STONE, x, 0, z), 'stone');
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) painted(shell(p, 0.2, h, 0.2, WOOD_DARK, x + (s * d) / 2, 0, z + (q * w) / 2), 'planks');
    painted(boxFaces(p, 0.12, 0.18, w, WOOD_DARK, x + (s * d) / 2, h - 0.2, z, [0, 1, 3]), 'planks');
    poly(p, CREAM, [[x - d / 2, h, z + (s * w) / 2], [x + d / 2, h, z + (s * w) / 2], [x, top - 0.15, z + (s * w) / 2]], [0, 0, s]);
    const slope = (k: number, y: number, m: Tone, pat: 'tiles' | 'none'): void => {
      const [ax, ay] = [x + s * (d / 2 + 0.35), h - 0.3 + y];
      const [bx, by] = [ax + (x - ax) * k, ay + (top + y - ay) * k];
      const sh = new Sheet();
      const o = w / 2 + 0.3;
      sh.quad([bx, by, z - o], [bx, by, z + o], [x, top + y, z + o], [x, top + y, z - o], [s * 0.66, 0.75, 0]);
      sh.mesh(p, m, pat);
    };
    slope(0, 0, roof, 'tiles');
    if (snow) slope(0.3, 0.06, SNOW, 'none');
    for (const q of [-0.27, 0.27]) {
      painted(boxFaces(p, 0.08, 0.86, 0.72, WOOD, x + s * (d / 2 + 0.04), 0.95, z + q * w, [0, 1]), 'planks');
      painted(boxFaces(p, 0.1, 0.62, 0.5, q * s > 0 ? bulb() : BLUE, x + s * (d / 2 + 0.05), 1.07, z + q * w, [0, 1]), 'none');
    }
  }
  painted(shell(p, 0.5, 1.5, 0.5, STONE, x + d * 0.2, 3.2, z + w * 0.26), 'stone');
}

/** The town in the west, the woods, bushes and stones. */
export function surroundings(p: P, snow: boolean, look: NatureLook): void {
  openLand(p, snow);
  // The town wall with the gate the road runs through, roofs behind it.
  for (const [z0, z1] of [[-11, ROAD_Z - 1.9], [ROAD_Z + 1.9, 25]] as const) rampart(p, TOWN_X, z0, TOWN_X, z1, snow);
  // The gate between its towers: a stone lintel over the road, which runs on into town.
  painted(shell(p, 1.0, 0.75, 4, STONE, TOWN_X, 2.35, ROAD_Z), 'stone');
  painted(boxFaces(p, 0.9, 0.06, 3.6, DARK, TOWN_X, 2.3, ROAD_Z, [3]), 'none');
  if (snow) shell(p, 1.04, 0.08, 3.6, SNOW, TOWN_X, 3.08, ROAD_Z);
  plate(p, 24, 2.5, roadTone(snow), -MARGIN - 12, 0.02, ROAD_Z, 'y');
  for (const z of [ROAD_Z - 2.3, ROAD_Z + 2.3]) tower(p, TOWN_X, z, 3.3, snow);
  for (const [z, w, d, tone] of [[-5.5, 5, 4.4, 'crimson'], [1.2, 4.4, 4, 'slate'], [13.6, 5, 4.4, 'rust'], [20.5, 4.6, 4, 'crimson']] as const) townHouse(p, -16.2, z, w, d, tint(tone, 'clay', 0.3), snow);
  // Woods: a loose grid, thinner by the field, open where the road, the rides and the carts are.
  const step = 4.8;
  let i = 0;
  for (let gz = -21; gz <= H + 21; gz += step) for (let gx = -7; gx <= W + 21; gx += step) {
    i++;
    const [a, b] = [Math.round(gx * 10), Math.round(gz * 10)];
    const x = gx + (hash2(a, b, 61) - 0.5) * 2.6;
    const z = gz + (hash2(b, a, 62) - 0.5) * 2.6;
    const out = outOf(x, z);
    const pick = hash2(a, b, 63);
    if (out < 5.6 || pick < 0.08 || (x < 0 && Math.abs(z - ROAD_Z) < 3)) continue;
    if (Math.hypot(x - WHEEL.x, z - WHEEL.z) < 4.6 || Math.hypot(x - CAROUSEL.x, z - CAROUSEL.z) < 4.4 || Math.hypot(x - BIG_TENT.x, z - BIG_TENT.z) < 6.8) continue;
    if (YARD.some((c) => Math.abs(x - c.x) < c.w / 2 + 1.6 && Math.abs(z - c.z) < c.d / 2 + 1.6)) continue;
    const s = Math.min(1 + hash2(b, a, 64) * 0.6, 0.72 + out * 0.1);
    tree(p, pick < 0.62 ? 'pine' : pick < 0.88 ? 'oak' : 'birch', x, z, s, i, { ...look, cover: pick < 0.62 ? 0.5 : 0.72 }, true);
    footBlot(p, x, z, 0.6 * s, snow);
  }
  // Bushes and stones along the outside of the fence, never in front of the way in.
  for (let k = 0; k < 15; k++) {
    const side = k % 3;
    const f = hash2(k, 1, 71);
    const q = 0.9 + hash2(k, 2, 72) * 2.2;
    const [x, z] = side === 0 ? [-3 + f * (W + 5), -q] : side === 1 ? [-3 + f * (W + 5), H + q] : [W + q, f * H];
    if (Math.hypot(x - BIG_TENT.x, z - BIG_TENT.z) < 4.4 || Math.hypot(x - WHEEL.x, z - WHEEL.z) < 2.7 || Math.hypot(x - CAROUSEL.x, z - CAROUSEL.z) < 3.1) continue;
    if (YARD.some((c) => Math.abs(x - c.x) < c.w / 2 + 0.7 && Math.abs(z - c.z) < c.d / 2 + 0.7)) continue;
    if (k % 5 === 4) rock(p, x, z, 0.8, k, look);
    else {
      bush(p, x, z, 0.85 + f * 0.35, k, look, k % 2 === 0);
      footBlot(p, x, z, 0.55, snow);
    }
  }
}

// ---------- the back field: what the fair people have standing round their fence ----------

interface YardThing { kind: 'cart' | 'pretzels' | 'apples' | 'hut' | 'strength' | 'straw' | 'crates'; x: number; z: number; w: number; d: number; tone?: number }
/** Middle and footprint (cells), all outside the room. */
export const YARD: readonly YardThing[] = [
  { kind: 'hut', x: 3.2, z: -1.5, w: 1.6, d: 1.5 },
  { kind: 'pretzels', x: 7.2, z: -2.2, w: 2.3, d: 1.3 },
  { kind: 'cart', x: 18.4, z: -2.6, w: 3, d: 1.7, tone: 0 },
  { kind: 'apples', x: 7.4, z: 15.8, w: 2.4, d: 1.1 },
  { kind: 'cart', x: 19.2, z: 17.2, w: 3, d: 1.7, tone: 1 },
  { kind: 'strength', x: 23.7, z: 12.3, w: 1.1, d: 1.0 },
  { kind: 'straw', x: 2.4, z: 15.6, w: 1.9, d: 1.1 },
  { kind: 'crates', x: 23.6, z: 1.6, w: 1.5, d: 1.2 },
];

/** A cone-roofed ticket hut with open shutters. */
function hut(p: P, snow: boolean): void {
  painted(shell(p, 1.36, 1.5, 1.2, MINT, 0, 0.12, 0), 'planks');
  painted(shell(p, 1.5, 0.14, 1.34, WOOD_DARK, 0, 0, 0), 'planks');
  painted(plate(p, 0.72, 0.56, DARK, 0, 0.82, 0.606), 'none');
  painted(boxFaces(p, 0.92, 0.09, 0.26, WOOD_LIGHT, 0, 0.72, 0.68, [0, 1, 2, 3, 4]), 'planks');
  for (const s of [-1, 1]) {
    const m = painted(shell(p, 0.36, 0.6, 0.05, CREAM, s * 0.55, 0.8, 0.68), 'planks');
    m.rotation.y = -s * 0.5;
  }
  roundCloth(p, [[1.16, 1.58], [0.9, 1.78], [0.38, 2.12], [0.001, 2.4]], 0, 0, 4, [snow ? SNOW : BLUE], { steps: 1, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 });
  painted(shell(p, 1.66, 0.09, 1.66, BLUE, 0, 1.52, 0), 'none');
  turnedThing(p, ballProfile(0.1), 0, 2.36, 0, WOOD_LIGHT, 6);
}
/** Half-round cart roof along x: from -w to w, radius r over y. */
function bowRoof(p: P, w: number, r: number, y: number, k: number, tones: readonly Tone[], n: number): void {
  const N = 7;
  tones.forEach((tone, ti) => {
    const sh = new Sheet();
    for (let i = 0; i < n; i++) {
      if (i % tones.length !== ti) continue;
      const [x0, x1] = [-w + (i * 2 * w) / n, -w + ((i + 1) * 2 * w) / n];
      for (let j = 0; j < N; j++) {
        const [a, b] = [(j / N) * Math.PI, ((j + 1) / N) * Math.PI];
        const at = (x: number, q: number): V3 => [x, y + Math.sin(q) * k, -Math.cos(q) * r];
        const nn = (q: number): V3 => [0, Math.sin(q), -Math.cos(q)];
        sh.quad(at(x0, a), at(x1, a), at(x1, b), at(x0, b), [nn(a), nn(a), nn(b), nn(b)]);
      }
    }
    sh.mesh(p, tone);
  });
  for (const s of [-1, 1]) for (let j = 0; j < N; j++) {
    const [a, b] = [(j / N) * Math.PI, ((j + 1) / N) * Math.PI];
    poly(p, CREAM, [[s * (w - 0.04), y, 0], [s * (w - 0.04), y + Math.sin(a) * k, -Math.cos(a) * r], [s * (w - 0.04), y + Math.sin(b) * k, -Math.cos(b) * r]], [s, 0, 0]);
  }
}
function wheels(p: P, xs: readonly number[], zs: readonly number[], r: number): void {
  for (const x of xs) for (const s of zs) {
    const t = painted(tube(p, r, r, 0.12, WOOD_DARK, 0, 0, 0, 10), 'planks');
    t.rotation.x = Math.PI / 2;
    t.position.set(x, r, s);
    const g = new THREE.Group();
    g.position.set(x, r, s + Math.sign(s) * 0.06);
    g.rotation.y = s > 0 ? 0 : Math.PI;
    p.add(g);
    disc(g, r, WOOD_DARK, 0, 0, 0, 10);
    disc(g, r * 0.78, WOOD_LIGHT, 0, 0, 0.012, 10);
    disc(g, r * 0.25, IRON, 0, 0, 0.03, 8);
  }
}
/** The fair people's living cart: a painted body, a bowed roof, a little window with shutters, a stove pipe, steps at its door. */
function cart(p: P, tone: number, snow: boolean): void {
  const [body, trim] = tone ? [MINT, BLUE] : [BERRY, MINT];
  painted(shell(p, 2.6, 1.15, 1.36, body, 0, 0.6, 0), 'planks');
  painted(boxFaces(p, 2.86, 0.14, 1.5, WOOD, 0, 0.5, 0, [0, 1, 2, 3, 4, 5]), 'planks');
  bowRoof(p, 1.46, 0.86, 1.72, 0.52, [snow ? SNOW : CREAM], 1);
  for (const s of [-1, 1]) {
    painted(boxFaces(p, 2.92, 0.13, 0.1, trim, 0, 1.66, s * 0.82, [0, 1, 2, 3, 4, 5]), 'none');
    const g = new THREE.Group();
    g.rotation.y = s > 0 ? 0 : Math.PI;
    p.add(g);
    painted(shell(g, 0.62, 0.56, 0.06, CREAM, 0.5, 0.92, 0.69), 'none');
    painted(plate(g, 0.46, 0.4, DARK, 0.5, 1.0, 0.726), 'none');
    for (const q of [-1, 1]) painted(shell(g, 0.2, 0.52, 0.05, trim, 0.5 + q * 0.44, 0.94, 0.7), 'planks');
    painted(shell(g, 0.5, 0.92, 0.05, trim, -0.6, 0.66, 0.69), 'planks');
    turnedThing(g, ballProfile(0.05), -0.45, 1.05, 0.74, HONEY, 5);
  }
  wheels(p, [-0.85, 0.85], [-0.68, 0.68], 0.42);
  painted(shell(p, 0.5, 0.22, 0.26, WOOD_LIGHT, -0.6, 0, 1.0), 'planks');
  painted(tube(p, 0.08, 0.08, 0.62, IRON, 0.85, 2.0, -0.3, 6), 'none');
  cone(p, 0.16, 0.14, IRON, 0.85, 2.62, -0.3, 6);
  beam(p, [1.3, 0.55, 0], [2.0, 0.12, 0], 0.1, WOOD);
}
/** The pretzel stand (sheet): a small cart with a striped bowed cloth, fat pretzels on a rail. */
function pretzels(p: P): void {
  painted(shell(p, 1.9, 0.62, 0.9, BERRY, 0, 0.3, 0), 'planks');
  painted(boxFaces(p, 2.02, 0.09, 1.04, WOOD_LIGHT, 0, 0.9, 0, [0, 1, 2, 3, 4, 5]), 'planks');
  painted(shell(p, 1.8, 0.86, 0.08, BERRY, 0, 0.98, -0.42), 'planks');
  for (const x of [-0.9, 0.9]) for (const z of [-0.42, 0.42]) post(p, x, z, 0.98, 0.1, WOOD, 0.94);
  bowRoof(p, 1.12, 0.68, 1.9, 0.46, [BERRY, CREAM], 7);
  hem(p, lineEdge(-1.12, 0.66, 1.12, 0.66, 1.92), 7, [BERRY, CREAM], 0.22, 0.05);
  hem(p, lineEdge(1.12, -0.66, -1.12, -0.66, 1.92), 7, [BERRY, CREAM], 0.22, 0.05);
  beam(p, [-0.9, 1.72, 0.36], [0.9, 1.72, 0.36], 0.05, WOOD_DARK);
  for (const x of [-0.6, -0.2, 0.2, 0.6]) {
    const m = painted(new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.05, 5, 9), HONEY), 'none');
    m.position.set(x, 1.52, 0.38);
    p.add(m);
    beam(p, [x - 0.11, 1.42, 0.39], [x + 0.08, 1.6, 0.39], 0.06, HONEY, 'none');
  }
  wheels(p, [-0.72], [-0.5, 0.5], 0.36);
  for (const z of [-0.4, 0.4]) post(p, 0.75, z, 0.34, 0.14);
}
/** The apple stand (sheet): a slanting crate full of red apples, a cloth over its front, a basket beside it. */
function apples(p: P): void {
  counter(p, -0.25, 0, 1.75, 0.95, 0.62, WOOD);
  for (const z of [-0.44, 0.44]) painted(shell(p, 1.75, 0.18, 0.07, WOOD_LIGHT, -0.25, 0.62, z), 'planks');
  for (let i = 0; i < 10; i++) turnedThing(p, ballProfile(0.15), -0.9 + (i % 5) * 0.32, 0.6 + (i < 5 ? 0.08 : 0), i < 5 ? -0.18 : 0.18, i % 4 === 3 ? BERRY : CORAL, 6);
  hem(p, lineEdge(-0.95, 0.47, 0.5, 0.47, 0.8), 3, [MINT], 0.42, 0.03);
  turnedThing(p, [[0.2, 0], [0.28, 0.34], [0.22, 0.34], [0.001, 0.26]], 0.98, 0, 0.12, WOOD_LIGHT, 9, 'planks');
  for (const [x, z] of [[0.9, 0.06], [1.08, 0.12], [0.96, 0.24]] as const) turnedThing(p, ballProfile(0.12, 3), x, 0.24, z, CORAL, 6);
}
/** The strength tester (sheet): a tall blue tower with a red slide and a bell, the mallet leaning beside it. */
function strength(p: P): void {
  painted(shell(p, 0.95, 0.24, 0.8, BLUE, 0, 0, 0), 'planks');
  for (const s of [-1, 1]) {
    beam(p, [s * 0.4, 0.2, 0], [s * 0.3, 2.0, 0], 0.18, BLUE);
    beam(p, [s * 0.3, 1.98, 0], [0, 2.3, 0], 0.18, BLUE);
  }
  painted(shell(p, 0.5, 1.7, 0.16, CORAL, 0, 0.24, -0.02), 'none');
  for (let i = 0; i < 5; i++) painted(shell(p, 0.42, 0.05, 0.2, CREAM, 0, 0.5 + i * 0.28, -0.02), 'none');
  turnedThing(p, [[0.24, 0], [0.22, 0.14], [0.12, 0.24], [0.001, 0.27]], 0, 1.88, 0, HONEY, 9);
  beam(p, [0.62, 0, 0.35], [0.52, 0.8, 0.2], 0.07, WOOD_LIGHT);
  painted(shell(p, 0.4, 0.22, 0.24, WOOD, 0.52, 0.78, 0.2), 'planks');
}
/** Round straw bales, one on two. */
function straw(p: P, snow: boolean): void {
  for (const [x, y] of [[-0.46, 0.36], [0.46, 0.36], [0, 0.96]] as const) {
    const g = new THREE.Group();
    g.position.set(x, y, -0.45);
    g.rotation.x = Math.PI / 2;
    p.add(g);
    roundCloth(g, [[0.001, 0], [0.36, 0.01], [0.38, 0.45], [0.36, 0.89], [0.001, 0.9]], 0, 0, 10, [HONEY], { steps: 1 });
    painted(g, 'thatch');
  }
  if (snow) painted(shell(p, 0.42, 0.06, 0.86, SNOW, 0, 1.3, 0), 'none');
}

export function backField(p: P, snow: boolean): void {
  for (const c of YARD) {
    const g = new THREE.Group();
    g.position.set(c.x, 0, c.z);
    p.add(g);
    // South of the field things turn their front to it.
    if (c.z > H) g.rotation.y = Math.PI;
    if (c.x > W) g.rotation.y = -Math.PI / 2;
    if (c.kind === 'hut') hut(g, snow);
    else if (c.kind === 'cart') cart(g, c.tone ?? 0, snow);
    else if (c.kind === 'pretzels') pretzels(g);
    else if (c.kind === 'apples') apples(g);
    else if (c.kind === 'strength') strength(g);
    else if (c.kind === 'straw') straw(g, snow);
    else {
      painted(shell(g, 0.8, 0.62, 0.7, WOOD, -0.3, 0, 0), 'planks');
      painted(boxFaces(g, 0.86, 0.09, 0.76, WOOD_LIGHT, -0.3, 0.58, 0, [0, 1, 2, 4, 5]), 'planks');
      painted(shell(g, 0.56, 0.46, 0.52, WOOD_LIGHT, -0.36, 0.67, 0), 'planks');
      keg(g, 0.46, 0.1, 0.27, 0.64);
    }
  }
}

/** Tufts of grass on the walked field, off the paths: you walk through them. */
export function tufts(p: P, look: NatureLook): void {
  for (let i = 0; i < 16; i++) {
    const [x, z] = [0.6 + hash2(i, 1, 81) * (W - 1.2), 0.5 + hash2(i, 2, 82) * (H - 1)];
    const inBooth = [...CARNIVAL_BOOTHS.map((b) => [b.col, b.row, 3]), [CARNIVAL.prizeBooth.col, CARNIVAL.prizeBooth.row, 4]].some(([c, r, w]) => x > c! - 0.4 && x < c! + w! + 0.4 && z > r! - 0.4 && z < r! + 2.5);
    if (inBooth || PATHS.some((q) => q.pts.slice(1).some((b, k) => { const a = q.pts[k]!; const [dx, dz] = [b[0] - a[0], b[1] - a[1]]; const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < q.w / 2 + 0.45; }))) continue;
    grass(p, x, z, 1, i, look, 5);
  }
}
