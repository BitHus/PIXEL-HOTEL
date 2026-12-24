// TROPHIES ART ROUNDS 1 + 2 (TP3 + TP5, docs/PLAN-TROPHIES-4DEC.md 3): every trophy = ONE shared walnut PLINTH with a metal name plate + its OWN
// TOPPER cast in the set's metal (rank: rare = bronze, ultra_rare = silver, legendary = gold; read from the furniture data) with ONE
// accent colour. Built with the softBake kit (smooth primitives, a tone per triangle, baked height occlusion, one shared material):
// plinth and topper bake into ONE mesh = one draw call, <= 290 triangles. 1 cell, about 40 px tall. Original designs (no two-handled cups).
// Toppers are built in their own frame; `yaw` turns a topper so its side profile faces the default camera (x = screen right at pi / 4).
import * as THREE from 'three';
import { getFurnitureType, type PaletteName } from '@pixel-hotel/shared';
import { bean, capsule, heightShade, SoftPart, softMat, type Paint } from './softBake.ts';
import type { Build } from './common.ts';

export type Metal = 'bronze' | 'silver' | 'gold';
/** Shadow / body / light / glint tones per metal; `crease` = the colour in the low undersides (verdigris on bronze). */
const RAMPS: Record<Metal, { d: PaletteName; m: PaletteName; l: PaletteName; g: PaletteName; crease: PaletteName }> = {
  bronze: { d: 'oak', m: 'rust', l: 'tan', g: 'sand', crease: 'pine' },
  silver: { d: 'slate', m: 'steel', l: 'silver', g: 'cream', crease: 'dusk' },
  gold: { d: 'rust', m: 'gold', l: 'sand', g: 'butter', crease: 'oak' },
};

/** The metal of a trophy piece, from its rank. */
export function trophyMetal(id: string): Metal {
  let rank = 'rare';
  try { rank = getFurnitureType(id).rank; } catch { /* unknown id: bronze */ }
  return rank === 'legendary' ? 'gold' : rank === 'ultra_rare' ? 'silver' : 'bronze';
}

/** The plinth top (topper floor) in units. */
export const PLINTH_TOP = 0.27;
/** Toppers are modelled at 1 and shown this much bigger (about plinth top). */
const TOPPER_SCALE = 1.45;
const SHADE = heightShade(0, 1.3, 0.74, 1.08);

/** Light from the screen's top-left at the default camera, in a frame turned by `yaw`. */
function lightIn(yaw: number): THREE.Vector3 {
  return new THREE.Vector3(-0.42, 0.78, 0.42).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
}

/** Metal by the face: light on top, shadow facing down, the crease tone at the very bottom, a pale glint facing the light. */
export function metalPaint(metal: Metal, yaw = 0, glint = 0.955): Paint {
  const r = RAMPS[metal];
  const L = lightIn(yaw);
  return (c, n) => {
    if (n.dot(L) > glint) return r.g;
    if (n.y > 0.72) return r.l;
    if (n.y < -0.55) return c.y < PLINTH_TOP + 0.08 ? r.crease : r.d;
    return n.dot(L) < -0.35 ? r.d : r.m;
  };
}

/** A lathe (profile bottom to top) with outward normals. */
function lathe(pts: readonly [number, number][], seg: number): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  g.computeVertexNormals();
  return g;
}

/** A closed hoop round the y axis, centred: its two lips run in to `inner`, so no view looks into an open band. */
const hoop = (inner: number, r: number, h: number, seg: number): THREE.BufferGeometry => lathe([[inner, -h / 2], [r, 0], [inner, h / 2]], seg);

/** A capsule from a to b. */
function limb(a: THREE.Vector3, b: THREE.Vector3, r: number, radial = 4): THREE.BufferGeometry {
  const g = capsule(r, Math.max(0.01, a.distanceTo(b)), radial, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** THE SHARED PLINTH: a low walnut foot, rounded square (4-sided lathe turned to face front), bevelled, a metal name plate on the front. */
export function plinth(s: SoftPart, metal: Metal): void {
  // TROPHIES 9 DEC RANK TRIM (owner: rare things must LOOK rare): the plinth itself climbs with the rank, so the rank reads before the topper.
  // Every plate carries a jewel in the UI's rank colour (lantern.css --rank-*): rare sky, ultra rare orchid; legendary a red one on gold.
  // rare (bronze) = plain walnut + plate + jewel; ultra rare (silver) = + a silver band round the lip; legendary (gold) = a CRIMSON velvet
  // cushion top, gold bands at lip AND foot. +8 / +16 / +24 tris.
  const legend = metal === 'gold';
  const foot = lathe([[0, 0], [0.47, 0], [0.48, 0.13], [0.43, 0.17], [0.4, 0.24], [0.37, PLINTH_TOP], [0, PLINTH_TOP]], 4).rotateY(Math.PI / 4);
  // A dark walnut base, raised oak shoulder and a narrow worn bevel under the top.
  s.add(foot, (c, n) => {
    if (c.y < 0.13) return 'walnut';
    if (c.y < 0.24) return 'oak';
    if (legend) return n.y > 0.6 ? 'crimson' : 'plum';
    return n.y > 0.95 ? 'oak' : 'tan';
  });
  // the name plate (bevel lit at its top)
  s.add(new THREE.BoxGeometry(0.34, 0.075, 0.03), metalPaint(metal, 0, 0.9), [0, 0.07, 0.335]);
  // the jewel on the plate, facing the camera
  const lit: PaletteName = legend ? 'white' : metal === 'silver' ? 'rose' : 'cyan';
  const body: PaletteName = legend ? 'red' : metal === 'silver' ? 'orchid' : 'sky';
  s.add(new THREE.OctahedronGeometry(1, 0), (_c, n) => (n.dot(lightIn(0)) > 0.5 ? lit : body), [0, 0.07, 0.362], [0, 0, 0], [0.052, 0.05, 0.026]);
  if (metal === 'bronze') return;
  // a metal band standing proud of the sloped lip (4-sided like the plinth, open: 8 tris)
  const band = (y0: number, y1: number, r0: number, r1: number): void => {
    s.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, 4, 1, true).rotateY(Math.PI / 4), metalPaint(metal, 0, 0.85), [0, (y0 + y1) / 2, 0]);
  };
  band(0.158, 0.243, 0.452, 0.397); // its top edge ends IN the plinth
  if (legend) band(0.0, 0.03, 0.493, 0.495);
}

// SoftPart bakes one colour per triangle. Blend only the corners sharing a smooth
// surface on the casting, keeping cut edges, the plate and rank jewels sharp.
function softenCasting(geo: THREE.BufferGeometry): void {
  const pos = geo.getAttribute('position'), normal = geo.getAttribute('normal'), col = geo.getAttribute('color');
  const sums = new Map<string, THREE.Vector4>();
  const corners: THREE.Vector4[] = [];
  for (let i = 0; i < pos.count; i++) {
    // Match both sides of the wrap seam despite trig rounding.
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i)]
      .map((v) => Math.round(v * 1e5)).join(',');
    let sum = sums.get(key);
    if (!sum) sums.set(key, (sum = new THREE.Vector4(0, 0, 0, 0)));
    sum.x += col.getX(i);
    sum.y += col.getY(i);
    sum.z += col.getZ(i);
    sum.w++;
    corners.push(sum);
  }
  // Retain a little of the painted face so stripes and stamped details still read at 40 px.
  corners.forEach(({ x, y, z, w }, i) => {
    if (w > 1) col.setXYZ(i,
      THREE.MathUtils.lerp(col.getX(i), x / w, 0.6),
      THREE.MathUtils.lerp(col.getY(i), y / w, 0.6),
      THREE.MathUtils.lerp(col.getZ(i), z / w, 0.6));
  });
}

/** One topper, turned by yaw: its own SoftPart so its paint sees the light in its own frame. */
function topper(g: THREE.Group, metal: Metal, yaw: number, build: (s: SoftPart, mp: Paint) => void, k = TOPPER_SCALE): void {
  const s = new SoftPart();
  build(s, metalPaint(metal, yaw));
  // scaled about the plinth top (designed small, shown big: the topper is the read)
  const mesh = s.mesh(softMat(), (y) => SHADE(T + (y - T) * k));
  softenCasting(mesh.geometry);
  mesh.rotation.y = yaw;
  mesh.scale.setScalar(k);
  mesh.position.y = T - T * k;
  g.add(mesh);
}

/** Paints one triangle with a Paint. */
const call = (p: Paint, c: THREE.Vector3, n: THREE.Vector3): PaletteName => (typeof p === 'string' ? p : p(c, n));

/** Water: a pale top and a deeper side. */
const water: Paint = (_c, n) => (n.y > 0.45 ? 'steel' : 'navy');
const T = PLINTH_TOP;

// THE OLD KING'S CATCH (fish): a fat barbel leaping out of a splash in an arc, a small crown on its head. Built along x (head right, up).
function fishTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Math.PI / 4, (s, mp) => {
    s.add(bean(0.16, 0.11, 0.14, 6, 4), water, [-0.08, T + 0.08, 0]);
    s.add(bean(0.23, 0.13, 0.11, 7, 4), mp, [0.02, T + 0.36, 0], [0, 0, 0.72]);
    // forked tail dipping into the splash
    s.add(bean(0.1, 0.045, 0.04, 4, 3), mp, [-0.15, T + 0.17, 0.03], [0, 0, 1.35]);
    s.add(bean(0.1, 0.045, 0.04, 4, 3), mp, [-0.11, T + 0.15, -0.03], [0, 0, 0.35]);
    // dorsal fin (a soft wedge on the back)
    s.add(new THREE.ConeGeometry(0.06, 0.12, 4), mp, [-0.1, T + 0.42, 0], [0, 0, 0.72], [1, 1, 0.45]);
    // the eye on the camera side
    s.add(bean(0.026, 0.026, 0.02, 4, 3), 'outline', [0.15, T + 0.44, 0.072]);
    // TP5: the crown is a SOLID band with five short fat points shoulder to shoulder and a red jewel (round 1's four thin spread
    // points read as antlers); butter, so it reads against the gold body
    const cx = 0.08, cy = T + 0.535;
    const crown: Paint = (_c, n) => (n.y < -0.3 ? 'orange' : 'butter');
    s.add(new THREE.CylinderGeometry(0.088, 0.078, 0.075, 6, 1), crown, [cx, cy, 0], [0, 0, 0.12]);
    for (let k = 0; k < 5; k++) {
      const p = Math.PI / 2 + (k * 2 * Math.PI) / 5;
      s.add(new THREE.ConeGeometry(0.036, 0.05, 3), crown, [cx + Math.cos(p) * 0.07 - 0.012, cy + 0.056 + Math.cos(p) * 0.008, Math.sin(p) * 0.07], [0, 0, 0.12]);
    }
    s.add(bean(0.024, 0.024, 0.016, 4, 3), 'red', [cx + 0.004, cy, 0.085]);
  });
}

// THE BRONZED BOOT (flotsam, cast in silver): an old boot, toe right, a cuff folded at the top, a small fish (accent) peeking out.
function bootTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Math.PI / 4, (s, mp) => {
    s.add(bean(0.2, 0.1, 0.12, 7, 4), (c, n) => (n.y < -0.5 ? RAMPS[metal].d : call(mp, c, n)), [0.06, T + 0.09, 0]);
    s.add(new THREE.CylinderGeometry(0.115, 0.13, 0.38, 7, 1), mp, [-0.06, T + 0.27, 0], [0, 0, -0.08]);
    s.add(lathe([[0.1, -0.045], [0.145, 0.0], [0.145, 0.04], [0.07, 0.02]], 7), mp, [-0.075, T + 0.45, 0], [0, 0, -0.08]);
    // the fish peeking out, nose up, with one eye
    s.add(bean(0.07, 0.12, 0.065, 6, 4), water, [-0.09, T + 0.5, 0.01], [0, 0, 0.3]);
    s.add(bean(0.022, 0.022, 0.018, 4, 3), 'outline', [-0.11, T + 0.57, 0.06]);
  });
}

// HARVEST SHEAF (crops): a bundle of stalks with a crimson tie fanning into three grain ears, a turnip and a ribbed pumpkin at its foot.
function cropsTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, 0, (s, mp) => {
    const r = RAMPS[metal];
    // TP5: a taller bundle of STALKS (vertical stalk lines), flaring at the cut foot, a crimson tie, three EARS of grain on top
    // (nodding outward), so the sheaf reads as grain and not as leaves or crystals
    const stalks: Paint = (c, n) => (n.y > 0.6 ? r.l : Math.floor((Math.atan2(c.z + 0.05, c.x + 0.03) + Math.PI) / (Math.PI / 4)) % 2 ? call(mp, c, n) : r.d);
    s.add(new THREE.CylinderGeometry(0.055, 0.12, 0.38, 7, 1), stalks, [-0.03, T + 0.19, -0.05]);
    s.add(hoop(0.068, 0.092, 0.06, 5), (_c, n) => (n.dot(lightIn(0)) > 0.2 ? 'red' : 'crimson'), [-0.03, T + 0.25, -0.05]);
    // each ear = faceted KERNELS in a zigzag up its axis (gilded: the grain is the accent, so the ears read as wheat on any metal)
    const grain: Paint = (_c, n) => (n.y > 0.35 || n.dot(lightIn(0)) > 0.35 ? 'butter' : n.y < -0.4 ? 'orange' : 'gold');
    const e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3();
    for (const [a, b] of [[-0.55, 0.05], [0, -0.03], [0.55, 0.05]] as const) {
      const base = new THREE.Vector3(-0.03 - Math.sin(a) * 0.05, T + 0.37 - Math.abs(a) * 0.05, -0.05 + b);
      q.setFromEuler(e.set(b * 2, 0, a));
      for (let k = 0; k < 5; k++) {
        const side = k === 4 ? 0 : k % 2 ? 1 : -1;
        p.set(side * 0.03, 0.03 + k * 0.047, 0).applyQuaternion(q).add(base);
        s.add(new THREE.OctahedronGeometry(1, 0), grain, [p.x, p.y, p.z], [b * 2, 0, a - side * 0.45], [0.036, 0.055, 0.036]);
      }
    }
    // the turnip (red shoulders, a leaf tuft) and the ribbed pumpkin at the foot
    s.add(bean(0.085, 0.08, 0.085, 5, 3), (c, n) => (c.y > T + 0.085 && n.y > -0.2 ? (n.dot(lightIn(0)) > 0.3 ? 'red' : 'crimson') : call(mp, c, n)), [0.15, T + 0.075, 0.12]);
    s.add(new THREE.ConeGeometry(0.045, 0.11, 3, 1, true), (_c, n) => (n.y > 0 ? r.l : r.m), [0.15, T + 0.19, 0.12]);
    s.add(bean(0.13, 0.085, 0.13, 5, 3), (c, n) => (n.y > -0.5 && n.y < 0.75 && Math.floor((Math.atan2(c.z - 0.12, c.x + 0.12) + Math.PI) / (Math.PI / 3)) % 2 ? r.d : call(mp, c, n)), [-0.12, T + 0.08, 0.12]);
    s.add(new THREE.ConeGeometry(0.028, 0.09, 3, 1, true), mp, [-0.12, T + 0.18, 0.12]);
  });
}

// THE MOTHER LODE (ores): a chunky rock split open in two halves, a big crystal (accent) growing out of the split, a smaller one beside it.
function oresTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Math.PI / 4, (s, mp) => {
    const r = RAMPS[metal];
    const half = (side: number): Paint => (c, n) => (n.x * side < -0.5 && c.y > T + 0.06 ? r.crease : call(mp, c, n));
    s.add(bean(0.15, 0.17, 0.16, 6, 4), half(-1), [-0.13, T + 0.13, 0], [0, 0, 0.3]);
    s.add(bean(0.14, 0.15, 0.15, 6, 4), half(1), [0.13, T + 0.12, 0], [0, 0, -0.3]);
    const gem: Paint = (_c, n) => (n.y > 0.35 && n.x < 0.2 ? 'cyan' : 'sky');
    // TP5: the big crystal stands taller (round 1 was under the 36 px minimum)
    s.add(new THREE.OctahedronGeometry(1, 0), gem, [0, T + 0.335, 0.02], [0, 0.4, 0.1], [0.1, 0.29, 0.1]);
    s.add(new THREE.OctahedronGeometry(1, 0), gem, [0.08, T + 0.25, 0.06], [0, 0.2, -0.5], [0.055, 0.15, 0.055]);
    s.add(new THREE.OctahedronGeometry(1, 0), gem, [-0.06, T + 0.21, 0.07], [0, 0.6, 0.6], [0.045, 0.11, 0.045]);
    s.add(bean(0.06, 0.045, 0.06, 5, 3), mp, [0.05, T + 0.03, 0.17]);
  });
}

// FIRST ROUND (brews): a fat tankard with two hoops and a side handle, foam spilling as three soft balls (accent cream).
function brewsTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, 0, (s, mp) => {
    const r = RAMPS[metal];
    // TP5: a taller tankard and a higher foam crown (round 1 was 33 px)
    s.add(new THREE.CylinderGeometry(0.15, 0.165, 0.48, 8, 1), mp, [0, T + 0.24, 0]);
    for (const y of [0.08, 0.4]) s.add(hoop(0.148, 0.178, 0.06, 8), (_c, n) => (n.dot(lightIn(0)) > 0.3 ? r.m : r.d), [0, T + y, 0]);
    s.add(new THREE.TorusGeometry(0.11, 0.038, 4, 5, Math.PI), mp, [0.1, T + 0.25, -0.1], [0, Math.PI / 4, -Math.PI / 2]);
    const foam: Paint = (_c, n) => (n.y > 0.2 ? 'cream' : 'sand');
    s.add(bean(0.1, 0.08, 0.1, 6, 4), foam, [-0.03, T + 0.53, -0.01]);
    s.add(bean(0.075, 0.06, 0.075, 6, 3), foam, [0.08, T + 0.5, 0.05]);
    s.add(bean(0.07, 0.065, 0.07, 6, 3), foam, [-0.06, T + 0.5, 0.09]);
  });
}

// CELLAR MASTER'S CASK (cellar): a small keg on its side in a cradle, a tap on the camera-side end and one red drop under it.
function cellarTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, 0, (s, mp) => {
    const r = RAMPS[metal];
    // TP5: a taller cradle lifts the keg (round 1 was 29 px); the drop hangs just under the spout
    const y0 = T + 0.43;
    const keg = lathe([[0, 0], [0.16, 0], [0.185, 0.07], [0.2, 0.19], [0.185, 0.31], [0.16, 0.38], [0, 0.38]], 6).translate(0, -0.19, 0).rotateZ(-Math.PI / 2);
    s.add(keg, (c, n) => {
      if (Math.abs(c.x) > 0.17 && Math.abs(n.x) > 0.8) return r.l; // the end caps
      if (Math.abs(Math.abs(c.x) - 0.13) < 0.035) return n.y > 0.3 ? r.m : r.d; // the hoops
      return call(mp, c, n);
    }, [-0.02, y0, -0.02]);
    for (const x of [-0.1, 0.06]) s.add(hoop(0.175, 0.212, 0.05, 6), (_c, n) => (n.y > 0.4 ? r.m : r.d), [x, y0, -0.02], [0, 0, Math.PI / 2]);
    // the cradle: one solid trestle block with a dark waist band, the keg bedded in its top
    s.add(new THREE.BoxGeometry(0.34, 0.25, 0.26), (c, n) => (n.y > 0.6 ? r.l : Math.abs(c.y - (T + 0.12)) < 0.03 ? r.d : call(mp, c, n)), [-0.02, T + 0.125, -0.02]);
    // tap: a stub out of the end, a spout down, one drop
    s.add(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 5), mp, [0.2, y0 - 0.05, -0.02], [0, 0, Math.PI / 2]);
    s.add(new THREE.CylinderGeometry(0.027, 0.022, 0.07, 5), mp, [0.25, y0 - 0.1, -0.02]);
    s.add(bean(0.035, 0.05, 0.035, 5, 4), (_c, n) => (n.y > 0.3 ? 'red' : 'crimson'), [0.25, y0 - 0.178, -0.02]);
  });
}

// THE GOLDEN LADLE (dishes): a round pot with a stew top, a ladle standing in it, three rising puffs of steam (accent white).
function dishesTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, 0, (s, mp) => {
    s.add(lathe([[0, 0], [0.13, 0], [0.19, 0.07], [0.2, 0.15], [0.17, 0.2], [0.195, 0.24], [0, 0.22]], 7), (c, n) => (c.y > T + 0.215 && n.y > 0.8 && Math.hypot(c.x, c.z) < 0.15 ? 'orange' : call(mp, c, n)), [0, T, 0]);
    // TP5: a thicker ladle handle (round 1 read as a stick) with a round end knob
    s.add(limb(new THREE.Vector3(-0.02, T + 0.18, 0), new THREE.Vector3(0.13, T + 0.54, -0.06), 0.052), mp);
    s.add(bean(0.065, 0.055, 0.065, 5, 3), mp, [0.135, T + 0.58, -0.06]);
    const steam: Paint = (_c, n) => (n.y > -0.2 ? 'white' : 'silver');
    s.add(bean(0.075, 0.06, 0.075, 5, 3), steam, [-0.06, T + 0.275, 0.03]);
    s.add(bean(0.06, 0.05, 0.06, 5, 3), steam, [-0.09, T + 0.365, 0.02]);
    s.add(bean(0.045, 0.04, 0.045, 5, 3), steam, [-0.065, T + 0.44, 0.015]);
  });
}

// BUILDER'S CORNERSTONE (blocks): three rounded blocks stair-stepped (1 + 2, the stack max of 3), a trowel with a crimson grip leaning on them.
function blocksTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, 0, (s, mp) => {
    const r = RAMPS[metal];
    // TP5: taller blocks (round 1 was 33 px) and a thicker trowel grip
    const block = (): THREE.BufferGeometry => lathe([[0, 0], [0.15, 0], [0.17, 0.025], [0.17, 0.28], [0.15, 0.305], [0, 0.305]], 4).rotateY(Math.PI / 4);
    const face: Paint = (c, n) => (n.y > 0.6 ? r.l : n.y < -0.5 ? r.d : call(mp, c, n));
    s.add(block(), face, [-0.12, T, 0.04]);
    s.add(block(), face, [0.12, T, -0.04]);
    s.add(block(), face, [0.12, T + 0.31, -0.04]);
    // the trowel: a flat diamond blade on the low block's top, its handle up and out
    s.add(new THREE.ConeGeometry(0.075, 0.18, 4), mp, [-0.06, T + 0.37, 0.13], [0, Math.PI / 4, 0.5], [1, 1, 0.22]);
    s.add(limb(new THREE.Vector3(-0.1, T + 0.45, 0.13), new THREE.Vector3(-0.17, T + 0.57, 0.13), 0.035), (_c, n) => (n.y > 0.3 ? 'red' : 'crimson'));
  });
}

// ---- TP5 ROUND 2: the other 17 pieces. Y = the topper turned so its local +z faces the camera (x = screen right). ----
const Y = Math.PI / 4;
/** An accent in two tones: lit faces `l`, the rest `d` (light from the top-left in the frame turned by yaw). */
const two = (yaw: number, l: PaletteName, d: PaletteName): Paint => {
  const L = lightIn(yaw);
  return (_c, n) => (n.y > 0.55 || n.dot(L) > 0.15 ? l : d);
};
/** A five-point star, flat, facing +z, centred. */
function star(ro: number, ri: number, depth: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ri : ro;
    if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}
/** Side-face band index around a vertical axis through (x, z): `n` sectors. */
const sector = (c: THREE.Vector3, x: number, z: number, n: number): number => Math.floor(((Math.atan2(c.z - z, c.x - x) + Math.PI) / (2 * Math.PI)) * n);

// FAR WATERS CREEL (land fish): an open wicker creel, an icebell minnow (accent ice cyan) leaping out of it, tail still in the basket.
function creelTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    const weave: Paint = (c, n) => (n.y > 0.6 ? (c.y > T + 0.23 ? 'slate' : r.l) : n.y < -0.5 ? r.d : (Math.floor((c.y - T) / 0.055) + sector(c, 0, 0, 4)) % 2 ? call(mp, c, n) : r.d);
    s.add(lathe([[0, 0], [0.15, 0], [0.18, 0.04], [0.19, 0.11], [0.2, 0.18], [0.205, 0.24], [0, 0.24]], 4).rotateY(Math.PI / 4), weave, [0, T, 0]);
    // the minnow: slim, nose up-right, forked tail low in the creel
    const ice: Paint = (_c, n) => (n.y > 0.5 ? 'white' : n.dot(lightIn(Y)) > -0.2 ? 'cyan' : 'sky');
    s.add(bean(0.18, 0.07, 0.06, 7, 4), ice, [0.02, T + 0.47, 0.03], [0, 0, 0.95]);
    s.add(bean(0.075, 0.032, 0.026, 4, 3), ice, [-0.1, T + 0.28, 0.03], [0, 0, 1.6]);
    s.add(bean(0.075, 0.032, 0.026, 4, 3), ice, [-0.06, T + 0.26, 0.03], [0, 0, 0.5]);
    s.add(new THREE.ConeGeometry(0.045, 0.09, 4), ice, [-0.05, T + 0.51, 0.03], [0, 0, 0.95], [1, 1, 0.4]);
    s.add(bean(0.024, 0.024, 0.018, 4, 3), 'navy', [0.1, T + 0.59, 0.08]);
  });
}

// THE LAST ACORN (forester): a fat acorn with a scaled cap and a stalk, resting on two crossed oak leaves (accent green).
function acornTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    const leaf: Paint = (c, n) => (n.y > 0.3 ? (Math.abs(c.z - c.x * 0.3) < 0.02 ? 'green' : 'lime') : 'green');
    s.add(bean(0.25, 0.03, 0.1, 6, 3), leaf, [0, T + 0.03, 0], [0, 0.55, 0.06]);
    s.add(bean(0.25, 0.03, 0.1, 6, 3), leaf, [0, T + 0.035, 0], [0, -0.6, -0.06]);
    s.add(lathe([[0, 0], [0.04, 0.01], [0.12, 0.07], [0.16, 0.17], [0.155, 0.3], [0, 0.3]], 7), (c, n) => (n.dot(lightIn(Y)) > 0.55 ? r.g : n.y > 0.3 || n.dot(lightIn(Y)) > 0.1 ? r.l : call(mp, c, n)), [0, T + 0.05, 0]);
    s.add(new THREE.ConeGeometry(0.045, 0.07, 4), mp, [0, T + 0.05, 0], [Math.PI, 0, 0]);
    const cap: Paint = (c, n) => (n.y < -0.3 ? r.d : n.y > 0.75 ? r.m : (Math.floor(c.y / 0.035) + sector(c, 0, 0, 8)) % 2 ? r.d : 'walnut');
    s.add(bean(0.19, 0.1, 0.19, 8, 4), cap, [0, T + 0.37, 0]);
    s.add(limb(new THREE.Vector3(0, T + 0.48, 0), new THREE.Vector3(0.05, T + 0.6, 0.01), 0.04), (c, n) => (n.y > 0.5 ? r.l : r.d));
  });
}

// DYER'S DROP (dyes): a small tub whose rim is a four-stripe rainbow band, its dye plum, one big drop standing on the dye.
function dyesTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    s.add(lathe([[0, 0], [0.16, 0], [0.19, 0.05], [0.205, 0.19], [0, 0.19]], 8), (c, n) => (n.y > 0.8 && c.y > T + 0.18 ? 'plum' : call(mp, c, n)), [0, T, 0]);
    const rainbow: PaletteName[] = ['crimson', 'gold', 'forest', 'navy'];
    s.add(hoop(0.185, 0.232, 0.075, 8), (c) => rainbow[sector(c, 0, 0, 8) % 4]!, [0, T + 0.17, 0]);
    s.add(lathe([[0, 0], [0.1, 0.02], [0.145, 0.09], [0.14, 0.17], [0.105, 0.25], [0.055, 0.33], [0.018, 0.4], [0, 0.43]], 8), (_c, n) => (n.dot(lightIn(Y)) > 0.9 ? 'cream' : n.dot(lightIn(Y)) > 0 || n.y > 0.5 ? 'plum' : 'dusk'), [0, T + 0.19, 0], [0, 0, -0.12]);
  });
}

// BONE KING'S BANE (enemies): a round shield standing tilted back, a slime blob (accent lime) splatted on it, the Bone King's blocky
// crown fallen onto its top rim.
function baneTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    const tilt = Math.PI / 2 - 0.3;
    for (const k of [-1, 1]) s.add(new THREE.CircleGeometry(0.245, 8, k * Math.PI / 2).rotateX(-k * Math.PI / 2).translate(0, k * 0.03, 0), mp, [0, T + 0.25, 0], [tilt, 0, 0]);
    s.add(hoop(0.24, 0.268, 0.066, 8), (_c, n) => (n.dot(lightIn(Y)) > 0.25 ? r.m : r.d), [0, T + 0.25, 0], [tilt, 0, 0]);
    // a cross of straps on the face (so it reads as a shield, not a coin) and the slime splat (a blob with two dark eyes)
    const face = (dz: number): number[] => [0, T + 0.25 + 0.296 * dz, 0.955 * dz];
    const strap: Paint = (_c, n) => (n.y > 0.5 || n.dot(lightIn(Y)) > 0.3 ? r.m : r.d);
    s.add(new THREE.BoxGeometry(0.07, 0.46, 0.02), strap, face(0.035), [-0.3, 0, 0]);
    s.add(new THREE.BoxGeometry(0.46, 0.07, 0.02), strap, face(0.036), [-0.3, 0, 0]);
    s.add(bean(0.1, 0.075, 0.035, 6, 3), two(Y, 'lime', 'green'), [-0.1, T + 0.15, 0.075], [-0.3, 0, 0.15]);
    for (const x of [-0.13, -0.075]) s.add(bean(0.017, 0.021, 0.01, 4, 3), 'forest', [x, T + 0.17, 0.11]);
    // the crown, askew on the top rim
    const crown: Paint = (_c, n) => (n.y < -0.3 ? r.d : n.dot(lightIn(Y)) > 0.1 || n.y > 0.5 ? r.l : r.m);
    const cx = 0.02, cy = T + 0.53;
    s.add(new THREE.CylinderGeometry(0.13, 0.12, 0.11, 6, 1), crown, [cx, cy, -0.08], [0, 0, 0.22]);
    for (let k = 0; k < 5; k++) {
      const p = Math.PI / 2 + (k * 2 * Math.PI) / 5;
      s.add(new THREE.ConeGeometry(0.042, 0.065, 3), crown, [cx + Math.cos(p) * 0.1 - 0.02, cy + 0.09 + Math.cos(p) * 0.02, -0.08 + Math.sin(p) * 0.1], [0, 0, 0.22]);
    }
    s.add(bean(0.026, 0.026, 0.016, 4, 3), 'red', [cx + 0.01, cy, 0.055]);
  });
}

// HOARD OF THE CRYPT (spoils): an open chest heaped with coins, a coin with a skull face (accent bone cream) stood on the heap.
function hoardTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    s.add(new THREE.BoxGeometry(0.42, 0.25, 0.27), (c, n) => (n.y > 0.6 ? r.l : call(mp, c, n)), [0, T + 0.125, 0]);
    for (const x of [-0.13, 0.13]) s.add(new THREE.BoxGeometry(0.045, 0.26, 0.28), (_c, n) => (n.dot(lightIn(Y)) > 0.2 ? r.m : r.d), [x, T + 0.13, 0]);
    s.add(new THREE.BoxGeometry(0.06, 0.07, 0.02), r.d, [0, T + 0.2, 0.14]);
    // the lid, open to the back
    s.add(new THREE.BoxGeometry(0.43, 0.05, 0.27), (c, n) => (n.z > 0.3 && n.y > -0.5 ? (n.dot(lightIn(Y)) > 0.4 ? 'red' : 'crimson') : n.y > 0.2 ? r.l : call(mp, c, n)), [0, T + 0.36, -0.105], [-1.25, 0, 0]);
    s.add(bean(0.19, 0.07, 0.12, 7, 3), (c, n) => (n.y > 0.5 ? r.l : r.m), [0, T + 0.26, 0.01]);
    // the skull coin
    s.add(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 8, 1), mp, [0, T + 0.45, 0.02], [Math.PI / 2 - 0.2, 0, 0]);
    const bone: Paint = (_c, n) => (n.y > 0.3 || n.dot(lightIn(Y)) > 0.3 ? 'white' : 'cream');
    s.add(bean(0.075, 0.07, 0.025, 6, 3), bone, [0, T + 0.47, 0.045], [-0.2, 0, 0]);
    s.add(bean(0.045, 0.03, 0.02, 5, 3), bone, [0, T + 0.4, 0.035], [-0.2, 0, 0]);
    for (const x of [-0.028, 0.028]) s.add(bean(0.02, 0.022, 0.012, 4, 3), 'outline', [x, T + 0.465, 0.072]);
  });
}

// MASTER'S MALLET (carpenter): a big mallet stood on its head, crimson-wrapped grip up, a tiny three-legged stool beside it.
function malletTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    s.add(new THREE.CylinderGeometry(0.1, 0.1, 0.27, 8, 1), (c, n) => (Math.abs(n.x) > 0.8 ? r.l : call(mp, c, n)), [-0.08, T + 0.1, 0], [0, 0, Math.PI / 2]);
    s.add(limb(new THREE.Vector3(-0.08, T + 0.19, 0), new THREE.Vector3(-0.1, T + 0.62, 0), 0.045), mp);
    s.add(lathe([[0.03, -0.07], [0.058, -0.055], [0.058, 0.055], [0.03, 0.07]], 6), two(Y, 'red', 'crimson'), [-0.096, T + 0.53, 0], [0, 0, 0.046]);
    // the stool
    s.add(new THREE.CylinderGeometry(0.1, 0.1, 0.045, 6, 1), (c, n) => (n.y > 0.5 ? r.l : call(mp, c, n)), [0.18, T + 0.18, 0.08]);
    for (let k = 0; k < 3; k++) {
      const p = Math.PI / 2 + (k * 2 * Math.PI) / 3;
      s.add(new THREE.CylinderGeometry(0.034, 0.034, 0.17, 3, 1, true), (_c, n) => (n.dot(lightIn(Y)) > 0 ? r.m : r.d), [0.18 + Math.cos(p) * 0.06, T + 0.08, 0.08 + Math.sin(p) * 0.06]);
    }
  });
}

// PATRON OF THE SQUARE (market): a little stall: counter, two posts, a striped awning (accent crimson) over a price tag on the counter.
function marketTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    s.add(new THREE.BoxGeometry(0.44, 0.2, 0.22), (c, n) => (n.y > 0.6 ? r.l : call(mp, c, n)), [0, T + 0.1, 0.03]);
    for (const x of [-0.19, 0.19]) s.add(new THREE.CylinderGeometry(0.036, 0.036, 0.44, 4, 1, true), mp, [x, T + 0.42, -0.06]);
    const stripes: Paint = (c, n) => ((Math.floor((c.x + 0.3) / 0.1) % 2 ? (n.y > 0.2 || n.dot(lightIn(Y)) > 0.3 ? 'red' : 'crimson') : call(mp, c, n)));
    s.add(new THREE.BoxGeometry(0.5, 0.04, 0.32, 5, 1, 1), stripes, [0, T + 0.62, 0.0], [0.38, 0, 0]);
    s.add(new THREE.BoxGeometry(0.5, 0.07, 0.025, 5, 1, 1), stripes, [0, T + 0.53, 0.15], [0.1, 0, 0]);
    // the price tag: a cream card leaning on a goods crate, with a dark hole and a dark mark
    s.add(new THREE.BoxGeometry(0.15, 0.1, 0.02), (_c, n) => (n.y > 0.3 || n.z > 0.3 ? 'cream' : 'sand'), [0.06, T + 0.26, 0.09], [-0.35, 0, -0.2]);
    s.add(bean(0.014, 0.014, 0.01, 4, 3), 'outline', [0.005, T + 0.275, 0.105]);
    s.add(new THREE.BoxGeometry(0.06, 0.02, 0.01), 'walnut', [0.08, T + 0.255, 0.105], [-0.35, 0, -0.2]);
    s.add(bean(0.06, 0.055, 0.06, 5, 3), (c, n) => (n.y > 0.3 ? r.l : call(mp, c, n)), [-0.12, T + 0.25, 0.02]);
  });
}

// THE LUCKY CLAW (claw): a claw on a short cable, three fingers closed round a round plush (accent rose) with two ears and eyes.
function clawTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    const plush = two(Y, 'rose', 'orchid');
    s.add(bean(0.16, 0.15, 0.16, 6, 4), plush, [0, T + 0.15, 0]);
    for (const x of [-0.08, 0.08]) s.add(new THREE.ConeGeometry(0.045, 0.07, 3), plush, [x, T + 0.3, 0], [0, 0, -x * 3]);
    for (const x of [-0.05, 0.05]) s.add(bean(0.02, 0.025, 0.012, 4, 3), 'outline', [x, T + 0.18, 0.138]);
    s.add(bean(0.1, 0.065, 0.1, 6, 3), (c, n) => (n.y > 0.4 ? r.l : call(mp, c, n)), [0, T + 0.45, 0]);
    s.add(limb(new THREE.Vector3(0, T + 0.48, 0), new THREE.Vector3(0, T + 0.66, 0), 0.034, 4), (_c, n) => (n.dot(lightIn(Y)) > 0 ? r.m : r.d));
    for (let k = 0; k < 3; k++) {
      const p = -Math.PI / 2 + (k * 2 * Math.PI) / 3 + 0.5;
      const top = new THREE.Vector3(Math.cos(p) * 0.07, T + 0.43, Math.sin(p) * 0.07);
      const tip = new THREE.Vector3(Math.cos(p) * 0.185, T + 0.2, Math.sin(p) * 0.185);
      s.add(limb(top, tip, 0.032, 4), mp);
    }
  });
}

// THE GREAT GRAFT (splice recipes): a small pot, two sprouts with different leaves twisting into one stem, one star flower (accent orchid).
function graftTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    s.add(lathe([[0, 0], [0.12, 0], [0.15, 0.12], [0.165, 0.16], [0, 0.15]], 6), (c, n) => (n.y > 0.8 && c.y > T + 0.14 ? 'walnut' : call(mp, c, n)), [0, T, 0]);
    s.add(limb(new THREE.Vector3(-0.07, T + 0.15, 0), new THREE.Vector3(0.025, T + 0.5, 0.01), 0.04, 4), mp);
    s.add(limb(new THREE.Vector3(0.07, T + 0.15, 0), new THREE.Vector3(-0.02, T + 0.5, -0.01), 0.04, 4), (_c, n) => (n.dot(lightIn(Y)) > 0.2 ? r.l : r.m));
    // a round leaf on one sprout, a long one on the other
    s.add(bean(0.085, 0.022, 0.05, 5, 3), (c, n) => (n.y > 0.3 ? r.l : call(mp, c, n)), [-0.13, T + 0.25, 0.02], [0, 0, 0.45]);
    s.add(bean(0.1, 0.022, 0.04, 5, 3), (c, n) => (n.y > 0.3 ? r.l : call(mp, c, n)), [0.12, T + 0.28, 0.01], [0, 0, -0.5]);
    // the star flower, facing the camera a little upward
    const petal = two(Y, 'rose', 'orchid');
    const fy = T + 0.55;
    for (let k = 0; k < 5; k++) {
      const a = Math.PI / 2 + (k * 2 * Math.PI) / 5;
      s.add(new THREE.ConeGeometry(0.06, 0.13, 3), petal, [Math.cos(a) * 0.075, fy + Math.sin(a) * 0.075, 0.02], [-0.35, 0, a - Math.PI / 2], [1, 1, 0.4]);
    }
    s.add(bean(0.05, 0.05, 0.035, 5, 3), (_c, n) => (n.y > 0.2 ? 'butter' : 'gold'), [0, fy, 0.04]);
  });
}

// SEED KEEPER'S POD (splice seeds): an open pod standing on its tip, two lips round five round seeds (accent lime) in a column.
function podTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    const lean = -0.18;
    s.add(bean(0.14, 0.31, 0.07, 7, 4), (c, n) => (n.z > 0.5 ? r.d : call(mp, c, n)), [0.0, T + 0.295, -0.04], [0, 0, lean]);
    for (const x of [-0.11, 0.11]) s.add(bean(0.035, 0.27, 0.05, 4, 3), (c, n) => (n.y > 0.4 ? r.l : call(mp, c, n)), [x, T + 0.32 + x * Math.sin(lean), 0.02], [0, 0, lean]);
    const seed = two(Y, 'lime', 'green');
    // the seeds follow the pod's lean (x shifts with height)
    for (let k = 0; k < 5; k++) {
      const y = 0.13 + k * 0.095;
      s.add(bean(0.06, 0.055, 0.055, 5, 3), seed, [Math.sin(lean) * (y - 0.32) * -1, T + y, 0.03]);
    }
    s.add(limb(new THREE.Vector3(0.05, T + 0.6, -0.04), new THREE.Vector3(0.12, T + 0.68, -0.04), 0.034, 4), mp);
  });
}

// HATTER'S STAND (hats): a round foot, a short post, a wide-brim pointed hat with a crimson band, its tip bent.
function hatTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    s.add(new THREE.CylinderGeometry(0.13, 0.15, 0.045, 8, 1), (c, n) => (n.y > 0.5 ? r.l : call(mp, c, n)), [0, T + 0.022, 0]);
    s.add(new THREE.CylinderGeometry(0.04, 0.046, 0.3, 6, 1, true), mp, [0, T + 0.19, 0]);
    s.add(new THREE.CylinderGeometry(0.26, 0.26, 0.032, 10, 1), (c, n) => (n.y > 0.5 ? r.l : call(mp, c, n)), [0, T + 0.35, 0], [-0.1, 0, 0.08]);
    s.add(new THREE.ConeGeometry(0.135, 0.36, 8), mp, [0.01, T + 0.53, -0.01], [-0.06, 0, -0.1]);
    s.add(hoop(0.105, 0.148, 0.075, 8), two(Y, 'red', 'crimson'), [0.003, T + 0.39, -0.005], [-0.08, 0, -0.06]);
  });
}

// THE GOLDEN SHEARS (wardrobe): open tailor's shears standing points down on a thread spool (accent crimson thread).
function shearsTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    const spool: Paint = (c, n) => (Math.hypot(c.x, c.z) < 0.125 && c.y > T + 0.04 && c.y < T + 0.165 ? (n.dot(lightIn(Y)) > 0.1 ? 'red' : 'crimson') : n.y > 0.6 ? r.l : call(mp, c, n));
    s.add(lathe([[0, 0], [0.15, 0], [0.155, 0.04], [0.11, 0.045], [0.11, 0.16], [0.155, 0.165], [0.15, 0.2], [0, 0.2]], 6), spool, [0, T, 0]);
    // two flat blades crossing at the pivot, points on the spool, handle loops above
    for (const side of [-1, 1]) {
      const tip = new THREE.Vector3(side * 0.07, T + 0.2, 0.02), end = new THREE.Vector3(-side * 0.05, T + 0.49, 0.02);
      const mid = tip.clone().add(end).multiplyScalar(0.5);
      const ang = Math.atan2(end.x - tip.x, end.y - tip.y);
      s.add(new THREE.ConeGeometry(0.045, tip.distanceTo(end), 4), mp, [mid.x, mid.y, mid.z + side * 0.01], [0, 0, -ang + Math.PI], [1, 1, 0.35]);
      s.add(new THREE.TorusGeometry(0.058, 0.024, 3, 6), (c, n) => (n.y > 0.3 ? r.l : call(mp, c, n)), [-side * 0.08, T + 0.55, 0.02]);
    }
    s.add(bean(0.03, 0.03, 0.03, 4, 3), r.l, [0, T + 0.385, 0.045]);
  });
}

// WAYFARER'S CAIRN (landmarks): four flat stones stacked smaller toward the top, a pole with a crimson pennant.
function cairnTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    const stone: Paint = (c, n) => (n.y > 0.55 ? r.l : n.y < -0.4 ? r.d : call(mp, c, n));
    s.add(bean(0.22, 0.07, 0.18, 7, 3), stone, [0, T + 0.07, 0]);
    s.add(bean(0.17, 0.065, 0.14, 7, 3), stone, [0.02, T + 0.19, -0.01], [0, 0.5, 0.05]);
    s.add(bean(0.13, 0.06, 0.11, 6, 3), stone, [-0.01, T + 0.3, 0.01], [0, -0.3, -0.06]);
    s.add(bean(0.09, 0.05, 0.08, 6, 3), stone, [0.01, T + 0.395, 0], [0, 0.2, 0.04]);
    s.add(limb(new THREE.Vector3(0.01, T + 0.42, 0), new THREE.Vector3(0.01, T + 0.72, 0), 0.034, 4), (_c, n) => (n.dot(lightIn(Y)) > 0 ? r.m : r.d));
    s.add(new THREE.ConeGeometry(0.06, 0.19, 3), two(Y, 'red', 'crimson'), [0.115, T + 0.66, 0], [0, 0, -Math.PI / 2 - 0.12], [1, 1, 0.35]);
  });
}

// GLIMMER KEEPER (lanterns): a small square lantern: foot, four corner posts, a pyramid roof, a ring, a round soft flame (accent butter).
function lanternTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    const lit: Paint = (c, n) => (n.y > 0.5 ? r.l : call(mp, c, n));
    s.add(new THREE.CylinderGeometry(0.15, 0.165, 0.06, 4, 1), lit, [0, T + 0.03, 0], [0, Math.PI / 4, 0]);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) s.add(new THREE.BoxGeometry(0.04, 0.3, 0.04), mp, [x * 0.095, T + 0.21, z * 0.095]);
    s.add(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 4, 1), lit, [0, T + 0.37, 0], [0, Math.PI / 4, 0]);
    s.add(new THREE.ConeGeometry(0.15, 0.15, 4), lit, [0, T + 0.46, 0], [0, Math.PI / 4, 0]);
    s.add(new THREE.TorusGeometry(0.05, 0.022, 3, 6), lit, [0, T + 0.58, 0]);
    s.add(bean(0.075, 0.1, 0.075, 6, 4), (_c, n) => (n.y > 0.2 || n.dot(lightIn(Y)) > 0.4 ? 'white' : 'butter'), [0, T + 0.15, 0]);
  });
}

// THE POCKET BARREL (bronze / silver / golden by tier): the game's own small barrel upright (hoops, a tap), a laurel wreath (accent
// green leaves) round its front; the golden tier wears a star on its lid.
function barrelTopper(withStar: boolean): (g: THREE.Group, metal: Metal) => void {
  return (g, metal) => topper(g, metal, Y, (s, mp) => {
    const r = RAMPS[metal];
    const H = 0.6;
    // a straight-sided barrel (round 2 critic: the 6-ring bulge read as an egg) with two dark hoops standing proud
    s.add(lathe([[0, 0], [0.185, 0], [0.215, H * 0.5], [0.185, H], [0, H]], 8), (c, n) => (n.y > 0.8 ? r.l : call(mp, c, n)), [0, T, 0]);
    const hoop: Paint = (_c, n) => (n.dot(lightIn(Y)) > 0.25 ? r.m : r.d);
    for (const [y, rr] of [[0.1, 0.196], [0.9, 0.196]] as const) s.add(new THREE.CylinderGeometry(rr, rr, 0.045, 8, 1, true), hoop, [0, T + H * y, 0]);
    s.add(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 4, 1), mp, [0, T + 0.12, 0.215], [Math.PI / 2, 0, 0]);
    // the laurel: two branches of pointed leaves (faceted, tangent to the arc) curving up round the front from the bottom, open at the top
    const leaf: Paint = (_c, n) => (n.y > 0.3 || n.dot(lightIn(Y)) > 0.35 ? 'lime' : n.y < -0.4 ? 'forest' : 'green');
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.62;
      const ry = 0.15, cyw = T + 0.31;
      s.add(new THREE.OctahedronGeometry(1, 0), leaf, [Math.cos(a) * ry, cyw + Math.sin(a) * ry, 0.2 - Math.abs(Math.cos(a)) * 0.04], [0, 0, a + Math.PI / 2 + (k % 2 ? 0.35 : -0.35)], [0.075, 0.032, 0.03]);
    }
    if (withStar) s.add(star(0.09, 0.042, 0.045), (_c, n) => (n.z > 0.5 || n.y > 0.5 ? r.l : r.m), [0, T + H + 0.06, 0]);
  });
}

const TOPPERS: Record<string, (g: THREE.Group, m: Metal) => void> = {
  trophy_land_fish: creelTopper,
  trophy_forester: acornTopper,
  trophy_dyes: dyesTopper,
  trophy_enemies: baneTopper,
  trophy_spoils: hoardTopper,
  trophy_carpenter: malletTopper,
  trophy_market: marketTopper,
  trophy_claw: clawTopper,
  trophy_splice_recipes: graftTopper,
  trophy_splice_seeds: podTopper,
  trophy_hats: hatTopper,
  trophy_wardrobe: shearsTopper,
  trophy_landmarks: cairnTopper,
  trophy_lanterns: lanternTopper,
  trophy_barrel_bronze: barrelTopper(false),
  trophy_barrel_silver: barrelTopper(false),
  trophy_barrel_gold: barrelTopper(true),
  trophy_fish: fishTopper,
  trophy_flotsam: bootTopper,
  trophy_crops: cropsTopper,
  trophy_ores: oresTopper,
  trophy_brews: brewsTopper,
  trophy_cellar: cellarTopper,
  trophy_dishes: dishesTopper,
  trophy_blocks: blocksTopper,
};

/** Builds one trophy (plinth + topper) for a furniture id. */
export function trophy(id: string): Build {
  return (g) => {
    const metal = trophyMetal(id);
    const s = new SoftPart();
    plinth(s, metal);
    g.add(s.mesh(softMat(), SHADE));
    TOPPERS[id]!(g, metal);
  };
}

/** All 25 trophies (round 1: 8 set toppers; TP5 round 2: the other 14 sets + the 3 Pocket Barrel tiers). */
export const TROPHY_MODELS: Record<string, Build> = Object.fromEntries(Object.keys(TOPPERS).map((id) => [id, trophy(id)]));
