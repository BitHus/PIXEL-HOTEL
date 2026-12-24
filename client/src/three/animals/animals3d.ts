// THE ORDINARY ANIMALS (24 Dec, after the animals sheet): rabbit, frog, song bird, crow, pigeon, gull, duck, duckling, goose, crab, dog (on
// its feet and sitting), goat, horse, donkey, turtle, seal and the cat curled up. Each is ONE rounded skin (clay.ts) with a few beads (eyes,
// beak, ears), front = +z, feet on y 0 (the ducks and the goose: the WATERLINE is y 0 and the feet hang DUCK_LEGS below it), units = blocks.
// The rare critters (realm/rareCritterModel.ts), the tavern cat and Quill the guide frog are their own models. No rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyCatPose, buildCat } from '../cat/catModel.ts';
import { bean } from '../models/softBake.ts';
import { lighten } from './lighten.ts';
import { blend, Clay, type Joint, setJoint, type Tone, toneOf, type V3 } from './clay.ts';

export type AnimalKind =
  | 'rabbit' | 'frog' | 'bird' | 'crow' | 'pigeon' | 'gull' | 'duck' | 'duckling' | 'goose' | 'crab'
  | 'dog' | 'dog_sit' | 'cat_curl' | 'goat' | 'horse' | 'donkey' | 'turtle' | 'seal';

/** How far a water bird's feet hang under the waterline (blocks): on land it stands this much higher. */
export const DUCK_LEGS = { duck: 0.115, duckling: 0.055, goose: 0.16 } as const;

const INK = blend('ink', 'walnut', 0.2);
// COLOUR (owner 24 Dec): no warm cast baked in. White is white, greys are cool, every brown is its own brown; the game's light brings the warmth.
const PALE = blend('white', 'silver', 0.15);
const YOLK = blend('orange', 'gold', 0.35);
const step = (a: number, b: number, v: number): number => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Two ink eyes, each with one white glint up on the lit side. `out` = how far they look sideways (radians). */
function eyes(c: Clay, at: V3, r: number, out: number, joint?: Joint): void {
  c.bead(bean(r * 0.86, r, r * 0.6, 6, 5), INK, at, { rot: [0, out, 0], joint, pair: true });
  const f = r * 0.62;
  c.bead(bean(r * 0.34, r * 0.34, r * 0.2, 4, 2), 'white', [at[0] + Math.sin(out) * f - r * 0.12, at[1] + r * 0.42, at[2] + Math.cos(out) * f], { rot: [0, out, 0], joint, pair: true });
}

/** A folded wing lying along the side: round at the shoulder, thin toward the back, the tip a little up. */
function wing(len: number, tall: number, thick: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 6, 5).rotateX(Math.PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const k = 1 - 0.72 * step(0.2, -1, z);
    p.setXYZ(i, p.getX(i) * k * thick, (p.getY(i) * k + 0.45 * step(0.1, -1, z)) * tall, z * len);
  }
  g.computeVertexNormals();
  return g.translate(0, -tall * 0.75, -len * 0.35);
}

/** An ear or a leaf shape: a flat bean, its foot at the origin, pointing up. */
const ear = (w: number, h: number, d: number): THREE.BufferGeometry => bean(w, h, d, 6, 6).translate(0, h * 0.86, 0);

/** A round tube through points, thick r0 at the first and r1 at the last, both ends closed. */
function tube(at: readonly V3[], r0: number, r1: number, seg: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(at.map((p) => new THREE.Vector3(...p)));
  const n = (at.length - 1) * 2;
  const g = new THREE.TubeGeometry(curve, n, 1, seg, false);
  const p = g.getAttribute('position');
  const mid = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    curve.getPointAt(i / n, mid);
    // The two end rings close to a point.
    const r = i === 0 || i === n ? 0.05 * r1 : r0 + ((r1 - r0) * i) / n;
    for (let k = 0; k <= seg; k++) {
      const j = i * (seg + 1) + k;
      v.fromBufferAttribute(p, j).sub(mid).setLength(r).add(mid);
      p.setXYZ(j, v.x, v.y, v.z);
    }
  }
  return g;
}

interface BirdLook {
  /** The skin's lumps, drawn from these numbers. */
  body: { at: V3; r: V3; c: Tone };
  belly: Tone;
  breast?: Tone;
  neck: { from: V3; to: V3; r0: number; r1: number; c: Tone };
  head: { at: V3; r: V3; c: Tone };
  tail: { at: V3; r: V3; c: Tone; up: number };
  wing: { at: V3; len: number; tall: number; c: Tone; tip: Tone };
  beak: { w: number; h: number; len: number; c: Tone; y?: number; flat?: boolean };
  eye: number;
  leg: { x: number; z: number; foot: number; r: number; c: Tone; h: number };
  cell: number;
  collar?: Tone;
}

function bird(b: BirdLook): Clay {
  const c = new Clay(b.cell, b.head.r[1] * 0.55);
  const [, by, bz] = b.body.at;
  c.blob(b.body.at, b.body.r, b.body.c)
    .limb(b.neck.from, b.neck.to, b.neck.r0, b.neck.r1, b.neck.c)
    .blob(b.head.at, b.head.r, b.head.c);
  // The tail: a flat fan, its root deep in the rump.
  c.bead(bean(b.tail.r[0], b.tail.r[1], b.tail.r[2] * 1.5, 6, 5), b.tail.c, [b.tail.at[0], b.tail.at[1], b.tail.at[2] + b.tail.r[2] * 0.3], { rot: [b.tail.up, 0, 0] });
  if (b.breast) c.blob([0, by + b.body.r[1] * 0.12, bz + b.body.r[2] * 0.55], [b.body.r[0] * 0.82, b.body.r[1] * 0.82, b.body.r[2] * 0.55], b.breast);
  const hinge: V3 = [0, b.neck.from[1], b.neck.from[2]];
  const head: Joint = { kind: 'head', at: hinge, w: 1 };
  c.joints((p) => {
    const w = step(b.neck.from[1] - b.neck.r0 * 0.2, b.neck.to[1], p.y) * step(bz - b.body.r[2] * 0.35, bz + b.body.r[2] * 0.3, p.z);
    return w > 0.01 ? { ...head, w } : null;
  });
  const belly = toneOf(b.belly);
  c.paint((p, n, col) => void col.lerp(belly, step(-0.15, -0.75, n.y) * step(by + b.body.r[1] * 0.4, by - b.body.r[1] * 0.5, p.y)));
  const [hx, hy, hz] = b.head.r;
  const [, ey, ez] = b.head.at;
  eyes(c, [hx * 0.7, ey + hy * 0.16, ez + hz * 0.6], b.eye * 1.12, 0.8, head);
  const beak = new THREE.SphereGeometry(1, 6, 5).rotateX(Math.PI / 2);
  const bp = beak.getAttribute('position');
  for (let i = 0; i < bp.count; i++) {
    const k = b.beak.flat ? 1 - 0.18 * step(-0.2, 0.3, bp.getZ(i)) + 0.12 * step(0.3, 0.7, bp.getZ(i)) : 1 - 0.55 * step(-0.2, 0.9, bp.getZ(i));
    bp.setXYZ(i, bp.getX(i) * k * b.beak.w, bp.getY(i) * k * b.beak.h - (b.beak.flat ? 0 : b.beak.h * 0.35 * step(0, 1, bp.getZ(i))), bp.getZ(i) * b.beak.len);
  }
  beak.computeVertexNormals();
  c.bead(beak, b.beak.c, [0, ey - hy * 0.12 + (b.beak.y ?? 0), ez + hz * 0.92], { joint: head });
  const tipAt = b.wing.len * -0.75;
  c.bead(wing(b.wing.len, b.wing.tall, b.wing.tall * 0.42), (p) => blend(b.wing.c, b.wing.tip, step(tipAt * 0.35, tipAt, p.z - b.wing.at[2])), b.wing.at, { rot: [0, 0.1, 0.14], joint: { kind: 'wing', at: [b.wing.at[0], b.wing.at[1], b.wing.at[2]], w: 1 }, pair: true });
  for (const s of [-1, 1]) {
    const j: Joint = { kind: 'leg', at: [s * b.leg.x, b.leg.h, b.leg.z], w: s };
    c.bead(new THREE.CylinderGeometry(b.leg.r * 1.25, b.leg.r, b.leg.h, 5, 1, true), b.leg.c, [s * b.leg.x, b.leg.h * 0.5, b.leg.z], { joint: j });
    c.bead(bean(b.leg.foot * 0.68, b.leg.foot * 0.3, b.leg.foot, 6, 3), b.leg.c, [s * b.leg.x, b.leg.foot * 0.28, b.leg.z + b.leg.foot * 0.45], { rot: [0, s * 0.18, 0], joint: j });
  }
  if (b.collar) c.bead(new THREE.TorusGeometry(b.neck.r1 * 1.34, b.neck.r1 * 0.26, 5, 11).rotateX(Math.PI / 2 + 0.2), b.collar, [0, b.neck.from[1] * 0.35 + b.neck.to[1] * 0.65, b.neck.from[2] * 0.35 + b.neck.to[2] * 0.65], { joint: { ...head, w: 0.5 } });
  return c;
}

/** A water bird: built standing on y 0, then let down so the waterline is y 0. */
const afloat = (g: THREE.BufferGeometry, legs: number): THREE.BufferGeometry => {
  g.translate(0, -legs, 0);
  const pv = g.getAttribute('aPivot');
  for (let i = 0; i < pv.count; i++) pv.setY(i, pv.getY(i) - legs);
  return g;
};

const DOWN = blend('silver', 'cream', 0.3);
const duck = (): THREE.BufferGeometry => afloat(bird({
  body: { at: [0, 0.2, -0.03], r: [0.15, 0.135, 0.2], c: DOWN }, belly: PALE, breast: blend('walnut', 'oak', 0.3),
  neck: { from: [0, 0.27, 0.09], to: [0, 0.38, 0.115], r0: 0.07, r1: 0.056, c: 'forest' },
  head: { at: [0, 0.445, 0.13], r: [0.108, 0.103, 0.106], c: blend('forest', 'green', 0.35) },
  tail: { at: [0, 0.243, -0.2], r: [0.07, 0.048, 0.085], c: DOWN, up: 0.55 },
  wing: { at: [0.128, 0.275, 0.03], len: 0.17, tall: 0.085, c: blend('steel', 'cream', 0.3), tip: blend('slate', 'walnut', 0.45) },
  beak: { w: 0.05, h: 0.022, len: 0.072, c: YOLK, flat: true },
  eye: 0.02, leg: { x: 0.062, z: 0.0, foot: 0.055, r: 0.016, c: 'orange', h: 0.1 }, cell: 0.063, collar: PALE,
}).build(), DUCK_LEGS.duck);

const duckling = (): THREE.BufferGeometry => afloat(bird({
  body: { at: [0, 0.105, -0.012], r: [0.082, 0.072, 0.095], c: blend('gold', 'butter', 0.35) }, belly: 'butter',
  neck: { from: [0, 0.14, 0.03], to: [0, 0.185, 0.04], r0: 0.05, r1: 0.05, c: blend('gold', 'butter', 0.35) },
  head: { at: [0, 0.21, 0.042], r: [0.07, 0.066, 0.068], c: blend('gold', 'butter', 0.5) },
  tail: { at: [0, 0.135, -0.1], r: [0.036, 0.026, 0.034], c: blend('gold', 'butter', 0.35), up: 0.6 },
  wing: { at: [0.07, 0.145, 0.015], len: 0.07, tall: 0.042, c: blend('gold', 'butter', 0.15), tip: 'gold' },
  beak: { w: 0.032, h: 0.014, len: 0.036, c: 'orange', flat: true },
  eye: 0.0135, leg: { x: 0.034, z: 0.0, foot: 0.032, r: 0.01, c: 'orange', h: 0.05 }, cell: 0.038,
}).build(), DUCK_LEGS.duckling);

/** The white goose: far off on the park's lake seen from the square, so few triangles. */
const goose = (): THREE.BufferGeometry => afloat(bird({
  body: { at: [0, 0.26, -0.03], r: [0.17, 0.15, 0.24], c: PALE }, belly: 'white',
  neck: { from: [0, 0.34, 0.13], to: [0, 0.6, 0.15], r0: 0.085, r1: 0.05, c: PALE },
  head: { at: [0, 0.64, 0.17], r: [0.088, 0.083, 0.1], c: 'white' },
  tail: { at: [0, 0.32, -0.27], r: [0.07, 0.035, 0.09], c: PALE, up: 0.5 },
  wing: { at: [0.145, 0.35, 0.03], len: 0.2, tall: 0.1, c: blend('white', 'silver', 0.45), tip: 'silver' },
  beak: { w: 0.036, h: 0.026, len: 0.075, c: YOLK },
  eye: 0.018, leg: { x: 0.07, z: 0, foot: 0.06, r: 0.018, c: 'orange', h: 0.12 }, cell: 0.085,
}).build(), DUCK_LEGS.goose);

/** The songbird's back: a cool umber. */
const UMBER = blend(blend('oak', 'walnut', 0.45), 'forest', 0.25);
const songbird = (): THREE.BufferGeometry => bird({
  body: { at: [0, 0.1, -0.008], r: [0.07, 0.066, 0.086], c: UMBER }, belly: PALE, breast: 'orange',
  neck: { from: [0, 0.13, 0.035], to: [0, 0.165, 0.045], r0: 0.048, r1: 0.046, c: 'orange' },
  head: { at: [0, 0.183, 0.045], r: [0.06, 0.056, 0.058], c: UMBER },
  tail: { at: [0, 0.118, -0.115], r: [0.026, 0.014, 0.055], c: 'walnut', up: 0.3 },
  wing: { at: [0.06, 0.14, 0.018], len: 0.078, tall: 0.042, c: blend(UMBER, 'walnut', 0.45), tip: 'walnut' },
  beak: { w: 0.014, h: 0.014, len: 0.024, c: 'gold' },
  eye: 0.0125, leg: { x: 0.026, z: 0.0, foot: 0.022, r: 0.006, c: blend('slate', 'walnut', 0.4), h: 0.045 }, cell: 0.034,
}).build();

const BLACK = blend('ink', 'slate', 0.3);
const crow = (): THREE.BufferGeometry => bird({
  body: { at: [0, 0.145, -0.012], r: [0.088, 0.084, 0.125], c: BLACK }, belly: blend('ink', 'slate', 0.45),
  neck: { from: [0, 0.19, 0.06], to: [0, 0.24, 0.085], r0: 0.06, r1: 0.056, c: BLACK },
  head: { at: [0, 0.265, 0.092], r: [0.066, 0.063, 0.068], c: blend('ink', 'slate', 0.36) },
  tail: { at: [0, 0.155, -0.165], r: [0.042, 0.016, 0.085], c: BLACK, up: 0.22 },
  wing: { at: [0.076, 0.2, 0.03], len: 0.12, tall: 0.058, c: blend('night', 'slate', 0.5), tip: BLACK },
  beak: { w: 0.02, h: 0.02, len: 0.05, c: YOLK },
  eye: 0.015, leg: { x: 0.036, z: 0.0, foot: 0.032, r: 0.0085, c: 'slate', h: 0.075 }, cell: 0.045,
}).build();

const pigeon = (): THREE.BufferGeometry => bird({
  body: { at: [0, 0.125, -0.01], r: [0.085, 0.078, 0.118], c: blend('silver', 'steel', 0.4) }, belly: 'silver', breast: blend('steel', 'orchid', 0.28),
  neck: { from: [0, 0.165, 0.06], to: [0, 0.215, 0.08], r0: 0.055, r1: 0.046, c: blend(blend('forest', 'sky', 0.4), 'steel', 0.35) },
  head: { at: [0, 0.243, 0.085], r: [0.053, 0.051, 0.055], c: blend('steel', 'slate', 0.45) },
  tail: { at: [0, 0.13, -0.15], r: [0.042, 0.015, 0.07], c: blend('steel', 'slate', 0.5), up: 0.15 },
  wing: { at: [0.074, 0.18, 0.025], len: 0.11, tall: 0.054, c: blend('silver', 'white', 0.2), tip: 'slate' },
  beak: { w: 0.013, h: 0.013, len: 0.026, c: blend('silver', 'rose', 0.35) },
  eye: 0.0125, leg: { x: 0.034, z: 0.0, foot: 0.028, r: 0.0085, c: 'rose', h: 0.06 }, cell: 0.043,
}).build();

const gull = (): THREE.BufferGeometry => bird({
  body: { at: [0, 0.2, -0.015], r: [0.105, 0.1, 0.17], c: 'white' }, belly: 'white',
  neck: { from: [0, 0.255, 0.09], to: [0, 0.315, 0.12], r0: 0.07, r1: 0.062, c: 'white' },
  head: { at: [0, 0.345, 0.128], r: [0.072, 0.069, 0.076], c: 'white' },
  tail: { at: [0, 0.225, -0.215], r: [0.05, 0.018, 0.08], c: 'white', up: 0.18 },
  wing: { at: [0.092, 0.27, 0.04], len: 0.17, tall: 0.072, c: 'silver', tip: 'slate' },
  beak: { w: 0.02, h: 0.02, len: 0.055, c: YOLK },
  eye: 0.016, leg: { x: 0.042, z: 0.0, foot: 0.042, r: 0.013, c: 'orange', h: 0.11 }, cell: 0.053,
}).build();

function rabbit(): THREE.BufferGeometry {
  // Sitting up: a pear body on round haunches, a pale chest, a big head, long ears with rose insides, a cotton tail.
  const fur = blend(blend('oak', 'sand', 0.4), 'forest', 0.14); // light hazel
  const hinge: V3 = [0, 0.2, 0.03];
  const head: Joint = { kind: 'head', at: hinge, w: 1 };
  const c = new Clay(0.053, 0.042)
    .blob([0, 0.105, -0.035], [0.098, 0.1, 0.115], fur)
    .pair([0.075, 0.07, -0.045], [0.05, 0.064, 0.082], fur)
    .blob([0, 0.155, 0.045], [0.062, 0.075, 0.05], PALE)
    .blob([0, 0.27, 0.06], [0.088, 0.08, 0.084], fur)
    .blob([0, 0.243, 0.128], [0.042, 0.032, 0.03], PALE)
    .limbs([0.036, 0.11, 0.07], [0.04, 0.024, 0.088], 0.024, 0.024, PALE)
    .joints((p) => (p.y > 0.17 ? { ...head, w: step(0.17, 0.225, p.y) } : null));
  c.bead(bean(0.045, 0.031, 0.03, 7, 5), PALE, [0, 0.243, 0.128], { joint: head });
  c.bead(bean(0.03, 0.02, 0.055, 7, 4), PALE, [0.074, 0.019, 0.045], { rot: [0, 0.15, 0], pair: true });
  c.bead(ear(0.03, 0.086, 0.017), fur, [0.04, 0.325, 0.045], { rot: [-0.16, 0, -0.2], joint: head, pair: true });
  c.bead(ear(0.018, 0.066, 0.008), 'rose', [0.041, 0.336, 0.058], { rot: [-0.16, 0, -0.2], joint: head, pair: true });
  c.bead(bean(0.014, 0.01, 0.009, 6, 4), blend('rose', 'red', 0.3), [0, 0.26, 0.157], { joint: head });
  c.bead(bean(0.042, 0.042, 0.038, 7, 5), 'white', [0, 0.085, -0.155]);
  eyes(c, [0.05, 0.287, 0.122], 0.0195, 0.5, head);
  return c.build();
}

function frog(): THREE.BufferGeometry {
  // A squat green frog: a wide head on a round back, two eye domes, a pale throat and belly, folded hind legs, front legs set wide.
  const skin = blend('green', 'lime', 0.65);
  const back = blend('green', 'forest', 0.25);
  const at: V3 = [0, 0.09, 0];
  const c = new Clay(0.04, 0.03)
    .blob([0, 0.078, -0.03], [0.08, 0.068, 0.088], skin, [-0.35, 0, 0])
    .blob([0, 0.118, 0.045], [0.084, 0.044, 0.062], skin)
    .pair([0.044, 0.158, 0.045], [0.031, 0.031, 0.031], skin)
    .pair([0.083, 0.05, -0.045], [0.03, 0.042, 0.06], skin, [-0.3, 0.15, 0])
    .joints((p) => (p.y > 0.09 && p.z > -0.02 ? { kind: 'head', at, w: step(0.09, 0.13, p.y) * step(-0.02, 0.03, p.z) } : null))
    .paint((p, n, col) => {
      if (n.z > 0.1 && p.y < 0.118 && Math.abs(p.x) < 0.062) col.lerp(PALE, 0.9 * step(0.1, 0.45, n.z) * step(0.062, 0.035, Math.abs(p.x)) * step(0.122, 0.1, p.y));
      else col.lerp(back, 0.7 * step(0.3, 0.9, n.y) * step(0.03, -0.03, p.z));
    });
  c.bead(tube([[0.052, 0.1, 0.045], [0.07, 0.055, 0.062], [0.07, 0.008, 0.085]], 0.024, 0.016, 7), skin, [0, 0, 0], { pair: true });
  c.bead(bean(0.026, 0.011, 0.048, 7, 4), skin, [0.098, 0.011, 0.002], { rot: [0, 0.35, 0], pair: true });
  c.bead(bean(0.022, 0.009, 0.024, 6, 3), skin, [0.074, 0.009, 0.092], { rot: [0, 0.3, 0], pair: true });
  const head: Joint = { kind: 'head', at, w: 1 };
  c.bead(bean(0.0225, 0.0235, 0.012, 7, 5), 'butter', [0.054, 0.163, 0.07], { rot: [0, 0.5, 0], joint: head, pair: true });
  eyes(c, [0.057, 0.163, 0.0775], 0.0165, 0.5, head);
  // The wide smile, from cheek to cheek.
  c.bead(tube([[-0.07, 0.124, 0.073], [-0.043, 0.112, 0.095], [0, 0.108, 0.103], [0.043, 0.112, 0.095], [0.07, 0.124, 0.073]], 0.0042, 0.0042, 4), blend('forest', 'walnut', 0.4), [0, 0, 0], { joint: head });
  return c.build();
}

function crab(): THREE.BufferGeometry {
  // A wide round shell, eyes on short stalks, two fat claws held up in front and six little legs.
  const shell = 'red';
  const c = new Clay(0.036, 0.03)
    .blob([0, 0.075, -0.005], [0.118, 0.052, 0.085], shell)
    .limbs([0.1, 0.07, 0.035], [0.148, 0.08, 0.07], 0.024, 0.024, shell)
    .pair([0.158, 0.095, 0.1], [0.05, 0.044, 0.056], shell, [-0.3, -0.35, 0])
    .joints((p) => (Math.abs(p.x) > 0.115 && p.z > 0.02 ? { kind: 'tail', at: [Math.sign(p.x) * 0.11, 0.07, 0.03], w: -Math.sign(p.x) * step(0.115, 0.145, Math.abs(p.x)) } : null))
    .paint((_p, n, col) => void col.lerp(blend('white', 'rose', 0.3), step(-0.2, -0.8, n.y) * 0.8));
  const claw: Joint = { kind: 'tail', at: [0.11, 0.07, 0.03], w: -1 };
  c.bead(new THREE.ConeGeometry(0.017, 0.055, 6).rotateX(Math.PI / 2 - 0.2), blend('red', 'crimson', 0.4), [0.138, 0.117, 0.148], { rot: [0, -0.1, 0], joint: claw, pair: true });
  c.bead(new THREE.ConeGeometry(0.02, 0.06, 6).rotateX(Math.PI / 2 - 0.1), blend('red', 'crimson', 0.4), [0.166, 0.092, 0.15], { rot: [0, -0.35, 0], joint: claw, pair: true });
  for (const [i, z] of [0.03, -0.018, -0.062].entries()) {
    const j: Joint = { kind: 'leg', at: [0.09, 0.06, z], w: i % 2 ? 0.5 : -0.5 };
    c.bead(new THREE.CylinderGeometry(0.015, 0.004, 0.14, 5, 1, true).translate(0, -0.07, 0), blend('red', 'crimson', 0.5), [0.072 - i * 0.006, 0.088, z * 0.8], { rot: [0.25 - i * 0.28, 0, 0.88], joint: j, pair: true });
  }
  c.bead(new THREE.CylinderGeometry(0.009, 0.011, 0.04, 5, 1, true), shell, [0.036, 0.135, 0.055], { pair: true });
  eyes(c, [0.036, 0.162, 0.056], 0.02, 0.15);
  return c.build();
}

/** The dog's head round `o` (its middle): a pale blaze and muzzle, a dark nose, a tongue, floppy ears. */
function dogHead(c: Clay, o: V3, coat: THREE.Color, joint: Joint): void {
  const [, y, z] = o;
  c.blob(o, [0.102, 0.094, 0.092], coat);
  c.bead(bean(0.052, 0.042, 0.062, 8, 6), PALE, [0, y - 0.03, z + 0.078], { joint });
  c.bead(bean(0.021, 0.016, 0.014, 6, 4), INK, [0, y - 0.012, z + 0.137], { joint });
  c.bead(bean(0.017, 0.028, 0.008, 6, 4), blend('rose', 'red', 0.25), [0, y - 0.07, z + 0.116], { rot: [-0.35, 0, 0], joint });
  // A soft ear hanging from the crown's edge.
  c.bead(bean(0.024, 0.066, 0.044, 7, 6).translate(0, -0.046, 0), blend(coat, 'walnut', 0.45), [0.078, y + 0.062, z - 0.012], { rot: [0.05, 0.2, 0.42], joint, pair: true });
  eyes(c, [0.045, y + 0.02, z + 0.076], 0.0185, 0.4, joint);
}
const dogCoat = blend(blend('oak', 'walnut', 0.45), 'forest', 0.18); // chocolate
/** The blaze between the eyes, and the pale chest. */
const dogPaint = (y: number, z: number) => (p: THREE.Vector3, n: THREE.Vector3, col: THREE.Color): void => {
  if (p.z > z && p.y > y - 0.02) col.lerp(PALE, step(0.026, 0.013, Math.abs(p.x)) * step(0.05, 0.3, n.z));
};

function dog(): THREE.BufferGeometry {
  const hinge: V3 = [0, 0.27, 0.12];
  const head: Joint = { kind: 'head', at: hinge, w: 1 };
  const o: V3 = [0, 0.41, 0.2];
  const c = new Clay(0.054, 0.055)
    .limb([0, 0.235, -0.13], [0, 0.25, 0.09], 0.092, 0.1, dogCoat)
    .blob([0, 0.245, 0.135], [0.082, 0.1, 0.062], PALE)
    .limb([0, 0.29, 0.11], [0, 0.37, 0.17], 0.075, 0.068, dogCoat)
    .limb([0, 0.28, -0.2], [0, 0.4, -0.27], 0.034, 0.042, dogCoat)
    .limb([0, 0.4, -0.27], [0, 0.46, -0.24], 0.036, 0.014, PALE);
  dogHead(c, o, dogCoat, head);
  const tail: V3 = [0, 0.27, -0.19];
  c.joints((p) => {
    if (p.z < -0.19 && p.y > 0.2) return { kind: 'tail', at: tail, w: step(-0.19, -0.25, p.z) };
    const w = step(0.29, 0.36, p.y) * step(0.02, 0.09, p.z);
    return w > 0.01 ? { ...head, w } : null;
  }).paint(dogPaint(o[1], o[2]));
  legs(c, { x: 0.058, zs: [0.11, -0.145], top: 0.21, r0: 0.046, r1: 0.032, coat: dogCoat, foot: PALE, footAt: 0.075, paw: 0.04 });
  return c.build();
}

/** Four round legs set into the body, each swinging round its own hip (diagonal pairs go together). */
function legs(c: Clay, o: { x: number; zs: readonly [number, number]; top: number; r0: number; r1: number; coat: Tone; foot: Tone; footAt: number; paw?: number }): void {
  o.zs.forEach((z, i) => {
    for (const s of [-1, 1]) {
      const j: Joint = { kind: 'leg', at: [s * o.x, o.top, z], w: s * (i ? -1 : 1) };
      // Rounded at the hip, so no rim shows where it goes into the body.
      const line = [[o.r1 * 1.05, o.footAt], [o.r0 * 0.97, o.top - o.r0 * 0.4], [o.r0 * 0.78, o.top + o.r0 * 0.45], [0.001, o.top + o.r0 * 0.85]] as const;
      c.bead(new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), 8), o.coat, [s * o.x, 0, z], { joint: j });
      if (o.paw) {
        c.bead(new THREE.CylinderGeometry(o.r1 * 1.05, o.r1, o.footAt, 8, 1, true), o.foot, [s * o.x, o.footAt / 2, z], { joint: j });
        c.bead(bean(o.paw, o.paw * 0.62, o.paw * 1.25, 7, 5), o.foot, [s * o.x, o.paw * 0.58, z + o.paw * 0.35], { joint: j });
      } else c.bead(new THREE.CylinderGeometry(o.r1 * 1.12, o.r1 * 1.3, o.footAt, 8, 1), o.foot, [s * o.x, o.footAt / 2, z], { joint: j });
    }
  });
}

function dogSit(): THREE.BufferGeometry {
  const hinge: V3 = [0, 0.3, 0.02];
  const head: Joint = { kind: 'head', at: hinge, w: 1 };
  const o: V3 = [0, 0.44, 0.075];
  const c = new Clay(0.054, 0.055)
    .limb([0, 0.115, -0.09], [0, 0.29, 0.0], 0.108, 0.086, dogCoat)
    .pair([0.085, 0.085, -0.065], [0.05, 0.078, 0.092], dogCoat)
    .blob([0, 0.245, 0.062], [0.076, 0.115, 0.055], PALE)
    .limb([0, 0.31, 0.01], [0, 0.39, 0.055], 0.078, 0.068, dogCoat)
    .limbs([0.048, 0.2, 0.065], [0.052, 0.035, 0.1], 0.042, 0.031, PALE)
    .limb([0, 0.05, -0.19], [0.05, 0.09, -0.27], 0.036, 0.042, dogCoat)
    .limb([0.05, 0.09, -0.27], [0.08, 0.17, -0.28], 0.04, 0.013, PALE);
  dogHead(c, o, dogCoat, head);
  c.joints((p) => {
    if (p.z < -0.19 && p.y < 0.22) return { kind: 'tail', at: [0, 0.06, -0.17], w: step(-0.19, -0.24, p.z) };
    const w = step(0.31, 0.38, p.y);
    return w > 0.01 ? { ...head, w } : null;
  }).paint(dogPaint(o[1], o[2]));
  c.bead(bean(0.04, 0.025, 0.05, 7, 5), PALE, [0.052, 0.023, 0.115], { pair: true });
  c.bead(bean(0.038, 0.024, 0.062, 7, 5), PALE, [0.098, 0.022, 0.025], { rot: [0, 0.2, 0], pair: true });
  return c.build();
}

interface HoofLook {
  coat: Tone;
  pale: Tone;
  dark: Tone;
  /** Body: middle height, radii; from rump to chest along z. */
  y: number;
  r: number;
  len: number;
  neckTo: V3;
  neckR: readonly [number, number];
  /** Head: from the brow to the muzzle. */
  nose: V3;
  headR: readonly [number, number];
  leg: { x: number; r0: number; r1: number };
  ear: { w: number; h: number; out: number };
  cell: number;
  mane?: boolean;
  /** A cloth lying snug over the back. */
  cloth?: Tone;
}

/** A hoofed animal on four legs (horse, donkey, goat). */
function hoofed(o: HoofLook): Clay {
  const zc = o.len / 2;
  const [, ny, nz] = o.neckTo;
  const [, my, mz] = o.nose;
  const c = new Clay(o.cell, o.r * 0.55)
    .limb([0, o.y, -zc + o.r], [0, o.y, zc - o.r], o.r, o.r * 1.02, o.coat)
    .limb([0, o.y + o.r * 0.35, zc - o.r * 0.7], o.neckTo, o.neckR[0], o.neckR[1], o.coat)
    .limb([0, ny + o.headR[0] * 0.35, nz + o.headR[0] * 0.25], o.nose, o.headR[0], o.headR[1], o.coat);
  if (o.mane) {
    c.limb([0, o.y + o.r * 1.05, zc - o.r * 1.25], [0, ny + o.headR[0] * 0.75, nz - o.headR[0] * 0.75], o.r * 0.28, o.r * 0.32, o.dark);
    c.blob([0, ny + o.headR[0] * 1.35, nz + o.headR[0] * 0.35], [o.r * 0.24, o.r * 0.2, o.r * 0.38], o.dark, [0.5, 0, 0]);
  }
  const pale = toneOf(o.pale);
  c.paint((p, n, col) => {
    const toNose = Math.hypot(p.y - my, p.z - mz);
    col.lerp(pale, step(o.headR[1] * 1.9, o.headR[1] * 1.1, toNose));
    if (p.y < o.y - o.r * 0.3) col.lerp(pale, 0.55 * step(-0.35, -0.9, n.y));
  });
  legs(c, { x: o.leg.x, zs: [zc - o.r * 0.95, -zc + o.r * 0.95], top: o.y - o.r * 0.25, r0: o.leg.r0, r1: o.leg.r1, coat: o.coat, foot: o.dark, footAt: o.y * 0.13 });
  if (o.cloth) c.bead(new THREE.CylinderGeometry(o.r * 1.07, o.r * 1.07, o.len * 0.4, 10, 1, true, -1.65, 3.3).rotateX(-Math.PI / 2), o.cloth, [0, o.y, -o.len * 0.02]);
  c.bead(bean(o.headR[1] * 1.02, o.headR[1] * 0.95, o.headR[1], 8, 6), o.pale, o.nose);
  const [ey, ez] = [ny + o.headR[0] * 0.95, nz + o.headR[0] * 0.05];
  c.bead(ear(o.ear.w, o.ear.h, o.ear.w * 0.5), o.coat, [o.headR[0] * 0.62, ey, ez], { rot: [-0.1, 0.1, -o.ear.out], pair: true });
  c.bead(ear(o.ear.w * 0.6, o.ear.h * 0.76, o.ear.w * 0.3), 'rose', [o.headR[0] * 0.62, ey + o.ear.h * 0.12, ez + o.ear.w * 0.3], { rot: [-0.1, 0.1, -o.ear.out], pair: true });
  const k = 0.32;
  eyes(c, [o.headR[0] * 0.8, ny + (my - ny) * k + o.headR[0] * 0.42, nz + (mz - nz) * k + o.headR[0] * 0.35], o.headR[0] * 0.19, 0.9);
  c.bead(bean(o.headR[1] * 0.13, o.headR[1] * 0.18, o.headR[1] * 0.1, 5, 3), blend(o.pale, 'ink', 0.65), [o.headR[1] * 0.4, my + o.headR[1] * 0.25, mz + o.headR[1] * 0.9], { rot: [0, 0.4, 0], pair: true });
  return c;
}

const horse = (): THREE.BufferGeometry => {
  const c = hoofed({
    coat: blend(blend('rust', 'walnut', 0.45), 'forest', 0.14), pale: PALE, dark: blend('ink', 'walnut', 0.55), y: 0.58, r: 0.2, len: 0.84, neckTo: [0, 0.98, 0.44], neckR: [0.16, 0.11], nose: [0, 0.9, 0.68], headR: [0.14, 0.1],
    leg: { x: 0.108, r0: 0.088, r1: 0.062 }, ear: { w: 0.038, h: 0.065, out: 0.25 }, cell: 0.1, mane: true, cloth: 'navy',
  });
  c.limb([0, 0.7, -0.4], [0, 0.36, -0.49], 0.05, 0.062, blend('ink', 'walnut', 0.55));
  // The harness: a red collar round the neck's foot.
  c.bead(new THREE.TorusGeometry(0.19, 0.036, 6, 14).rotateX(1.0), 'crimson', [0, 0.72, 0.31]);
  return c.build();
};
const donkey = (): THREE.BufferGeometry => {
  const c = hoofed({
    coat: blend('steel', 'silver', 0.15), pale: PALE, dark: blend('dusk', 'slate', 0.3), y: 0.47, r: 0.165, len: 0.68, neckTo: [0, 0.68, 0.38], neckR: [0.125, 0.095], nose: [0, 0.54, 0.56], headR: [0.125, 0.09],
    leg: { x: 0.09, r0: 0.07, r1: 0.05 }, ear: { w: 0.04, h: 0.11, out: 0.3 }, cell: 0.085, mane: true,
  });
  c.bead(tube([[0, 0.55, -0.29], [0, 0.46, -0.37], [0, 0.32, -0.39]], 0.03, 0.022, 6), blend('steel', 'silver', 0.15), [0, 0, 0]);
  c.bead(bean(0.04, 0.065, 0.04, 6, 5), blend('dusk', 'slate', 0.3), [0, 0.3, -0.39]);
  return c.build();
};
function goat(): THREE.BufferGeometry {
  // On the far meadows round the town only: few triangles.
  const coat = blend(PALE, 'cream', 0.3);
  const c = hoofed({
    coat, pale: blend('silver', 'cream', 0.5), dark: 'walnut', y: 0.38, r: 0.175, len: 0.62, neckTo: [0, 0.64, 0.3], neckR: [0.125, 0.095], nose: [0, 0.58, 0.47], headR: [0.12, 0.078],
    leg: { x: 0.095, r0: 0.062, r1: 0.048 }, ear: { w: 0.04, h: 0.08, out: 1.75 }, cell: 0.105,
  });
  // Horns swept back, a beard, a short tail held up.
  c.bead(tube([[0.045, 0.74, 0.33], [0.055, 0.87, 0.28], [0.075, 0.86, 0.16], [0.09, 0.78, 0.1]], 0.036, 0.014, 5), blend(blend('oak', 'walnut', 0.5), 'steel', 0.2), [0, 0, 0], { pair: true });
  c.bead(new THREE.ConeGeometry(0.03, 0.1, 5).rotateX(Math.PI), coat, [0, 0.475, 0.47]);
  c.bead(bean(0.04, 0.035, 0.08, 6, 4), coat, [0, 0.52, -0.33], { rot: [0.9, 0, 0] });
  return c.build();
}

function turtle(): THREE.BufferGeometry {
  const skin = blend('lime', 'green', 0.25);
  const scute: readonly V3[] = [[0, 0.44, 0.02], [0, 0.4, 0.24], [0, 0.4, -0.2], [0.21, 0.36, 0.14], [-0.21, 0.36, 0.14], [0.21, 0.36, -0.12], [-0.21, 0.36, -0.12]];
  const light = blend('green', 'lime', 0.35);
  const c = new Clay(0.1, 0.05)
    .blob([0, 0.19, 0], [0.4, 0.26, 0.46], 'forest')
    .paint((p, n, col) => {
      if (n.y > 0.1) for (const s of scute) col.lerp(light, step(0.115, 0.075, Math.hypot(p.x - s[0], p.z - s[2])));
    });
  // The skin parts under the shell: a rim, the head on a short neck, four flippers, a stub tail.
  c.bead(new THREE.TorusGeometry(0.4, 0.045, 6, 14).rotateX(Math.PI / 2).scale(1, 1, 1.13), 'pine', [0, 0.15, 0]);
  c.bead(bean(0.1, 0.09, 0.2, 8, 6), skin, [0, 0.2, 0.52], { rot: [-0.25, 0, 0] });
  c.bead(bean(0.145, 0.13, 0.15, 10, 8), skin, [0, 0.285, 0.69]);
  eyes(c, [0.105, 0.325, 0.775], 0.03, 0.75);
  c.bead(bean(0.3, 0.045, 0.12, 8, 6), skin, [0.46, 0.075, 0.27], { rot: [0, 0.55, -0.12], pair: true });
  c.bead(bean(0.18, 0.04, 0.095, 7, 5), skin, [0.33, 0.06, -0.4], { rot: [0, -0.7, -0.08], pair: true });
  c.bead(bean(0.05, 0.035, 0.09, 6, 4), skin, [0, 0.1, -0.54]);
  return c.build();
}

function seal(): THREE.BufferGeometry {
  const coat = blend('steel', 'slate', 0.3);
  const pale = blend('silver', 'steel', 0.25);
  const c = new Clay(0.11, 0.18)
    .limb([0, 0.13, -0.62], [0, 0.2, -0.2], 0.075, 0.2, coat)
    .limb([0, 0.21, -0.2], [0, 0.27, 0.22], 0.21, 0.24, coat)
    .limb([0, 0.34, 0.28], [0, 0.56, 0.44], 0.2, 0.17, coat)
    .blob([0, 0.62, 0.48], [0.19, 0.18, 0.19], coat)
    .paint((p, n, col) => {
      if (p.z > -0.1) col.lerp(pale, 0.85 * step(0.2, 0.75, n.z) * step(0.52, 0.42, p.y));
      col.lerp(pale, 0.6 * step(-0.2, -0.7, n.y));
    });
  c.bead(bean(0.2, 0.035, 0.1, 8, 5), blend('slate', 'steel', 0.5), [0.31, 0.06, 0.2], { rot: [0, 0.5, -0.18], pair: true });
  c.bead(bean(0.075, 0.03, 0.16, 7, 5), blend('slate', 'steel', 0.5), [0.085, 0.09, -0.75], { rot: [0.12, -0.4, 0], pair: true });
  c.bead(bean(0.07, 0.055, 0.07, 8, 6), pale, [0.045, 0.575, 0.655], { pair: true });
  c.bead(bean(0.036, 0.028, 0.024, 6, 4), INK, [0, 0.62, 0.715]);
  eyes(c, [0.095, 0.675, 0.632], 0.036, 0.5);
  return c.build();
}

/** The town cat asleep on its bench: the tavern cat's own model in its sleeping pose, joined into one skin (the head looks round, the tail
 *  sways: 'look' and 'tail'). */
function catCurl(): THREE.BufferGeometry {
  const p = buildCat();
  applyCatPose(p, { walk: 0, sit: 0, sleep: 1 }, 0, false);
  p.root.updateMatrixWorld(true);
  const parts: THREE.BufferGeometry[] = [];
  const at = (o: THREE.Object3D): V3 => o.getWorldPosition(new THREE.Vector3()).toArray() as unknown as V3;
  const under = (o: THREE.Object3D, top: THREE.Object3D): boolean => {
    for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q === top) return true;
    return false;
  };
  p.root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o === p.hit) return;
    const g = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
    const j: Joint | null = under(o, p.head) ? { kind: 'look', at: at(p.head), w: 1 } : under(o, p.tail) ? { kind: 'tail', at: at(p.tail), w: 1 } : null;
    setJoint(g, () => j);
    parts.push(g);
    (o.geometry as THREE.BufferGeometry).dispose();
  });
  const g = mergeGeometries(parts, false)!;
  for (const q of parts) q.dispose();
  return g;
}

const BUILD: Readonly<Record<AnimalKind, () => THREE.BufferGeometry>> = {
  rabbit, frog, bird: songbird, crow, pigeon, gull, duck, duckling, goose, crab, dog, dog_sit: dogSit, cat_curl: catCurl, goat, horse, donkey, turtle, seal,
};
export const ANIMAL_KINDS = Object.keys(BUILD) as readonly AnimalKind[];

const skins = new Map<AnimalKind, THREE.BufferGeometry>();
/** The one geometry of an animal (built on first use, shared: never dispose it). */
export function animalGeometry(kind: AnimalKind): THREE.BufferGeometry {
  let g = skins.get(kind);
  if (!g) {
    skins.set(kind, (g = BUILD[kind]()));
    g.computeBoundingBox();
    g.computeBoundingSphere();
  }
  return g;
}
export const animalTris = (kind: AnimalKind): number => animalGeometry(kind).getAttribute('position').count / 3;

/** Detail: 0 = the full skin (close by), 1 = lighter (a few steps away, baked scenery), 2 = far off, about what its boxes cost. */
export type Detail = 0 | 1 | 2;
/** Triangles of the lighter skins: [detail 1, detail 2]. */
const LIGHT: Readonly<Record<AnimalKind, readonly [number, number]>> = {
  rabbit: [340, 68], frog: [340, 68], bird: [300, 68], crab: [340, 68], crow: [300, 96], pigeon: [300, 62], gull: [320, 120], duck: [320, 48], duckling: [260, 36], goose: [300, 80],
  dog: [440, 100], dog_sit: [440, 100], cat_curl: [440, 96], goat: [560, 100], horse: [640, 160], donkey: [460, 140], turtle: [600, 200], seal: [560, 180],
};
const light = new Map<string, THREE.BufferGeometry>();
/** The animal at a detail (shared: never dispose it). */
export function animalAt(kind: AnimalKind, detail: Detail): THREE.BufferGeometry {
  if (detail === 0) return animalGeometry(kind);
  const k = `${kind}${detail}`;
  let g = light.get(k);
  if (!g) {
    g = detail === 1 ? lighten(animalGeometry(kind), LIGHT[kind][0]) : lighten(animalAt(kind, 1), LIGHT[kind][1], 0.13);
    // Thin legs may be gone: the body sits down on the ground instead of hanging above it (a water bird keeps its waterline).
    if (!(kind in DUCK_LEGS)) g.translate(0, animalGeometry(kind).boundingBox!.min.y - g.boundingBox!.min.y, 0);
    light.set(k, g);
  }
  return g;
}
/** The most triangles detail 2 of a kind has (the life budgets count with it). */
export const farTris = (kind: AnimalKind): number => LIGHT[kind][1];

/** Builds every skin ahead of time, one small step per quiet moment, so walking into the town or onto the land never waits for them. */
export function warmAnimals(): void {
  const steps = ANIMAL_KINDS.flatMap((k) => ([0, 1, 2] as const).map((d) => () => void animalAt(k, d)));
  const quiet = (f: () => void): void => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(f, { timeout: 4000 });
    else setTimeout(f, 60);
  };
  const next = (): void => {
    steps.shift()?.();
    if (steps.length > 0) setTimeout(() => quiet(next), 120);
  };
  setTimeout(() => quiet(next), 2500);
}
