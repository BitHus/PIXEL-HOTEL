// THE DOG (owner 26 Dec; sheet hond-abc, row A: an English cocker spaniel). Light honey-golden coat fading to cream on legs, chest and belly,
// a smooth crown, a long slender muzzle with a small freckled white patch low on its bridge, almond eyes, low-set narrow ears that hang in waves and
// widen downwards, a feathered tail and a dark teal harness with a chest strap and a ring.
// Two skins (on its feet, sitting) out of the same parts: change a part here and both follow. Front = +z, feet on y 0, units = blocks.
// Joints (animalHerd.ts): head = nod, flap = the ears swing, step = legs, tail = wag. Look only, no rules.
import * as THREE from 'three';
import { bean } from '../models/softBake.ts';
import { blend, Clay, type Joint, type Tone, toneOf, type V3 } from './clay.ts';

const HONEY = blend(blend(blend('tan', 'oak', 0.24), 'gold', 0.2), 'cream', 0.1);
const CREAM = blend('cream', 'tan', 0.22);
const EAR = blend(blend('tan', 'clay', 0.36), 'gold', 0.2);
const EAR_DEEP = blend(EAR, 'oak', 0.6);
const NOSE = blend('ink', 'slate', 0.18);
const EYE = blend('ink', 'walnut', 0.2);
const TEAL = blend('pine', 'forest', 0.35);
const RING = blend('silver', 'white', 0.3);

const step = (a: number, b: number, v: number): number => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** The coat by height: honey on top, cream toward the feet. */
const coatAt = (lo: number, hi: number) => (p: THREE.Vector3): Tone => blend(CREAM, HONEY, step(lo, hi, p.y));

interface Oval { at: V3; w: number; d: number }
/** Ovals (half width `w` along z, half depth `d` along x) joined into a hanging lock of hair. `fold` = how deep every other corner lies in
 *  (waves; more toward the end); `deep` colours those folds. The top stays open (it sits in the skin), the end closes in a point. */
function lock(rings: readonly Oval[], seg: number, tone: Tone, fold = 0, deep: Tone = tone): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const [hi, lo] = [toneOf(tone).toArray(), toneOf(deep).toArray()];
  rings.forEach((r, i) => {
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      const out = 1 + (k % 2 ? -fold : fold * 0.4) * Math.min(1, (i / (rings.length - 1)) * 1.6);
      pos.push(r.at[0] + Math.sin(a) * r.d * out, r.at[1] + (k % 2 ? 0.5 : 0) * fold * r.w, r.at[2] + Math.cos(a) * r.w * out);
      col.push(...(k % 2 ? lo : hi));
    }
  });
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < seg; k++) {
      const [a, b] = [i * seg + k, i * seg + ((k + 1) % seg)];
      idx.push(a, a + seg, b, b, a + seg, b + seg);
    }
  const end = rings[rings.length - 1]!;
  pos.push(end.at[0], end.at[1] - end.w * 0.4, end.at[2]);
  col.push(...hi);
  for (let k = 0; k < seg; k++) idx.push((rings.length - 1) * seg + k, rings.length * seg, (rings.length - 1) * seg + ((k + 1) % seg));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** One lock of feathering: a drop that hangs from its root and thins to a point. */
const drop = (w: number, h: number, d: number, c: Tone = CREAM): THREE.BufferGeometry => lock([{ at: [0, 0, 0], w: w * 0.8, d }, { at: [0, -h * 0.55, 0], w, d }, { at: [0, -h * 0.9, 0], w: w * 0.4, d: d * 0.5 }], 4, c);

/** The head's side line from the back of the skull to the lips, from its middle: [z, y, half width, half height]. */
const SKULL: readonly (readonly [number, number, number, number])[] = [
  [-0.088, -0.008, 0.026, 0.034], [-0.066, 0, 0.058, 0.062], [-0.022, 0.004, 0.075, 0.08], [0.028, 0, 0.072, 0.074], [0.066, -0.013, 0.055, 0.054],
  [0.1, -0.027, 0.043, 0.041], [0.14, -0.034, 0.042, 0.038], [0.172, -0.037, 0.035, 0.032], [0.186, -0.038, 0.016, 0.018],
];
const SKULL_SEG = 10;
/** The top of the head at (x, z) from its middle, on its flat faces: for what lies on the bridge. */
function bridge(x: number, z: number): number {
  const i = Math.max(1, SKULL.findIndex((r) => r[0] >= z));
  const [a, b] = [SKULL[i - 1]!, SKULL[i]!];
  const t = (z - a[0]) / (b[0] - a[0]);
  const [y, w, h] = [1, 2, 3].map((k) => a[k]! + (b[k]! - a[k]!) * t) as [number, number, number];
  const corner = (k: number): readonly [number, number] => [Math.sin(((k + 0.5) / SKULL_SEG) * Math.PI * 2) * w, Math.cos(((k + 0.5) / SKULL_SEG) * Math.PI * 2) * h];
  const [[x0, y0], [x1, y1]] = [corner(0), corner(1)];
  return y + y0 + (Math.max(0, Math.abs(x) - x0) / (x1 - x0)) * (y1 - y0);
}
function skull(): THREE.BufferGeometry {
  const seg = SKULL_SEG;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [z, y, w, h] of SKULL) for (let k = 0; k < seg; k++) {
    const a = ((k + 0.5) / seg) * Math.PI * 2;
    pos.push(Math.sin(a) * w, y + Math.cos(a) * h, z);
  }
  const n = SKULL.length;
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < seg; k++) {
    const [a, b] = [i * seg + k, i * seg + ((k + 1) % seg)];
    idx.push(a, a + seg, b, b, a + seg, b + seg);
  }
  const [back, end] = [SKULL[0]!, SKULL[n - 1]!];
  pos.push(0, end[1], end[0] + 0.003, 0, back[1], back[0] - 0.006);
  for (let k = 0; k < seg; k++) idx.push((n - 1) * seg + k, n * seg, (n - 1) * seg + ((k + 1) % seg), k, (k + 1) % seg, n * seg + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** A flat ragged spot lying on the bridge. */
function spot(x: number, z: number, r: number, n: number): THREE.BufferGeometry {
  const at = (px: number, pz: number): number[] => [px, bridge(px, pz) + 0.0025, pz];
  const pos = at(x, z);
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = r * (n > 5 && i % 2 ? 0.7 : 1);
    pos.push(...at(x + Math.sin(a) * k, z + Math.cos(a) * k * 1.3));
    idx.push(0, 1 + i, 1 + ((i + 1) % n));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The head round its middle `o`; `hinge` = where the neck nods. Everything nods along and the ears also swing. */
function head(c: Clay, o: V3, hinge: V3): Joint {
  const joint: Joint = { kind: 'head', at: hinge, w: 1 };
  const [, y, z] = o;
  c.bead(skull(), (p) => blend(HONEY, CREAM, 0.55 * step(z + 0.06, z + 0.13, p.z) * step(y - 0.02, y - 0.055, p.y)), o, { joint });
  c.bead(bean(0.0265, 0.02, 0.019, 6, 4), NOSE, [0, y - 0.018, z + 0.184], { joint });
  // Almond eyes, each under a soft lid that drops outward: a gentle look.
  c.bead(bean(0.0175, 0.0175, 0.0095, 7, 4), EYE, [0.0445, y + 0.012, z + 0.062], { rot: [-0.15, 0.62, 0], joint, pair: true });
  c.bead(bean(0.0055, 0.0055, 0.003, 4, 2), 'white', [0.0425, y + 0.0185, z + 0.073], { rot: [0, 0.5, 0], joint, pair: true });
  c.bead(bean(0.019, 0.009, 0.012, 5, 3), HONEY, [0.038, y + 0.037, z + 0.056], { rot: [0.3, 0.5, -0.4], joint, pair: true });
  // The small freckled white patch, low on the bridge.
  c.bead(spot(0, 0.128, 0.02, 9), 'white', o, { joint });
  for (const [x, dz, r] of [[0.024, 0.118, 0.006], [-0.022, 0.108, 0.006], [0.01, 0.092, 0.007], [-0.012, 0.084, 0.005]] as const) c.bead(spot(x, dz, r, 4), 'white', o, { joint });
  // The ears: set low (level with the eyes), narrow at the root, wide and wavy at the bottom.
  const e = (dy: number, x: number, dz: number, w: number, d: number): Oval => ({ at: [x, dy, dz], w, d });
  const ear = lock([
    e(0.02, -0.022, 0, 0.02, 0.014), e(-0.02, 0.004, 0.004, 0.034, 0.024), e(-0.075, 0.014, -0.007, 0.041, 0.032), e(-0.13, 0.026, 0.008, 0.052, 0.042),
    e(-0.185, 0.028, -0.006, 0.062, 0.05), e(-0.232, 0.022, 0.003, 0.04, 0.034),
  ], 8, EAR, 0.22, EAR_DEEP);
  const root: V3 = [0.068, y + 0.016, z - 0.018];
  c.bead(ear, null, root, { rot: [0.05, 0.15, 0], joint: { kind: 'ear', at: hinge, w: 0 }, pair: true });
  c.hang('ear', root[1], 0.24);
  return joint;
}

/** A leg with feathering behind and a round paw with three toes. */
function leg(c: Clay, x: number, z: number, top: number, r0: number, r1: number, w: number, fringe: number): void {
  const j: Joint = { kind: 'leg', at: [Math.abs(x), top, z], w };
  const s = Math.sign(x);
  const J: Joint = { ...j, at: [x, top, z] };
  const line = [[r1, 0.025], [r1 * 1.12, top * 0.42], [r0, top * 0.85], [r0 * 0.55, top + r0 * 0.9]] as const;
  c.bead(new THREE.LatheGeometry(line.map(([a, b]) => new THREE.Vector2(a, b)), 6), coatAt(top * 0.3, top * 1.15), [x, 0, z], { joint: J });
  c.bead(paw(), CREAM, [x, 0.026, z + 0.018], { joint: J });
  if (fringe > 0) {
    c.bead(drop(0.04, fringe, 0.026), coatAt(top * 0.35, top * 1.2), [x + s * 0.004, top * 0.9, z - r0 * 0.7], { rot: [0.14, 0, 0], joint: J });
  }
}
function paw(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 7, 4);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    const toe = z > 0 ? 1 + 0.1 * Math.cos(Math.atan2(x, z) * 5) : 1;
    p.setXYZ(i, x * 0.041 * toe, p.getY(i) * 0.027, z * 0.05 * toe);
  }
  g.computeVertexNormals();
  return g;
}

/** The harness: a neck strap from the withers to the breast, a chest strap down between the legs, and the ring where they meet. */
function harness(c: Clay, neck: V3, lean: number, chestFrom: number, chestTo: number): void {
  c.band(neck, lean, 0.034, 0.012, TEAL, 16);
  c.strap(chestFrom, chestTo, neck[2] - 0.02, 0.03, 0.012, TEAL, 4);
  const at = c.front(chestFrom, neck[2] - 0.02);
  c.bead(new THREE.TorusGeometry(0.0195, 0.006, 3, 8), RING, [0, chestFrom - 0.012, at + 0.02], { rot: [-0.15, 0, 0] });
}

/** The skin's colours: honey above, cream below, a pale throat under the head (its middle at y, z). */
const paintCoat = (lo: number, hi: number, y: number, z: number) => {
  const cream = toneOf(CREAM);
  const pale = blend('white', 'cream', 0.35);
  return (p: THREE.Vector3, n: THREE.Vector3, col: THREE.Color): void => {
    col.lerp(cream, (1 - step(lo, hi, p.y)) * 0.9);
    // The pale throat and the light under the jaw.
    if (n.z > 0.1 && p.y < y - 0.055) col.lerp(pale, 0.75 * step(0.075, 0.015, Math.abs(p.x)) * step(z - 0.14, z - 0.04, p.z) * step(lo, hi, p.y));
  };
};

export function buildDog(): THREE.BufferGeometry {
  const hinge: V3 = [0, 0.38, 0.19];
  const o: V3 = [0, 0.53, 0.25];
  const c = new Clay(0.0715, 0.05)
    .limb([0, 0.292, 0.13], [0, 0.302, -0.15], 0.107, 0.094, HONEY)
    .blob([0, 0.285, 0.165], [0.09, 0.1, 0.075], HONEY)
    .limb([0, 0.34, 0.15], [0, 0.47, 0.225], 0.082, 0.062, HONEY);
  const h = head(c, o, hinge);
  c.joints((p) => {
    const w = step(0.37, 0.46, p.y) * step(0.08, 0.15, p.z);
    return w > 0.01 ? { ...h, w } : null;
  }).paint(paintCoat(0.17, 0.29, o[1], o[2]));
  leg(c, 0.058, 0.155, 0.235, 0.05, 0.036, 1, 0.15);
  leg(c, -0.058, 0.155, 0.235, 0.05, 0.036, -1, 0.15);
  leg(c, 0.06, -0.175, 0.24, 0.062, 0.035, -1, 0.14);
  leg(c, -0.06, -0.175, 0.24, 0.062, 0.035, 1, 0.14);
  // The belly's fringe: ONE low curtain of hair along the keel, longest at the chest (loose tufts in a row read as something else).
  c.bead(lock([{ at: [0, 0.03, 0], w: 0.13, d: 0.05 }, { at: [0, -0.02, 0.005], w: 0.125, d: 0.04 }, { at: [0, -0.06, 0.03], w: 0.075, d: 0.018 }], 8, CREAM), CREAM, [0, 0.225, 0], {});
  // The tail hangs back in a feathered curve.
  const T = (y: number, z: number, w: number, d: number): Oval => ({ at: [0, y, z], w, d });
  const tail = lock([T(0.02, 0.03, 0.02, 0.02), T(-0.015, -0.03, 0.028, 0.024), T(-0.07, -0.075, 0.042, 0.028), T(-0.14, -0.12, 0.052, 0.03), T(-0.19, -0.16, 0.028, 0.018)], 6, HONEY, 0.12);
  c.bead(tail, coatAt(0.14, 0.33), [0, 0.345, -0.222], { joint: { kind: 'tail', at: [0, 0.34, -0.2], w: 1 } });
  harness(c, [0, 0.345, 0.17], 0.95, 0.275, 0.2);
  return c.build(1, 0.92);
}

export function buildDogSit(): THREE.BufferGeometry {
  const hinge: V3 = [0, 0.37, 0.05];
  const o: V3 = [0, 0.525, 0.1];
  const c = new Clay(0.0715, 0.05)
    .limb([0, 0.115, -0.105], [0, 0.31, 0.015], 0.112, 0.098, HONEY)
    .pair([0.098, 0.095, -0.055], [0.06, 0.088, 0.112], HONEY)
    .limb([0, 0.33, 0.02], [0, 0.465, 0.075], 0.084, 0.062, HONEY);
  const h = head(c, o, hinge);
  c.joints((p) => {
    const w = step(0.36, 0.45, p.y);
    return w > 0.01 ? { ...h, w } : null;
  }).paint(paintCoat(0.04, 0.2, o[1], o[2]));
  leg(c, 0.056, 0.085, 0.25, 0.05, 0.038, 0, 0.16);
  leg(c, -0.056, 0.085, 0.25, 0.05, 0.038, 0, 0.16);
  c.bead(paw(), CREAM, [0.12, 0.026, 0.05], { rot: [0, 0.25, 0], pair: true });
  c.bead(drop(0.045, 0.1, 0.02), CREAM, [0.132, 0.125, -0.115], { rot: [0.1, 0, 0.1], pair: true });
  // The tail lies on the ground behind it, a little to one side.
  const tail = lock([{ at: [0, 0.03, 0], w: 0.02, d: 0.02 }, { at: [0, -0.03, 0.002], w: 0.026, d: 0.03 }, { at: [0, -0.09, 0.004], w: 0.028, d: 0.045 }, { at: [0, -0.16, 0.002], w: 0.02, d: 0.03 }], 6, HONEY, 0.12);
  c.bead(tail.rotateX(Math.PI / 2), blend(HONEY, CREAM, 0.45), [0, 0.034, -0.2], { rot: [0, 0.45, 0], joint: { kind: 'tail', at: [0, 0.034, -0.18], w: 1 } });
  harness(c, [0, 0.355, 0.045], 0.8, 0.27, 0.15);
  return c.build(1, 0.92);
}
