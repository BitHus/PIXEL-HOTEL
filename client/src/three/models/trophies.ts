// TROPHIES ART ROUND 1 (TP3, docs/PLAN-TROPHIES-4DEC.md 3): every trophy = ONE shared walnut PLINTH with a metal name plate + its OWN
// TOPPER cast in the set's metal (rank: rare = bronze, ultra_rare = silver, legendary = gold; read from the furniture data) with ONE
// accent colour. Built with the softBake kit (smooth primitives, a tone per triangle, baked height occlusion, one shared material):
// plinth and topper bake into ONE mesh = one draw call, <= 260 triangles. 1 cell, about 40 px tall. Original designs (no two-handled cups).
// Toppers are built in their own frame; `yaw` turns a topper so its side profile faces the default camera (x = screen right at pi / 4).
import * as THREE from 'three';
import { getFurnitureType, type PaletteName } from '@pixel-hotel/shared';
import { bean, capsule, heightShade, SoftPart, softMat, type Paint } from './softBake.ts';
import type { Build } from './common.ts';

export type Metal = 'bronze' | 'silver' | 'gold';
/** Shadow / body / light / glint tones per metal; `crease` = the colour in the low undersides (verdigris on bronze). */
const RAMPS: Record<Metal, { d: PaletteName; m: PaletteName; l: PaletteName; g: PaletteName; crease: PaletteName }> = {
  bronze: { d: 'oak', m: 'clay', l: 'sand', g: 'cream', crease: 'green' },
  silver: { d: 'steel', m: 'silver', l: 'white', g: 'white', crease: 'slate' },
  gold: { d: 'orange', m: 'gold', l: 'butter', g: 'white', crease: 'orange' },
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
const MAT = (): THREE.MeshStandardMaterial => softMat(0.55, 0.25);
const SHADE = heightShade(0, 1.3, 0.74, 1.08);

/** Light from the screen's top-left at the default camera, in a frame turned by `yaw`. */
function lightIn(yaw: number): THREE.Vector3 {
  return new THREE.Vector3(-0.42, 0.78, 0.42).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
}

/** Metal by the face: light on top, shadow facing down, the crease tone at the very bottom, a white glint facing the light. */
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

/** A capsule from a to b. */
function limb(a: THREE.Vector3, b: THREE.Vector3, r: number, radial = 4): THREE.BufferGeometry {
  const g = capsule(r, Math.max(0.01, a.distanceTo(b)), radial, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

/** THE SHARED PLINTH: a low walnut foot, rounded square (4-sided lathe turned to face front), bevelled, a metal name plate on the front. */
export function plinth(s: SoftPart, metal: Metal): void {
  const foot = lathe([[0, 0], [0.47, 0], [0.48, 0.13], [0.43, 0.17], [0.4, 0.24], [0.37, PLINTH_TOP], [0, PLINTH_TOP]], 4).rotateY(Math.PI / 4);
  s.add(foot, (c, n) => (n.y > 0.6 ? (c.y > 0.2 ? 'oak' : 'walnut') : n.y < -0.5 ? 'outline' : 'walnut'));
  // the name plate (bevel lit at its top)
  s.add(new THREE.BoxGeometry(0.34, 0.075, 0.03), metalPaint(metal, 0, 0.9), [0, 0.07, 0.335]);
}

/** One topper, turned by yaw: its own SoftPart so its paint sees the light in its own frame. */
function topper(g: THREE.Group, metal: Metal, yaw: number, build: (s: SoftPart, mp: Paint) => void, k = TOPPER_SCALE): void {
  const s = new SoftPart();
  build(s, metalPaint(metal, yaw));
  // scaled about the plinth top (designed small, shown big: the topper is the read)
  const mesh = s.mesh(MAT(), (y) => SHADE(T + (y - T) * k));
  mesh.rotation.y = yaw;
  mesh.scale.setScalar(k);
  mesh.position.y = T - T * k;
  g.add(mesh);
}

/** Paints one triangle with a Paint. */
const call = (p: Paint, c: THREE.Vector3, n: THREE.Vector3): PaletteName => (typeof p === 'string' ? p : p(c, n));

/** Water: a pale top and a deeper side. */
const water: Paint = (_c, n) => (n.y > 0.45 ? 'cyan' : 'sky');
const T = PLINTH_TOP;

// THE OLD KING'S CATCH (fish): a fat barbel leaping out of a splash in an arc, a small crown on its head. Built along x (head right, up).
function fishTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Math.PI / 4, (s, mp) => {
    s.add(bean(0.16, 0.11, 0.14, 7, 4), water, [-0.08, T + 0.08, 0]);
    s.add(bean(0.23, 0.13, 0.11, 7, 4), mp, [0.02, T + 0.36, 0], [0, 0, 0.72]);
    // forked tail dipping into the splash
    s.add(bean(0.1, 0.045, 0.04, 5, 3), mp, [-0.15, T + 0.17, 0.03], [0, 0, 1.35]);
    s.add(bean(0.1, 0.045, 0.04, 5, 3), mp, [-0.11, T + 0.15, -0.03], [0, 0, 0.35]);
    // dorsal fin (a soft wedge on the back)
    s.add(new THREE.ConeGeometry(0.06, 0.12, 4), mp, [-0.1, T + 0.42, 0], [0, 0, 0.72], [1, 1, 0.45]);
    // the eye on the camera side
    s.add(bean(0.026, 0.026, 0.02, 4, 3), 'outline', [0.13, T + 0.51, 0.085]);
    // the crown: a bright band with four points, sat on the head (butter, so it reads against the gold body)
    const cx = 0.06, cy = T + 0.6;
    const crown: Paint = (_c, n) => (n.y < -0.3 ? 'orange' : 'butter');
    s.add(new THREE.CylinderGeometry(0.085, 0.07, 0.07, 6, 1, true), crown, [cx, cy, 0], [0, 0, 0.15]);
    for (let k = 0; k < 4; k++) {
      const p = Math.PI / 4 + (k * Math.PI) / 2;
      s.add(new THREE.ConeGeometry(0.028, 0.06, 4), crown, [cx + Math.cos(p) * 0.065 - 0.018, cy + 0.06 + Math.cos(p) * 0.01, Math.sin(p) * 0.065], [0, 0, 0.15]);
    }
  });
}

// THE BRONZED BOOT (flotsam, cast in silver): an old boot, toe right, a cuff folded at the top, a small fish (accent) peeking out.
function bootTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, Math.PI / 4, (s, mp) => {
    s.add(bean(0.2, 0.1, 0.12, 7, 4), (c, n) => (n.y < -0.5 ? RAMPS[metal].d : call(mp, c, n)), [0.06, T + 0.09, 0]);
    s.add(new THREE.CylinderGeometry(0.115, 0.13, 0.38, 7, 1), mp, [-0.06, T + 0.27, 0], [0, 0, -0.08]);
    s.add(new THREE.CylinderGeometry(0.145, 0.135, 0.08, 7, 1, true), mp, [-0.075, T + 0.45, 0], [0, 0, -0.08]);
    // the fish peeking out, nose up, with one eye
    s.add(bean(0.07, 0.12, 0.065, 6, 4), (_c, n) => (n.y > 0.5 ? 'cyan' : 'sky'), [-0.09, T + 0.5, 0.01], [0, 0, 0.3]);
    s.add(bean(0.022, 0.022, 0.018, 4, 3), 'outline', [-0.11, T + 0.57, 0.06]);
  });
}

// HARVEST SHEAF (crops): a bundle of stalks with a crimson tie fanning into three grain ears, a turnip and a ribbed pumpkin at its foot.
function cropsTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, 0, (s, mp) => {
    const r = RAMPS[metal];
    s.add(new THREE.CylinderGeometry(0.06, 0.12, 0.3, 6, 1), mp, [-0.03, T + 0.15, -0.05]);
    s.add(new THREE.CylinderGeometry(0.088, 0.09, 0.05, 6, 1, true), (_c, n) => (n.dot(lightIn(0)) > 0.2 ? 'red' : 'crimson'), [-0.03, T + 0.19, -0.05]);
    // the ears: grain rings in light / body bands
    const grain: Paint = (c, n) => (n.y < -0.4 ? r.d : Math.floor(c.y / 0.04) % 2 ? r.l : r.d);
    for (const [a, b] of [[-0.85, 0.1], [-0.42, -0.12], [0, 0.05], [0.42, -0.12], [0.85, 0.1]] as const) {
      s.add(bean(0.05, 0.15, 0.05, 5, 3), grain, [-0.03 - Math.sin(a) * 0.12, T + 0.41 - Math.abs(a) * 0.06, -0.05 + b * 0.4], [b, 0, a]);
    }
    s.add(bean(0.085, 0.08, 0.085, 5, 3), (c, n) => (c.y > T + 0.085 && n.y > -0.2 ? (n.dot(lightIn(0)) > 0.3 ? 'red' : 'crimson') : call(mp, c, n)), [0.15, T + 0.075, 0.12]);
    s.add(new THREE.ConeGeometry(0.045, 0.11, 4), (_c, n) => (n.y > 0 ? r.l : r.m), [0.15, T + 0.19, 0.12]);
    s.add(bean(0.13, 0.085, 0.13, 7, 3), (c, n) => (n.y > -0.5 && n.y < 0.75 && Math.floor((Math.atan2(c.z - 0.12, c.x + 0.12) + Math.PI) / (Math.PI / 3.5)) % 2 ? r.d : call(mp, c, n)), [-0.12, T + 0.08, 0.12]);
    s.add(new THREE.CylinderGeometry(0.02, 0.025, 0.07, 3, 1, true), mp, [-0.12, T + 0.18, 0.12]);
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
    s.add(new THREE.OctahedronGeometry(1, 0), gem, [0, T + 0.3, 0.02], [0, 0.4, 0.12], [0.09, 0.24, 0.09]);
    s.add(new THREE.OctahedronGeometry(1, 0), gem, [0.07, T + 0.23, 0.06], [0, 0.2, -0.5], [0.05, 0.13, 0.05]);
    s.add(new THREE.OctahedronGeometry(1, 0), gem, [-0.06, T + 0.21, 0.07], [0, 0.6, 0.6], [0.045, 0.11, 0.045]);
    s.add(bean(0.06, 0.045, 0.06, 5, 3), mp, [0.05, T + 0.03, 0.17]);
  });
}

// FIRST ROUND (brews): a fat tankard with two hoops and a side handle, foam spilling as three soft balls (accent cream).
function brewsTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, 0, (s, mp) => {
    const r = RAMPS[metal];
    s.add(new THREE.CylinderGeometry(0.15, 0.165, 0.42, 8, 1), mp, [0, T + 0.21, 0]);
    for (const y of [0.07, 0.35]) s.add(new THREE.CylinderGeometry(0.172, 0.172, 0.045, 8, 1, true), (_c, n) => (n.dot(lightIn(0)) > 0.3 ? r.m : r.d), [0, T + y, 0]);
    s.add(new THREE.TorusGeometry(0.1, 0.035, 4, 6, Math.PI), mp, [0.16, T + 0.22, 0.06], [0, Math.PI / 4, -Math.PI / 2]);
    const foam: Paint = (_c, n) => (n.y > 0.2 ? 'white' : 'cream');
    s.add(bean(0.1, 0.075, 0.1, 6, 4), foam, [-0.03, T + 0.45, -0.01]);
    s.add(bean(0.075, 0.06, 0.075, 6, 3), foam, [0.08, T + 0.43, 0.05]);
    s.add(bean(0.07, 0.065, 0.07, 6, 3), foam, [-0.06, T + 0.43, 0.09]);
  });
}

// CELLAR MASTER'S CASK (cellar): a small keg on its side in a cradle, a tap on the camera-side end and one red drop under it.
function cellarTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, 0, (s, mp) => {
    const r = RAMPS[metal];
    const y0 = T + 0.28;
    const keg = lathe([[0, 0], [0.15, 0], [0.175, 0.07], [0.19, 0.19], [0.175, 0.31], [0.15, 0.38], [0, 0.38]], 6).translate(0, -0.19, 0).rotateZ(-Math.PI / 2);
    s.add(keg, (c, n) => {
      if (Math.abs(c.x) > 0.17 && Math.abs(n.x) > 0.8) return r.l; // the end caps
      if (Math.abs(Math.abs(c.x) - 0.13) < 0.035) return n.y > 0.3 ? r.m : r.d; // the hoops
      return call(mp, c, n);
    }, [-0.02, y0, -0.02]);
    for (const x of [-0.1, 0.06]) s.add(new THREE.CylinderGeometry(0.19, 0.19, 0.035, 6, 1, true), (_c, n) => (n.y > 0.4 ? r.m : r.d), [x, y0, -0.02], [0, 0, Math.PI / 2]);
    for (const x of [-0.13, 0.11]) s.add(new THREE.BoxGeometry(0.07, 0.15, 0.3), mp, [x, T + 0.075, -0.02]);
    // tap: a stub out of the end, a spout down, one drop
    s.add(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 5), mp, [0.21, y0 - 0.04, -0.02], [0, 0, Math.PI / 2]);
    s.add(new THREE.CylinderGeometry(0.025, 0.02, 0.06, 5), mp, [0.24, y0 - 0.08, -0.02]);
    s.add(bean(0.03, 0.045, 0.03, 5, 4), (_c, n) => (n.y > 0.3 ? 'red' : 'crimson'), [0.24, T + 0.05, -0.02]);
  });
}

// THE GOLDEN LADLE (dishes): a round pot with a stew top, a ladle standing in it, three rising puffs of steam (accent white).
function dishesTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, 0, (s, mp) => {
    s.add(lathe([[0, 0], [0.13, 0], [0.19, 0.07], [0.2, 0.15], [0.17, 0.2], [0.195, 0.24], [0, 0.22]], 7), (c, n) => (c.y > T + 0.215 && n.y > 0.8 && Math.hypot(c.x, c.z) < 0.15 ? 'orange' : call(mp, c, n)), [0, T, 0]);
    s.add(limb(new THREE.Vector3(-0.02, T + 0.18, 0), new THREE.Vector3(0.13, T + 0.54, -0.06), 0.036), mp);
    s.add(bean(0.05, 0.045, 0.05, 5, 3), mp, [0.135, T + 0.57, -0.06]);
    const steam: Paint = (_c, n) => (n.y > -0.2 ? 'white' : 'silver');
    s.add(bean(0.075, 0.06, 0.075, 5, 3), steam, [-0.06, T + 0.33, 0.03]);
    s.add(bean(0.06, 0.05, 0.06, 5, 3), steam, [-0.1, T + 0.45, 0.02]);
    s.add(bean(0.045, 0.04, 0.045, 5, 3), steam, [-0.06, T + 0.55, 0.01]);
  });
}

// BUILDER'S CORNERSTONE (blocks): three rounded blocks stair-stepped (1 + 2, the stack max of 3), a trowel with a crimson grip leaning on them.
function blocksTopper(g: THREE.Group, metal: Metal): void {
  topper(g, metal, 0, (s, mp) => {
    const r = RAMPS[metal];
    const block = (): THREE.BufferGeometry => lathe([[0, 0], [0.15, 0], [0.17, 0.02], [0.17, 0.22], [0.15, 0.24], [0, 0.24]], 4).rotateY(Math.PI / 4);
    const face: Paint = (c, n) => (n.y > 0.6 ? r.l : n.y < -0.5 ? r.d : call(mp, c, n));
    s.add(block(), face, [-0.12, T, 0.04]);
    s.add(block(), face, [0.12, T, -0.04]);
    s.add(block(), face, [0.12, T + 0.245, -0.04]);
    // the trowel: a flat diamond blade on the low block's front, its handle up and out
    s.add(new THREE.ConeGeometry(0.075, 0.18, 4), mp, [-0.06, T + 0.3, 0.13], [0, Math.PI / 4, 0.5], [1, 1, 0.22]);
    s.add(limb(new THREE.Vector3(-0.1, T + 0.38, 0.13), new THREE.Vector3(-0.17, T + 0.5, 0.13), 0.026), (_c, n) => (n.y > 0.3 ? 'red' : 'crimson'));
  });
}

const TOPPERS: Record<string, (g: THREE.Group, m: Metal) => void> = {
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
    g.add(s.mesh(MAT(), SHADE));
    TOPPERS[id]!(g, metal);
  };
}

/** Round 1: the 8 trophies with their own topper (the rest keep the placeholder boxes until TP4). */
export const TROPHY_MODELS: Record<string, Build> = Object.fromEntries(Object.keys(TOPPERS).map((id) => [id, trophy(id)]));
