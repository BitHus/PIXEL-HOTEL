// SOUTH BEACH, everything made by hands or washed ashore that stands still: the gate and the town wall, harbour, pier, market, wreck, sea cave,
// keeper's hut and the lighthouse. Plain meshes in template groups that beachScene3d.ts bakes per part of the shore (squareBake.ts), so none of
// it costs a draw call of its own. World units = cells, y 0 = the walked sand. Sizes follow the design sheet (vault, Ontwerpblad Strand 1).
import * as THREE from 'three';
import { beachSandHeight, SOUTH_BEACH, SOUTH_BEACH_TOWER_H, TOWER, type BeachSolid, type PaletteName } from '@pixel-hotel/shared';
import { ball, box as roundBox, cyl, mat } from '../kit.ts';
import { painted } from '../nature/paint3d.ts';
import { shade } from '../nature/plants3d.ts';

type P = THREE.Object3D;
type Tone = PaletteName | THREE.Material;
/** Square-edged by default: a plank is 12 triangles, not 300. */
export const slab = (p: P, w: number, h: number, d: number, c: Tone, x = 0, y = 0, z = 0): THREE.Mesh => roundBox(p, w, h, d, c, x, y, z, 0);
export const at = (p: P, x: number, y: number, z: number, yaw = 0): THREE.Group => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  p.add(g);
  return g;
};
const tones = new Map<string, THREE.MeshStandardMaterial>();
export const tone = (a: PaletteName, b: PaletteName, t: number): THREE.MeshStandardMaterial => {
  const k = `${a}:${b}:${t}`;
  let m = tones.get(k);
  if (!m) tones.set(k, (m = new THREE.MeshStandardMaterial({ color: shade(a, b, t) })));
  return m;
};
const PLASTER = (): THREE.Material => tone('cream', 'white', 0.3);
const ROCK = (): THREE.Material => tone('slate', 'steel', 0.45);
const DARKROCK = (): THREE.Material => tone('slate', 'dusk', 0.35);
/** Lit glass: warm white (butter was a hard yellow block). */
const LAMP_GLASS = new THREE.MeshStandardMaterial({ color: '#ffe4bd', emissive: '#ffe4bd', emissiveIntensity: 0.8 });
const LAMP = (): THREE.Material => LAMP_GLASS;

const rnd = (seed: number): number => {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** A rounded boulder. */
export function boulder(p: P, x: number, y: number, z: number, r: number, seed: number, c: Tone = ROCK(), tall = 0.8): THREE.Mesh {
  const b = painted(ball(p, r, c, x, y, z, 1), 'stone');
  b.scale.set(1 + rnd(seed) * 0.35, tall, 0.9 + rnd(seed + 5) * 0.3);
  b.rotation.y = rnd(seed + 9) * 6;
  return b;
}
/** A gable roof: two slopes and closed ends, ridge along x. y = the eaves. */
function roof(p: P, w: number, h: number, d: number, c: Tone, y: number, gable: Tone, snow = false): void {
  const s = Math.hypot(h, d / 2) + 0.16;
  const a = Math.atan2(h, d / 2);
  for (const k of [-1, 1]) {
    const m = slab(p, w, 0.12, s, c, 0, 0, 0);
    m.position.set(0, y + h / 2 + 0.03, k * (d / 4 + 0.03));
    m.rotation.x = k * a;
    if (!snow) for (let i = 0; i < 3; i++) { // the battens lie under the winter snow (P24-5)
      const row = slab(p, w + 0.04, 0.05, 0.07, tone('walnut', 'outline', 0.3), 0, 0, 0);
      const t = (i + 0.5) / 3;
      row.position.set(0, y + h * (1 - t) + 0.125, k * (d / 2) * t);
      row.rotation.x = k * a;
    }
  }
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2 + 0.1, 0), new THREE.Vector2(d / 2 - 0.1, 0), new THREE.Vector2(0, h - 0.05)]);
  for (const k of [-1, 1]) {
    const g = new THREE.Mesh(new THREE.ShapeGeometry(tri), typeof gable === 'string' ? mat(gable) : gable);
    g.rotation.y = (k * Math.PI) / 2;
    g.position.set(k * (w / 2 - 0.14), y, 0);
    p.add(g);
  }
}
export function lanternPost(p: P, x: number, y: number, z: number, h = 1.7): void {
  cyl(p, 0.06, 0.08, h, 'walnut', x, y, z, 6);
  slab(p, 0.26, 0.05, 0.26, 'outline', x, y + h, z);
  slab(p, 0.18, 0.24, 0.18, LAMP(), x, y + h + 0.05, z);
  cyl(p, 0.02, 0.2, 0.16, 'outline', x, y + h + 0.29, z, 4);
}
export function barrel(p: P, x: number, y: number, z: number, s = 1): void {
  cyl(p, 0.27 * s, 0.24 * s, 0.34 * s, 'oak', x, y, z, 9);
  cyl(p, 0.23 * s, 0.27 * s, 0.34 * s, 'oak', x, y + 0.34 * s, z, 9);
  for (const h of [0.1, 0.52]) cyl(p, 0.275 * s, 0.275 * s, 0.06 * s, 'dusk', x, y + h * s, z, 9);
}
export function crate(p: P, x: number, y: number, z: number, s = 0.7, yaw = 0): THREE.Group {
  const g = at(p, x, y, z, yaw);
  slab(g, s, s, s, 'tan');
  for (const k of [-1, 1]) {
    slab(g, s + 0.05, s * 0.16, 0.04, 'oak', 0, 0.02, (k * s) / 2);
    slab(g, s + 0.05, s * 0.16, 0.04, 'oak', 0, s * 0.82, (k * s) / 2);
    slab(g, 0.04, s * 0.16, s + 0.05, 'oak', (k * s) / 2, 0.02, 0);
    slab(g, 0.04, s * 0.16, s + 0.05, 'oak', (k * s) / 2, s * 0.82, 0);
  }
  return g;
}
function awning(p: P, w: number, d: number, y: number, z: number, a: PaletteName, b: PaletteName): void {
  const n = Math.round(w / 0.5);
  for (let i = 0; i < n; i++) {
    const m = slab(p, w / n, 0.07, d, i % 2 ? b : a, -w / 2 + (w / n) * (i + 0.5), 0, 0);
    m.position.set(m.position.x, y, z);
    m.rotation.x = 0.32;
    painted(m, 'none');
    slab(p, w / n - 0.04, 0.2, 0.05, i % 2 ? b : a, -w / 2 + (w / n) * (i + 0.5), y - 0.16 * d - 0.2, z + d / 2 - 0.03);
  }
}
/** Little flags on a sagging line between two points. */
export function bunting(p: P, a: readonly [number, number, number], b: readonly [number, number, number], n = 8): void {
  const cols: PaletteName[] = ['red', 'cream', 'sky', 'gold'];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const sag = Math.sin(t * Math.PI) * 0.45;
    const m = painted(cyl(p, 0.12, 0.01, 0.26, cols[i % 4]!, 0, 0, 0, 3), 'none');
    m.scale.z = 0.2;
    m.position.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t);
    m.rotation.y = -Math.atan2(b[2] - a[2], b[0] - a[0]);
  }
}
export function rowboat(p: P, x: number, y: number, z: number, yaw: number, hull: PaletteName, over = false): void {
  const g = at(p, x, y, z, yaw);
  if (over) {
    // Keel up on the sand, propped at one side: something could lie under it.
    g.rotation.z = 0.12;
    for (const [r, h, c] of [[1, 0.32, hull], [0.78, 0.24, hull], [0.5, 0.14, 'walnut']] as const) {
      const m = cyl(g, 0.55 * r, 0.62 * r, h, c, 0, 0.1 + (r === 1 ? 0 : r === 0.78 ? 0.32 : 0.56), 0, 8);
      m.scale.x = 1.75;
    }
    slab(g, 1.9, 0.07, 0.08, 'oak', 0, 0.7, 0);
    slab(g, 0.12, 0.34, 0.12, 'oak', 0.85, 0, 0.42);
    return;
  }
  const m = cyl(g, 0.52, 0.36, 0.38, hull, 0, 0, 0, 8);
  m.scale.x = 1.8;
  const rim = cyl(g, 0.55, 0.55, 0.06, 'tan', 0, 0.36, 0, 8);
  rim.scale.x = 1.8;
  const inn = cyl(g, 0.45, 0.45, 0.03, tone('walnut', 'outline', 0.35), 0, 0.41, 0, 8);
  inn.scale.x = 1.8;
  for (const k of [-0.4, 0.35]) slab(g, 0.2, 0.05, 0.86, 'oak', k, 0.42, 0);
  slab(g, 1.6, 0.05, 0.07, 'tan', 0.1, 0.48, 0.2).rotation.y = 0.12;
}

/** A palm-like shore pine: a leaning bare trunk with drooping fans. Winter keeps its green. */
export function palm(p: P, x: number, y: number, z: number, s: number, seed: number, snow: boolean): void {
  const g = at(p, x, y, z, rnd(seed) * 6.28);
  g.scale.setScalar(s);
  let [px, py] = [0, 0];
  for (let i = 0; i < 5; i++) {
    const m = cyl(g, 0.11 - i * 0.012, 0.14 - i * 0.012, 0.62, i % 2 ? 'oak' : tone('oak', 'walnut', 0.4), 0, 0, 0, 6);
    m.position.set(px + 0.05, py + 0.29, 0);
    m.rotation.z = -0.1 - i * 0.05;
    px += 0.1 + i * 0.035;
    py += 0.56;
  }
  for (let i = 0; i < 8; i++) {
    const f = at(g, px, py, 0, (i / 8) * Math.PI * 2 + 0.2);
    for (const [j, w] of [0.3, 0.34, 0.22].entries()) {
      const leaf = painted(slab(f, 0.52, 0.05, w, snow && j < 2 && i % 2 ? 'white' : j === 0 ? 'lime' : i % 2 ? 'green' : 'forest'), 'none');
      leaf.position.set(0.25 + j * 0.42, 0.06 - j * j * 0.13, 0);
      leaf.rotation.z = -0.1 - j * 0.36;
    }
  }
  for (const k of [0, 2, 4]) ball(g, 0.09, 'walnut', px + Math.cos(k) * 0.13, py - 0.08, Math.sin(k) * 0.13, 0);
}

/** The way back to town: the town's own wall with a gatehouse arch, and the road through it. */
export function gate(p: P): void {
  const x0 = SOUTH_BEACH.exit.c + 1.5;
  const stone = painted(at(p, x0, 0, 0.2), 'stone');
  const wall = (x: number, w: number): void => {
    painted(slab(stone, w, 2.7, 0.9, 'silver', x, 0, -1), 'stone');
    painted(slab(stone, w, 0.4, 1.1, 'steel', x, 0, -1), 'stone');
    for (let i = 0; i < w / 0.9; i++) painted(slab(stone, 0.5, 0.42, 0.95, 'silver', x - w / 2 + 0.45 + i * 0.9, 2.7, -1), 'stone');
  };
  wall(-9.2, 13);
  wall(7.2, 9);
  for (const k of [-1, 1]) {
    painted(slab(stone, 1.3, 3.7, 1.7, 'silver', k * 2.25, 0, -1), 'stone');
    painted(slab(stone, 1.5, 0.3, 1.9, 'steel', k * 2.25, 3.7, -1), 'stone');
    const top = cyl(stone, 0.02, 1.25, 1.2, tone('crimson', 'rust', 0.3), k * 2.25, 4, -1, 4);
    top.rotation.y = Math.PI / 4;
    // a plain cloth on its rod: a broad hem over a forked end (no emblem)
    slab(stone, 0.64, 0.08, 0.1, 'walnut', k * 2.25, 3.0, -0.09);
    slab(stone, 0.5, 0.85, 0.06, 'navy', k * 2.25, 2.15, -0.1);
    slab(stone, 0.52, 0.17, 0.07, 'sky', k * 2.25, 2.15, -0.1);
    for (const side of [-1, 1]) {
      const tail = cyl(stone, 0.176, 0.001, 0.34, 'navy', k * 2.25 + side * 0.125, 1.81, -0.1, 4);
      tail.rotation.y = Math.PI / 4;
      tail.scale.z = 0.18;
    }
  }
  painted(slab(stone, 3.4, 0.75, 1.2, 'silver', 0, 2.75, -1), 'stone');
  slab(stone, 3.2, 0.14, 1.25, 'walnut', 0, 2.66, -1);
  for (let i = 0; i < 6; i++) slab(stone, 3, 0.03, 0.36, i % 2 ? 'oak' : 'tan', 0, 0.01, -1.4 + i * 0.4);
  lanternPost(p, x0 - 2.5, 0, 2.6);
  lanternPost(p, x0 + 2.5, 0, 2.6);
}

export function harbour(p: P, snow = false): void {
  const q = SOUTH_BEACH.quay;
  // A paved quay with a stone lip on the water side.
  for (let i = 0; i < q.w; i++) for (let j = 0; j < q.h; j++) {
    painted(slab(p, 0.94, 0.05, 0.94, (i * 3 + j * 5) % 4 ? 'silver' : 'steel', q.c + i + 0.5, -0.02, q.r + j + 0.5), 'stone');
  }
  painted(slab(p, q.w, 2.3, 0.3, 'steel', q.c + q.w / 2, -2.25, q.r + q.h - 0.02), 'stone');
  for (const x of [4.5, 7.5, 14.5, 18.5]) {
    cyl(p, 0.15, 0.13, 0.42, 'dusk', x, 0, q.r + q.h - 0.45, 8);
    cyl(p, 0.2, 0.2, 0.09, 'dusk', x, 0.42, q.r + q.h - 0.45, 8);
  }
  // The boathouse: open doors to the water, a half-built boat inside.
  const b = at(p, 5.5, 0, 9);
  painted(slab(b, 4.7, 1.9, 0.18, 'walnut', 0, 0, -1.75), 'planks');
  for (const k of [-1, 1]) painted(slab(b, 0.18, 1.9, 3.6, 'walnut', k * 2.3, 0, 0), 'planks');
  for (const k of [-1, 1]) painted(slab(b, 1.35, 1.9, 0.16, 'oak', k * 1.65, 0, 1.75), 'planks');
  slab(b, 2.1, 0.3, 0.2, 'walnut', 0, 1.6, 1.75);
  roof(b, 5.1, 1.35, 4.2, tone('navy', 'slate', 0.45), 1.85, 'walnut', snow);
  rowboat(b, 0, 0.2, 0.6, Math.PI / 2, 'tan');
  slab(b, 0.9, 0.5, 0.05, 'cream', 0, 2.25, 2.02).rotation.z = 0;
  slab(b, 0.5, 0.1, 0.07, 'navy', 0, 2.38, 2.05);
  // Goods on the quay.
  crate(p, 5.5, 0, 16.5, 0.8, 0.2);
  crate(p, 6.4, 0, 16.6, 0.7, -0.15);
  crate(p, 5.9, 0.8, 16.5, 0.6, 0.5);
  barrel(p, 5.4, 0, 17.4);
  barrel(p, 6.2, 0, 17.5, 0.9);
  // The crane: a post, an arm over the water, a net of goods.
  const c = at(p, 16.5, 0, 17.5, -0.5);
  cyl(c, 0.12, 0.17, 3.1, 'walnut', 0, 0, 0, 7);
  slab(c, 2.7, 0.16, 0.16, 'oak', 1, 2.85, 0);
  slab(c, 0.1, 1.35, 0.1, 'walnut', 0.5, 1.9, 0).rotation.z = -0.72;
  cyl(c, 0.018, 0.018, 1.5, 'sand', 2.2, 1.35, 0, 4);
  ball(c, 0.36, tone('tan', 'oak', 0.4), 2.2, 1.05, 0, 1);
  // The tide post: a striped measure with a brass bell on top (tap = when low water comes).
  const t = at(p, 14.5, 0, 14.5);
  for (let i = 0; i < 6; i++) painted(cyl(t, 0.13, 0.13, 0.3, i % 2 ? 'white' : 'red', 0, i * 0.3, 0, 8), 'none');
  slab(t, 0.75, 0.55, 0.09, 'oak', 0, 1.85, 0);
  painted(slab(t, 0.5, 0.09, 0.11, 'sky', 0, 1.96, 0), 'none');
  painted(slab(t, 0.32, 0.09, 0.11, 'white', 0, 2.14, 0), 'none');
  // Nets hung to dry beside the boathouse, coils of rope.
  for (const [x, z] of [[8.3, 14.6], [17.6, 15.7]] as const) for (let i = 0; i < 3; i++) cyl(p, 0.26 - i * 0.03, 0.27 - i * 0.03, 0.09, 'sand', x, 0.03 + i * 0.09, z, 9);
}

export function pier(p: P): void {
  const decks = [SOUTH_BEACH.pier, ...SOUTH_BEACH.decks];
  for (const d of decks) {
    for (let i = 0; i < d.h * 2; i++) painted(slab(p, d.w - 0.04 + (rnd(i + d.c) - 0.5) * 0.14, 0.1, 0.46, i % 3 ? 'oak' : tone('oak', 'tan', 0.4), d.c + d.w / 2, -0.09, d.r + i * 0.5 + 0.25), 'planks');
    for (let z = d.r + (d.r < 20 ? 3 : 0.3); z <= d.r + d.h; z += Math.min(3, d.h - 0.6)) for (const x of [d.c + 0.12, d.c + d.w - 0.12]) {
      cyl(p, 0.13, 0.15, 2.6, 'walnut', x, -2.3, z, 6);
      cyl(p, 0.15, 0.15, 0.08, 'sand', x, 0.18, z, 6);
    }
  }
  // Lanterns on the way out, a shelter and a bench on the head.
  for (const [x, z] of [[10.15, 22.6], [12.85, 26.6], [10.15, 34], [7.3, 38.4], [15.7, 38.4]] as const) lanternPost(p, x, 0, z);
  const s = at(p, 8.2, 0, 40.6);
  for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9]] as const) cyl(s, 0.06, 0.06, 1.7, 'walnut', x, 0, z, 5);
  const top = slab(s, 2.2, 0.08, 1.2, 'red', 0, 1.7, -0.75);
  top.rotation.x = 0.2;
  slab(s, 1.6, 0.08, 0.4, 'tan', 0, 0.42, -0.6);
  for (const k of [-0.6, 0.6]) slab(s, 0.1, 0.42, 0.34, 'walnut', k, 0, -0.6);
  barrel(p, 15.2, 0, 41.3, 0.9);
  rowboat(p, 13.9, -0.35, 24.6, 1.45, 'navy');
  rowboat(p, 9.1, -0.35, 33.8, 1.7, 'crimson');
}

export function market(p: P, snow = false): void {
  // Nella's stall: a broad counter under a striped awning, shells and nets on show.
  const n = at(p, 27, 0, 7.5);
  painted(slab(n, 3.7, 0.86, 0.6, 'oak', 0, 0, 1.1), 'planks');
  slab(n, 3.9, 0.09, 0.78, 'tan', 0, 0.86, 1.1);
  painted(slab(n, 3.8, 2, 0.14, 'walnut', 0, 0, -1.35), 'planks');
  for (const x of [-1.85, 1.85]) for (const z of [-1.3, 1.45]) cyl(n, 0.07, 0.07, z < 0 ? 2.65 : 1.95, 'walnut', x, 0, z, 6);
  awning(n, 4.2, 3.2, 2.35, 0.15, 'red', 'cream');
  for (const [x, c] of [[-1.4, 'rose'], [-1, 'cream'], [-0.7, 'clay']] as const) painted(ball(n, 0.13, c, x, 1, 1.15, 1), 'none').scale.y = 0.6;
  slab(n, 0.5, 0.16, 0.36, 'walnut', 1.15, 0.95, 1.1);
  painted(slab(n, 0.42, 0.05, 0.28, 'sky', 1.15, 1.09, 1.1), 'none');
  for (const [x, y, c] of [[-1.2, 1.35, 'gold'], [-0.4, 1.4, 'red'], [0.5, 1.35, 'sky'], [1.3, 1.4, 'gold']] as const) painted(ball(n, 0.15, c, x, y, -1.2, 1), 'none');
  // The fish stall beside it: crates of ice and fish.
  const f = at(p, 20.5, 0, 7);
  painted(slab(f, 2.8, 0.7, 0.9, 'walnut', 0, 0, 0.4), 'planks');
  for (const k of [-0.9, 0, 0.9]) {
    slab(f, 0.8, 0.16, 0.8, 'tan', k, 0.7, 0.4);
    painted(slab(f, 0.7, 0.06, 0.7, 'white', k, 0.84, 0.4), 'none');
    for (const j of [-0.15, 0.15]) painted(ball(f, 0.13, k ? 'steel' : 'orange', k, 0.93, 0.4 + j, 1), 'none').scale.set(1.9, 0.5, 0.7);
  }
  for (const x of [-1.35, 1.35]) for (const z of [-0.8, 0.8]) cyl(f, 0.06, 0.06, z < 0 ? 2.3 : 1.85, 'walnut', x, 0, z, 6);
  awning(f, 3.2, 2.1, 2.05, 0.05, 'sky', 'cream');
  // Net rack and smoke hut.
  const r = at(p, 31.5, 0, 9.5);
  for (const z of [-1.3, 0, 1.3]) cyl(r, 0.06, 0.07, 1.7, 'walnut', 0, 0, z, 5);
  slab(r, 0.08, 0.08, 2.9, 'oak', 0, 1.62, 0);
  for (let i = 0; i < 9; i++) slab(r, 0.025, 1.15, 0.035, 'sand', 0, 0.45, -1.2 + i * 0.3);
  for (let i = 0; i < 4; i++) slab(r, 0.03, 0.035, 2.5, 'sand', 0, 0.5 + i * 0.3, 0);
  for (const z of [-0.9, 0.2, 1]) painted(ball(r, 0.12, 'orange', 0.05, 0.45, z, 1), 'none');
  const h = at(p, 35.5, 0, 7.5);
  painted(slab(h, 2.6, 1.7, 2.5, 'walnut', 0, 0, 0), 'planks');
  slab(h, 0.8, 1.3, 0.06, 'outline', 0, 0, 1.26);
  painted(slab(h, 0.7, 1.24, 0.08, 'oak', 0, 0, 1.28), 'planks');
  roof(h, 3, 1.05, 3, tone('clay', 'rust', 0.6), 1.65, 'walnut', snow);
  painted(slab(h, 0.5, 1.3, 0.5, 'steel', 0.8, 1.9, -0.4), 'stone');
  // Tables with stools round them, and flags from stall to stall.
  for (const [x, z] of [[23.4, 13.8], [30.3, 14.6]] as const) {
    cyl(p, 0.08, 0.13, 0.5, 'walnut', x, 0, z, 6);
    cyl(p, 0.52, 0.52, 0.08, 'tan', x, 0.5, z, 10);
    painted(cyl(p, 0.09, 0.08, 0.2, 'gold', x + 0.1, 0.58, z, 6), 'none');
    for (const a of [0.4, 2.5, 4.6]) cyl(p, 0.2, 0.17, 0.32, 'oak', x + Math.cos(a) * 0.85, 0, z + Math.sin(a) * 0.85, 7);
  }
  for (const [x, z] of [[18.6, 9.2], [24, 10.6], [31.5, 11.6], [38.4, 10.4]] as const) lanternPost(p, x, 0, z, 2.3);
  bunting(p, [18.6, 2.6, 9.2], [24, 2.6, 10.6], 10);
  bunting(p, [24, 2.6, 10.6], [31.5, 2.6, 11.6], 13);
  bunting(p, [31.5, 2.6, 11.6], [38.4, 2.6, 10.4], 12);
}

export function cove(p: P, snow: boolean): void {
  // The fire bowl with log seats, striped sun sails and mats: a place to sit.
  painted(cyl(p, 0.46, 0.36, 0.28, 'steel', 39.5, 0, 18.5, 9), 'stone');
  for (let i = 0; i < 6; i++) ball(p, 0.1, mat(i % 2 ? 'orange' : 'gold', 1.4), 39.5 + Math.sin(i * 2) * 0.2, 0.32, 18.5 + Math.cos(i * 2) * 0.2, 0);
  for (const [a, d] of [[0.6, 1.7], [2.7, 1.8], [4.9, 1.7]] as const) {
    const l = cyl(p, 0.2, 0.2, 1.4, 'oak', 0, 0, 0, 7);
    l.rotation.set(Math.PI / 2, 0, a + Math.PI / 2, 'YXZ');
    l.rotation.y = -a;
    l.position.set(39.5 + Math.cos(a) * d, 0.18, 18.5 + Math.sin(a) * d);
  }
  if (!snow) for (const [x, z, a, b] of [[34.6, 20.4, 'red', 'cream'], [44.2, 19.4, 'sky', 'cream'], [52.6, 18.2, 'gold', 'cream']] as const) {
    cyl(p, 0.05, 0.05, 2, 'walnut', x, 0, z, 5);
    for (let i = 0; i < 8; i++) {
      const w = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.5, 2, 1, true, (i * Math.PI) / 4, Math.PI / 4), mat(i % 2 ? b : a));
      w.position.set(x, 2.05, z);
      p.add(painted(w, 'none'));
    }
    painted(slab(p, 1.5, 0.03, 0.75, a, x + 0.95, 0.005, z + 0.6), 'none');
    painted(slab(p, 0.24, 0.035, 0.75, b, x + 0.6, 0.007, z + 0.6), 'none');
  }
  rowboat(p, 48, 0, 21, 0.35, 'crimson', true);
}

/** Slat fences that hold the dunes and driftwood the storms left: along the way up to the bell and above the pools. */
export function duneBits(p: P): void {
  const y = (x: number, z: number): number => beachSandHeight(x, z);
  for (const [x0, z0, x1, z1] of [[49, 13.6, 53.4, 15.4], [58.2, 13.6, 58, 9.6], [63.6, 13.4, 68.4, 14]] as const) {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.24);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t + Math.sin(t * 5) * 0.25];
      if (rnd(i + x0) < 0.1) continue;
      const s = slab(p, 0.1, 0.62 + rnd(i) * 0.2, 0.05, i % 3 ? 'tan' : tone('oak', 'silver', 0.35), x, y(x, z) - 0.05, z);
      s.rotation.set((rnd(i + 4) - 0.5) * 0.2, -Math.atan2(z1 - z0, x1 - x0), (rnd(i + 7) - 0.5) * 0.24);
    }
  }
  for (const [x, z, len, a] of [[30.6, 20.6, 2.2, 0.3], [54.6, 18.8, 2.6, -0.4], [69.6, 23.4, 1.9, 0.7], [59.4, 6.2, 1.6, 1.1], [23.4, 17.6, 1.8, 0.2]] as const) {
    const g = at(p, x, y(x, z), z, a);
    const l = cyl(g, 0.14, 0.2, len, tone('tan', 'silver', 0.35), 0, 0, 0, 7);
    l.rotation.z = Math.PI / 2 - 0.05;
    l.position.set(0, 0.14, 0);
    const twig = cyl(g, 0.05, 0.09, 0.8, tone('tan', 'silver', 0.35), 0, 0, 0, 5);
    twig.rotation.set(0.5, 0, 0.7);
    twig.position.set(len * 0.2, 0.42, 0.12);
  }
}

/** The bell on the highest dune: a frame, and once mended a brass bell in it. */
export function bellFrame(p: P, y: number): void {
  const g = at(p, SOUTH_BEACH.secrets.bell.x, y, SOUTH_BEACH.secrets.bell.y, 0.35);
  for (const k of [-0.5, 0.5]) cyl(g, 0.08, 0.1, 1.75, 'walnut', k, 0, 0, 6);
  slab(g, 1.4, 0.14, 0.18, 'oak', 0, 1.7, 0);
  const cap = cyl(g, 0.02, 0.95, 0.4, tone('navy', 'slate', 0.4), 0, 1.84, 0, 4);
  cap.rotation.y = Math.PI / 4;
  cap.scale.z = 0.6;
}

/** A curved row of ship's planks from (x0, z0) to (x1, z1), bowed out by `bow`, broken off at a ragged height. */
function hullSide(p: P, x0: number, z0: number, x1: number, z1: number, bow: number, h: number, seed: number): void {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.95);
  const pt = (t: number): [number, number] => [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t + Math.sin(t * Math.PI) * bow];
  for (let i = 0; i < n; i++) {
    const [a, b] = [pt(i / n), pt((i + 1) / n)];
    const yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const g = at(p, (a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, yaw);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.05;
    const rows = Math.max(1, Math.round((h + (rnd(seed + i) - 0.5) * 1.1) / 0.3));
    for (let r = 0; r < rows; r++) painted(slab(g, len, 0.27, 0.13, r === 3 ? tone('crimson', 'walnut', 0.45) : (r + i) % 3 ? 'walnut' : tone('walnut', 'oak', 0.4), 0, r * 0.3, (r * 0.05) * Math.sign(bow || 1)), 'planks');
    if (i % 2 === 0) {
      const rib = slab(g, 0.16, h + 0.75, 0.2, tone('oak', 'tan', 0.3), -len / 2, 0, -0.12 * Math.sign(bow || 1));
      rib.rotation.x = 0.1 * Math.sign(bow || 1);
    }
  }
}
export function wreck(p: P): void {
  hullSide(p, 74, 20.7, 82, 21, -0.35, 1.9, 3);
  hullSide(p, 75, 25.3, 80, 25.4, 0.25, 0.9, 20);
  hullSide(p, 82, 21, 81.4, 23, 0.1, 2.1, 31);
  // The stern board that slid into the sand, the figurehead's post and the broken mast with its torn sail.
  const bow = at(p, 82.1, 0, 21.4, 0.5);
  slab(bow, 0.3, 3, 0.3, 'walnut').rotation.z = -0.35;
  painted(ball(bow, 0.26, 'gold', 1.05, 2.95, 0, 1), 'none');
  const m = at(p, 72, 0, 26.5, 0.12);
  const spar = cyl(m, 0.14, 0.2, 5.4, 'oak', 0, 0, 0, 7);
  spar.rotation.z = Math.PI / 2 - 0.16;
  spar.position.set(0.4, 0.42, 0);
  slab(m, 0.12, 0.12, 2.6, 'oak', -0.9, 0.35, 0);
  const sail = painted(slab(m, 1.7, 0.05, 1.5, tone('cream', 'silver', 0.35), -0.4, 0.4, 0.75), 'none');
  sail.rotation.x = 0.3;
  // Loose planks and a deck floor half under the sand.
  for (let i = 0; i < 9; i++) painted(slab(p, 1.4 + rnd(i) * 1.2, 0.05, 0.26, i % 2 ? 'walnut' : 'oak', 75.6 + rnd(i + 3) * 4.2, 0.005, 21.9 + i * 0.36), 'planks').rotation.y = (rnd(i + 8) - 0.5) * 0.35;
  barrel(p, 82.8, 0, 24.4, 0.9);
  crate(p, 73.2, 0, 21.4, 0.55, 0.7);
}

export function tidePools(p: P): void {
  for (const s of SOUTH_BEACH.spots) if (s.kind === 'pool') {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      boulder(p, s.x + Math.cos(a) * 0.82, 0.02, s.y + Math.sin(a) * 0.82, 0.24 + rnd(i + s.x) * 0.13, i + s.x, i % 3 ? ROCK() : DARKROCK());
    }
    const w = painted(cyl(p, 0.72, 0.72, 0.03, tone('cyan', 'sky', 0.5), s.x, 0.06, s.y, 14), 'none');
    w.castShadow = false;
    painted(cyl(p, 0.42, 0.42, 0.03, tone('sky', 'navy', 0.25), s.x + 0.08, 0.066, s.y, 12), 'none').castShadow = false;
    for (let k = 0; k < 5; k++) {
      const arm = painted(slab(p, 0.19, 0.05, 0.075, 'orange', 0, 0, 0), 'none');
      const a = (k / 5) * Math.PI * 2;
      arm.position.set(s.x - 0.3 + Math.cos(a) * 0.09, 0.12, s.y + 0.24 + Math.sin(a) * 0.09);
      arm.rotation.y = -a;
    }
    painted(slab(p, 0.05, 0.02, 0.4, 'green', s.x + 0.35, 0.1, s.y - 0.3), 'none').rotation.y = 0.6;
  }
}

/** The rocks of the sea cave: the walls stay, the roof is its own group (it goes while you are inside). */
export function cave(p: P, roofGroup: P): void {
  const { cave: c } = SOUTH_BEACH;
  const mouth = Math.PI; // the bar comes in from the west
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    if (Math.abs(((a - mouth + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.5) continue;
    for (const [k, r] of [[1.22, 1], [1.6, 1.1]] as const) {
      const out = 0.75 + rnd(i * 3 + k) * 0.4;
      boulder(p, c.x + Math.cos(a) * (c.rx * k + 0.2), k > 1.4 ? -0.35 : 0.35, c.y + Math.sin(a) * (c.ry * k + 0.35), r * out, i * 7 + k * 3, i % 3 ? ROCK() : DARKROCK(), k > 1.4 ? 0.9 : 1.7);
    }
  }
  for (const [x, z, r, h] of [[89, 29.2, 2.1, 2.2], [90.8, 30.4, 1.9, 2.05], [89.6, 31.2, 1.7, 1.9], [88.2, 30.6, 1.35, 2.2], [88, 28.8, 1.3, 2.15], [91.2, 28.8, 1.5, 1.9]] as const) boulder(roofGroup, x, h, z, r, x * 3 + z, x > 90 ? DARKROCK() : ROCK(), 0.62);
  boulder(roofGroup, 89.8, 3.4, 29.8, 1.2, 77, tone('steel', 'green', 0.35), 0.6);
  // Inside: glowing shells on the wall, a few posts of an old landing stage.
  for (const [x, z, col] of [[91.4, 28.6, 'cyan'], [91.7, 30.8, 'orchid'], [88.8, 32, 'cyan'], [89.2, 27.6, 'gold']] as const) {
    for (let k = 0; k < 3; k++) cyl(p, 0.01, 0.1, 0.34 + k * 0.1, mat(col, 1.3), x + k * 0.16 - 0.16, 0.05, z + (k % 2) * 0.14, 5);
  }
}

/** The keeper's hut and his garden wall. */
export function keeperHut(p: P, snow = false): void {
  const h = at(p, 77.5, 0, 11.5);
  painted(slab(h, 2.8, 1.85, 2.7, PLASTER(), 0, 0, 0), 'plaster');
  painted(slab(h, 2.9, 0.35, 2.8, 'steel', 0, 0, 0), 'stone');
  roof(h, 3.2, 1.2, 3.2, tone('crimson', 'rust', 0.35), 1.8, PLASTER(), snow);
  painted(slab(h, 0.75, 1.35, 0.1, 'navy', 0.4, 0, 1.36), 'planks');
  slab(h, 0.5, 0.5, 0.06, LAMP(), -0.75, 0.85, 1.36);
  slab(h, 0.62, 0.08, 0.14, 'oak', -0.75, 0.78, 1.38);
  slab(h, 0.06, 0.5, 0.5, LAMP(), 1.4, 0.85, 0);
  painted(slab(h, 0.5, 1.2, 0.5, 'steel', -0.8, 2.1, -0.5), 'stone');
  barrel(p, 75.6, 0, 13.2, 0.85);
  slab(p, 1.4, 0.08, 0.4, 'tan', 79.2, 0.4, 13.4);
  for (const k of [-0.5, 0.5]) slab(p, 0.1, 0.4, 0.34, 'walnut', 79.2 + k, 0, 13.4);
}

const rad = (u: number): number => ((TOWER.footDeg - u) * Math.PI) / 180;
const STEPS = 30;
/** The stairs, landing, terrace and wall top of the lighthouse as one mesh: drawn, and tapped to walk on. */
export function towerWalk(): THREE.BufferGeometry {
  const { x, y: z } = SOUTH_BEACH.tower;
  const pos: number[] = [];
  const col: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], t: THREE.Color): void => {
    for (const v of [a, b, c, a, c, d]) {
      pos.push(v[0]!, v[1]!, v[2]!);
      col.push(t.r, t.g, t.b);
    }
  };
  const pt = (u: number, r: number, h: number): number[] => [x + Math.cos(rad(u)) * r, h, z + Math.sin(rad(u)) * r];
  const [top, dark, side, side2] = [shade('silver', 'white', 0.25), shade('silver', 'steel', 0.4), shade('steel', 'silver', 0.35), shade('steel', 'slate', 0.2)];
  const [r0, r1] = [TOWER.wall - 0.1, TOWER.stairs]; // the treads run a little into the drum: no slit along it
  const H = SOUTH_BEACH_TOWER_H;
  const span = (TOWER.climb1 - TOWER.climb0) / STEPS;
  for (let i = 0; i <= STEPS; i++) {
    const last = i === STEPS;
    const u0 = TOWER.climb0 + i * span;
    const u1 = last ? TOWER.land1 : u0 + span;
    const h = last ? H : (H * (i + 0.5)) / STEPS;
    const was = i === 0 ? 0 : (H * (i - 0.5)) / STEPS;
    for (let k = 0, n = last ? 4 : 1; k < n; k++) {
      const [a, b] = [u0 + ((u1 - u0) * k) / n, u0 + ((u1 - u0) * (k + 1)) / n];
      quad(pt(a, r0, h), pt(a, r1, h), pt(b, r1, h), pt(b, r0, h), i % 2 ? top : dark);
      quad(pt(a, r1, -0.4), pt(b, r1, -0.4), pt(b, r1, h), pt(a, r1, h), i % 2 ? side : side2);
      if (last && k === n - 1) quad(pt(b, r0, -0.4), pt(b, r0, h), pt(b, r1, h), pt(b, r1, -0.4), side);
    }
    quad(pt(u0, r0, was), pt(u0, r1, was), pt(u0, r1, h), pt(u0, r0, h), side);
  }
  // The terrace: flagstones in rings.
  for (let i = 0; i < 24; i++) for (const [a, b] of [[0, 1.3], [1.3, 2.5], [2.5, 3.5]] as const) {
    const [u0, u1] = [i * 15, (i + 1) * 15];
    quad(pt(u0, a, H), pt(u0, b, H), pt(u1, b, H), pt(u1, a, H), (i + Math.round(a)) % 2 ? shade('sand', 'cream', 0.4) : shade('sand', 'tan', 0.35));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
/** The low wall round the terrace (cells from the middle of the tower): its body, and the coping stones that lie over it. */
const PARAPET = { in: 2.86, out: TOWER.wall, mid: 3.18, top: 0.5, cap: 0.13, lip: 0.07 } as const;
/** The striped drum and the parapet on it as one closed shell: both turn on the same corners, so no block stands loose from its neighbour. */
export function towerWall(): THREE.BufferGeometry {
  const { x, y: z } = SOUTH_BEACH.tower;
  const H = SOUTH_BEACH_TOWER_H;
  const pos: number[] = [];
  const col: number[] = [];
  const [red, cream, stone] = [shade('red', 'red', 0), shade('cream', 'silver', 0.25), shade('silver', 'white', 0.2)];
  const pt = (u: number, r: number, h: number): THREE.Vector3 => new THREE.Vector3(x + Math.cos(rad(u)) * r, h, z + Math.sin(rad(u)) * r);
  /** One face, turned so that it looks toward `out`. */
  const face = (q: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3], out: THREE.Vector3, c: THREE.Color): void => {
    const n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0]));
    const [a, b, d, e] = n.dot(out) >= 0 ? q : [q[3], q[2], q[1], q[0]];
    for (const v of [a, b, d, a, d, e]) {
      pos.push(v.x, v.y, v.z);
      col.push(c.r, c.g, c.b);
    }
  };
  const up = new THREE.Vector3(0, 1, 0);
  // 24 blocks round the wall and 2 over the doorway, each of three flat sides; the drum below uses the very same corners.
  const from = TOWER.door1;
  const open = TOWER.door1 - TOWER.door0;
  const BLOCKS = 24;
  for (let i = 0; i < BLOCKS + 2; i++) {
    const door = i >= BLOCKS;
    const w = door ? open / 2 : (360 - open) / BLOCKS;
    const u0 = door ? from + 360 - open + (i - BLOCKS) * w : from + i * w;
    for (let k = 0; k < 3; k++) {
      const [a, b] = [u0 + (w * k) / 3, u0 + (w * (k + 1)) / 3];
      const out = pt((a + b) / 2, 1, 0).sub(pt(0, 0, 0));
      const back = out.clone().negate();
      for (let s = 0; s < 4; s++) face([pt(a, TOWER.wall, (s * H) / 4 - (s ? 0 : 0.4)), pt(b, TOWER.wall, (s * H) / 4 - (s ? 0 : 0.4)), pt(b, TOWER.wall, ((s + 1) * H) / 4), pt(a, TOWER.wall, ((s + 1) * H) / 4)], out, s % 2 ? cream : red);
      if (door) continue;
      const { in: ri, out: ro, top, cap, lip } = PARAPET;
      const c = i % 2 ? cream : red;
      const [t0, t1] = [H + top, H + top + cap];
      face([pt(a, ro, H), pt(b, ro, H), pt(b, ro, t0), pt(a, ro, t0)], out, c);
      face([pt(a, ri, H - 0.02), pt(b, ri, H - 0.02), pt(b, ri, t0), pt(a, ri, t0)], back, c);
      face([pt(a, ro + lip, t0), pt(b, ro + lip, t0), pt(b, ro + lip, t1), pt(a, ro + lip, t1)], out, stone);
      face([pt(a, ri - lip, t0), pt(b, ri - lip, t0), pt(b, ri - lip, t1), pt(a, ri - lip, t1)], back, stone);
      face([pt(a, ro, t0), pt(b, ro, t0), pt(b, ro + lip, t0), pt(a, ro + lip, t0)], up.clone().negate(), stone);
      face([pt(a, ri - lip, t0), pt(b, ri - lip, t0), pt(b, ri, t0), pt(a, ri, t0)], up.clone().negate(), stone);
      face([pt(a, ri - lip, t1), pt(b, ri - lip, t1), pt(b, ro + lip, t1), pt(a, ro + lip, t1)], up, stone);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
const white = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide });
export function lighthouse(p: P): void {
  const { x, y: z } = SOUTH_BEACH.tower;
  const H = SOUTH_BEACH_TOWER_H;
  const walk = painted(new THREE.Mesh(towerWalk(), white), 'stone');
  walk.castShadow = walk.receiveShadow = true;
  p.add(walk);
  const g = at(p, x, 0, z);
  const wall = painted(new THREE.Mesh(towerWall(), white), 'plaster');
  wall.castShadow = wall.receiveShadow = true;
  p.add(wall);
  // A square post on each end of the parapet: the way through from the landing.
  for (const u of [TOWER.door0, TOWER.door1]) {
    const post = painted(slab(g, 0.86, 0.86, 0.42, 'silver', Math.cos(rad(u)) * PARAPET.mid, H - 0.02, Math.sin(rad(u)) * PARAPET.mid), 'stone');
    post.rotation.y = -rad(u);
  }
  // The rope rail: a post on every tread, on along the landing and in to the parapet, so the drop is closed all round.
  const stops: [number, number, number][] = [];
  const span = (TOWER.climb1 - TOWER.climb0) / STEPS;
  for (let i = 0; i < STEPS; i++) stops.push([TOWER.climb0 + (i + 0.5) * span, 5.34, (H * (i + 0.5)) / STEPS]);
  for (const u of [290, 299, 308, 316.5, TOWER.land1 - 1.6]) stops.push([u, 5.34, H]);
  for (const r of [4.45, TOWER.wall + 0.1]) stops.push([TOWER.land1 - 1.6 * (5.34 / r), r, H]);
  const at3 = ([u, r, h]: [number, number, number], up: number): THREE.Vector3 => new THREE.Vector3(Math.cos(rad(u)) * r, h + up, Math.sin(rad(u)) * r);
  stops.forEach((s, i) => {
    const foot = at3(s, 0);
    cyl(g, 0.05, 0.05, 0.74, 'walnut', foot.x, foot.y - 0.02, foot.z, 5);
    const next = stops[i + 1];
    if (!next) return;
    const [a, b] = [at3(s, 0.6), at3(next, 0.6)];
    const rope = slab(g, 0.05, 0.05, a.distanceTo(b) + 0.03, 'sand');
    rope.position.copy(a).lerp(b, 0.5);
    rope.lookAt(rope.parent!.localToWorld(b.clone()));
  });
  // The lamp house on the terrace: a stone ring, four posts, a red cap with a gold ball. The lamp itself is beachScene3d's (it lights up).
  painted(cyl(g, 0.72, 0.8, 0.62, 'silver', 0, H, 0, 12), 'stone');
  for (const a of [0.8, 2.37, 3.94, 5.51]) cyl(g, 0.06, 0.06, 1.5, 'dusk', Math.cos(a) * 0.68, H + 0.6, Math.sin(a) * 0.68, 5);
  painted(cyl(g, 0.95, 0.95, 0.14, 'crimson', 0, H + 2.05, 0, 12), 'none');
  painted(cyl(g, 0.08, 0.98, 0.95, 'red', 0, H + 2.19, 0, 12), 'none');
  painted(ball(g, 0.16, 'gold', 0, H + 3.2, 0, 1), 'none');
  // Rocks at its foot, open at the stairs.
  for (let i = 0; i < 34; i++) {
    const u = 17 + (i / 33) * 312;
    boulder(g, Math.cos(rad(u)) * (6 + rnd(i) * 0.4), 0.05, Math.sin(rad(u)) * (6 + rnd(i) * 0.4), 0.66 + rnd(i + 40) * 0.26, i + 60, i % 3 ? ROCK() : DARKROCK());
  }
  for (const u of [-13, 13]) lanternPost(p, x + Math.cos(rad(u)) * 6.5, 0, z + Math.sin(rad(u)) * 6.5);
}
/** Every solid of the data has something standing on it: beachBudget.test.ts checks this list against it. */
export const BUILT: readonly BeachSolid['id'][] = ['boathouse', 'stall', 'fishstall', 'netrack', 'smokehut', 'quaycrates', 'crane', 'tidepost', 'fire', 'rowboat', 'bell', 'hullnorth', 'hullsouth', 'mast', 'bow', 'keeperhut'];
