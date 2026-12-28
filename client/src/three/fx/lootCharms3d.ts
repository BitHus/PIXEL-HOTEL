// ICON AUDIT 4 DEC, LOOT CHARMS R1 (owner 4 Dec: "the gem and the 3D charm icons are the benchmark; slime-like items looked OK but are
// not the same style"): the monster drops, the valuables, the dyes and the dungeon key / gold / potion leave their pixel PNGs and are
// BAKED charms in the material family (fx/iconBake.ts, node e2e/tools/icon-bake.mjs --set=material). Rules as materialCharms3d.ts:
// one object, 3 tones of ONE ramp (k.d / k.m / k.l) + ONE accent (k.a), light top-left (the bake rig), no outline, no podium, chunky
// parts (nothing under 2 px at 32 px). 'face' = a flat thing turned to the camera (roll = its lean); 'stand' = a solid thing upright.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { skullGeo } from '../models/skull.ts';
import { C, ca, co, cy, ext, line, rb, sp, to, xf, type Part, type Ramp, type Shape, type V3 } from './charmGeo.ts';

const PI = Math.PI;
type Pt = readonly [number, number];
/** The top part of a sphere (0 .. frac of the half from the pole). */
const cap = (r: number, frac: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 24, 12, 0, PI * 2, 0, (PI / 2) * frac);
const facet = (r: number): THREE.BufferGeometry => new THREE.IcosahedronGeometry(r, 1);

/** A heart outline (the classic curve), about 2 units wide, point down. */
function heartPts(s = 1): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < 48; i++) {
    const t = (i / 48) * PI * 2;
    out.push([(16 * Math.sin(t) ** 3 * s) / 17, ((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s) / 17]);
  }
  return out;
}
/** A three-point crown outline (band at the bottom), about 1 wide. */
const CROWN: Pt[] = [[-0.5, -0.3], [0.5, -0.3], [0.5, 0.3], [0.28, 0.05], [0, 0.42], [-0.28, 0.05], [-0.5, 0.3]];

/** A dog-bone: one shaft, two knobs at each end; `band` puts a ring (accent) near each end. */
function boneParts(k: Ramp, band: boolean, s = 1): Part[] {
  const out: Part[] = [
    { geo: ca(0.15 * s, 1.3 * s), c: k.m },
    { geo: ca(0.06 * s, 1.1 * s), c: k.l, p: [-0.07 * s, 0.02, 0.12 * s] },
  ];
  for (const y of [-0.82, 0.82]) {
    for (const x of [-0.17, 0.17]) out.push({ geo: sp(0.24 * s), c: k.m, p: [x * s, y * s, 0] });
    out.push({ geo: sp(0.1 * s), c: k.l, p: [-0.2 * s, (y + 0.08) * s, 0.16 * s] });
    if (band) out.push({ geo: to(0.18 * s, 0.07 * s), c: k.a ?? C.amber, p: [0, (y * 0.68) * s, 0], r: [PI / 2, 0, 0] });
  }
  if (!band) out.push({ geo: sp(0.09 * s), c: k.a ?? C.sand, p: [0.08 * s, -0.25 * s, 0.13 * s], s: [1, 1.6, 0.6] });
  return out;
}

function bone(k: Ramp): Part[] {
  return boneParts(k, false);
}
/** ROYAL BONE: the bigger bone of the Bone King, two gold cuffs (accent). */
function royalBone(k: Ramp): Part[] {
  return [...boneParts(k, true, 1.1), { geo: sp(0.12), c: k.d, p: [0.05, 0.1, 0.15], s: [0.7, 2.2, 0.5] }];
}

/** BONE DUST: a soft heap of pale powder (k.m), a darker foot ring (k.d), one bone chip on top (k.l), sandy specks (accent). */
function boneDust(k: Ramp): Part[] {
  // critic R1: a smooth dome read as a bread bun; now a peaked, lumpy heap with a whole bone leaning on its front and dark grit
  const out: Part[] = [
    { geo: cy(0.82, 0.86, 0.1, 32), c: k.d, p: [0, -0.66, 0] },
    { geo: co(0.78, 1.15, 32), c: k.m, p: [-0.08, -0.06, -0.05] },
    { geo: sp(0.3), c: k.m, p: [-0.45, -0.5, 0.3] },
    { geo: sp(0.26), c: k.m, p: [0.42, -0.52, 0.32] },
    { geo: sp(0.16), c: k.l, p: [-0.3, 0.05, 0.22], s: [1, 1.4, 0.8] },
  ];
  // the bone (its own small dog-bone) leaning on the heap
  for (const part of boneParts(k, false, 0.6)) {
    const [x, y, z] = part.p ?? [0, 0, 0];
    // rotate the bone's picture-plane parts by -30 degrees and lean them on the front of the heap
    const a = -0.55;
    out.push({ ...part, c: part.c === k.m ? k.l : part.c, p: [x * Math.cos(a) - y * Math.sin(a) + 0.05, x * Math.sin(a) + y * Math.cos(a) - 0.25, z + 0.6], r: [0, 0, a] });
  }
  for (const [x, y, z] of [[0.35, -0.3, 0.55], [-0.15, -0.5, 0.7], [0.6, -0.55, 0.15], [-0.62, -0.3, 0.1]] as const) out.push({ geo: sp(0.07), c: k.d, p: [x, y, z] });
  for (const [x, z] of [[0.7, 0.5], [-0.75, 0.55]] as const) out.push({ geo: sp(0.08), c: k.a ?? C.sand, p: [x, -0.6, z] });
  return out;
}

/** STICKY CORE: a ball of slime (k.m) with drips (k.d), a glowing core peeking through the front (accent), lime bubbles (k.l). */
function stickyCore(k: Ramp): Part[] {
  return [
    { geo: sp(0.68), c: k.m, s: [1.05, 0.95, 1] },
    // critic R1: the core hid inside the ball; now a window in the slime (dark rim) with the glowing core sitting in it, facing the camera
    { geo: to(0.3, 0.07), c: k.d, p: [0.34, -0.06, 0.5], r: [0, 0.75, 0] },
    { geo: sp(0.3), c: k.a ?? C.butter, p: [0.32, -0.06, 0.48] },
    { geo: sp(0.09), c: k.l, p: [0.3, 0.06, 0.74] },
    { geo: ca(0.09, 0.26), c: k.d, p: [-0.38, -0.66, 0.2] },
    { geo: sp(0.12), c: k.d, p: [-0.38, -0.86, 0.2] },
    { geo: ca(0.07, 0.14), c: k.d, p: [0.3, -0.66, 0.3] },
    { geo: sp(0.17), c: k.l, p: [-0.32, 0.36, 0.42] },
    { geo: sp(0.09), c: k.l, p: [0.4, 0.38, 0.4] },
    { geo: sp(0.08), c: k.l, p: [-0.55, -0.05, 0.4] },
  ];
}

/** ROYAL JELLY: a squat jar of golden jelly (k.m), a cork lid (accent), a little crown of points on the lid (k.l). */
function royalJelly(k: Ramp): Part[] {
  const out: Part[] = [
    { geo: cy(0.55, 0.5, 0.95, 28), c: k.m, p: [0, -0.15, 0] },
    { geo: cy(0.56, 0.56, 0.12, 28), c: k.d, p: [0, -0.56, 0] },
    { geo: to(0.47, 0.07), c: k.l, p: [0, 0.34, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.44, 0.44, 0.24, 28), c: k.a ?? C.oak, p: [0, 0.48, 0] },
    { geo: rb(0.12, 0.6, 0.1, 0.04), c: k.l, p: [-0.3, -0.05, 0.44], r: [0, -0.5, 0] },
    { geo: sp(0.07), c: k.l, p: [-0.3, 0.33, 0.47] },
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i * PI * 2) / 5;
    out.push({ geo: co(0.08, 0.24, 6), c: k.l, p: [0.26 * Math.cos(a), 0.72, -0.26 * Math.sin(a)] });
  }
  return out;
}

/** BAT WING: a scalloped leather membrane (k.m) on rose finger bones (k.l), a dark lower panel (k.d), a pale claw at the wrist (accent). */
function batWing(k: Ramp): Part[] {
  const wing: Pt[] = [[-1.0, 0.35], [-0.4, 0.78], [0.3, 0.84], [1.0, 0.58], [0.78, -0.12], [0.48, 0.05], [0.26, -0.45], [0.0, -0.22], [-0.26, -0.72], [-0.46, -0.32], [-0.78, -0.55], [-0.86, -0.02]];
  const root: Pt = [-0.92, 0.38];
  const out: Part[] = [
    { geo: ext(wing, 0.1, 0.04), c: k.m },
    { geo: ext(xf([[-0.8, -0.1], [-0.3, -0.05], [0.2, -0.3], [0.6, -0.05], [0.5, 0.2], [-0.6, 0.2]], 1, 0, 0), 0.04, 0.02), c: k.d, p: [0, 0, 0.06] },
    ...line(root[0], root[1], 0.95, 0.6, 0.075, k.l, 0.1),
    ...line(root[0], root[1], 0.78, -0.1, 0.05, k.l, 0.1),
    ...line(root[0], root[1], 0.26, -0.42, 0.05, k.l, 0.1),
    ...line(root[0], root[1], -0.26, -0.68, 0.05, k.l, 0.1),
    { geo: co(0.09, 0.3, 8), c: k.a ?? C.cream, p: [-1.0, 0.56, 0.1], r: [0, 0, 0.5] },
    { geo: sp(0.12), c: k.l, p: [root[0], root[1], 0.1] },
  ];
  return out;
}

/** ECHO FANG: one curved fang (k.m) with a steel root band (k.d), a white ridge (k.l) and two echo arcs beside it (accent). */
function echoFang(k: Ramp): Part[] {
  // critic R1: the straight thick slab read as a blade; now a hooked, tapering ivory fang with a gum-dark root
  const fang: Pt[] = [[-0.34, 0.85], [0.36, 0.85], [0.48, 0.35], [0.42, -0.2], [0.2, -0.62], [-0.2, -0.92], [-0.55, -1.0], [-0.22, -0.62], [-0.04, -0.2], [-0.12, 0.35]];
  return [
    { geo: ext(fang, 0.22, 0.12), c: k.m },
    { geo: rb(0.86, 0.26, 0.42, 0.1), c: k.d, p: [0.01, 0.86, 0] },
    ...line(0.22, 0.55, 0.1, -0.4, 0.06, k.l, 0.2),
    { geo: to(0.42, 0.05, PI * 0.55), c: k.a ?? C.sky, p: [0.3, -0.2, 0], r: [0, 0, -PI * 0.3] },
    { geo: to(0.66, 0.05, PI * 0.5), c: k.a ?? C.sky, p: [0.3, -0.2, 0], r: [0, 0, -PI * 0.27] },
  ];
}

/** MOON MEMBRANE: a thin wavy silver sheet (k.m) with folds (k.l), a plum hem (k.d) and a crescent moon pressed in it (accent). */
function moonMembrane(k: Ramp): Part[] {
  const sheet: Pt[] = [[-0.85, -0.7], [-0.2, -0.85], [0.5, -0.72], [0.9, -0.85], [0.78, -0.15], [0.92, 0.5], [0.85, 0.85], [0.2, 0.72], [-0.45, 0.88], [-0.9, 0.78], [-0.78, 0.1]];
  const moon: Pt[] = [];
  for (let i = 0; i <= 16; i++) { const a = PI * 0.25 + (i / 16) * PI * 1.5; moon.push([0.38 * Math.cos(a), 0.38 * Math.sin(a)]); }
  for (let i = 16; i >= 0; i--) { const a = PI * 0.38 + (i / 16) * PI * 1.24; moon.push([0.16 + 0.3 * Math.cos(a), 0.3 * Math.sin(a)]); }
  return [
    { geo: ext(sheet, 0.08, 0.04), c: k.m },
    { geo: ext(xf(sheet, 1.06, 0.02, -0.02), 0.04, 0.02), c: k.d, p: [0, 0, -0.06] },
    ...line(-0.7, 0.55, -0.1, -0.6, 0.05, k.l, 0.08),
    ...line(0.55, 0.65, 0.65, -0.6, 0.045, k.l, 0.08),
    { geo: ext(moon, 0.06, 0.03), c: k.a ?? C.orchid, p: [0.05, 0.05, 0.1] },
  ];
}

/** NIGHT PEARL: a deep navy pearl (k.m) with a sky glint (k.l) in an open steel shell (k.d), two cyan sparkles (accent). */
function nightPearl(k: Ramp): Part[] {
  const sparkle = (p: V3, s: number): Part => ({ geo: co(0.08 * s, 0.4 * s, 4), c: k.a ?? C.cyan, p, s: [1, 1, 0.4] });
  return [
    { geo: cap(0.95, 1), c: k.d, p: [0, -0.32, 0], r: [PI, 0, 0], s: [1, 0.45, 0.9] },
    { geo: to(0.92, 0.07), c: k.d, p: [0, -0.32, 0], r: [PI / 2, 0, 0], s: [1, 0.9, 1] },
    { geo: cap(0.9, 1), c: k.d, p: [0, -0.18, -0.55], r: [-1.25, 0, 0], s: [1, 0.35, 0.9] },
    { geo: sp(0.52), c: k.m, p: [0, 0.12, 0.08] },
    { geo: sp(0.16), c: k.l, p: [-0.2, 0.34, 0.36], s: [1.2, 1, 0.7] },
    { geo: sp(0.07), c: k.l, p: [0.18, -0.06, 0.48] },
    sparkle([0.72, 0.62, 0.2], 1),
    sparkle([-0.75, 0.42, 0.15], 0.7),
  ];
}

/** RUSTY BUCKLE: a square rust frame (k.m) with dark pits (k.d), a clay prong (k.l) and a stub of leather strap (accent). */
function rustyBuckle(k: Ramp): Part[] {
  const t = 0.24;
  return [
    { geo: rb(1.5, 0.55, 0.12, 0.05), c: k.a ?? C.oak, p: [-0.55, 0, -0.05] },
    { geo: rb(1.3, t, 0.22, 0.08), c: k.m, p: [0, 0.6, 0] },
    { geo: rb(1.3, t, 0.22, 0.08), c: k.m, p: [0, -0.6, 0] },
    { geo: rb(t, 1.44, 0.22, 0.08), c: k.m, p: [-0.6, 0, 0] },
    { geo: rb(t, 1.44, 0.22, 0.08), c: k.m, p: [0.6, 0, 0] },
    { geo: cy(0.07, 0.07, 1.2, 12), c: k.l, p: [0, 0, 0.08], r: [0, 0, PI / 2] },
    { geo: sp(0.08), c: k.d, p: [0.45, 0.55, 0.12] },
    { geo: sp(0.07), c: k.d, p: [-0.62, -0.35, 0.12] },
    { geo: sp(0.06), c: k.d, p: [0.62, -0.2, 0.12] },
    { geo: rb(0.5, 0.06, 0.04, 0.02), c: k.l, p: [-0.2, 0.68, 0.11] },
  ];
}

/** GRAVE RING: a tilted silver band (k.m), a steel setting (k.d), a pale ghost-lime stone (accent), a white shine (k.l). */
function graveRing(k: Ramp): Part[] {
  return [
    // critic R1: lying flat it read as a saucer; now the band stands nearly upright, its hole to the camera, the stone on top
    { geo: to(0.55, 0.15), c: k.m, p: [0, -0.2, 0], r: [0.3, 0, 0] },
    { geo: to(0.55, 0.06, PI * 0.5), c: k.l, p: [0, -0.2, 0.1], r: [0.3, 0, PI * 0.55] },
    { geo: cy(0.2, 0.3, 0.24, 8), c: k.d, p: [0, 0.48, -0.1] },
    { geo: facet(0.27), c: k.a ?? C.lime, p: [0, 0.72, -0.1], flat: true },
    { geo: sp(0.07), c: k.l, p: [-0.1, 0.84, 0.08] },
  ];
}

/** ANCIENT SKULL: the shared skull (models/skull.ts): bone (k.m), dark hollows (k.d), pale teeth (k.l), moss on the crown (accent). */
export function skullParts(k: Ramp): Part[] {
  const net = skullGeo('big', 0.78, { bone: '#ff0000', hollow: '#00ff00', tooth: '#0000ff' });
  const [pos, nor, col] = ['position', 'normal', 'color'].map((n) => net.attributes[n]!.array) as unknown as [ArrayLike<number>, ArrayLike<number>, ArrayLike<number>];
  const only = (ch: number): THREE.BufferGeometry => {
    const at = Array.from({ length: pos.length / 9 }, (_, t) => t).filter((t) => col[t * 9 + ch]! > 0);
    const g = new THREE.BufferGeometry();
    for (const [name, a] of [['position', pos], ['normal', nor]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(at.flatMap((t) => Array.from({ length: 9 }, (_, i) => a[t * 9 + i]!)), 3));
    return g;
  };
  return ([k.m, k.d, k.l] as const).map((c, i): Part => ({ geo: only(i), c, p: [0, -0.8, 0] }));
}
function ancientSkull(k: Ramp): Part[] {
  return [
    ...skullParts(k),
    { geo: sp(0.24), c: k.a ?? C.green, p: [0.3, 0.68, -0.05], s: [1.3, 0.5, 1.1] },
    { geo: sp(0.15), c: k.a ?? C.green, p: [0.58, 0.44, 0.1], s: [1, 0.6, 1] },
  ];
}

/** CHEST HINGE: a strap hinge: a long slate leaf with a spear end (k.m), a dark knuckle (k.d), steel rivets (k.l), rust bloom (accent). */
function chestHinge(k: Ramp): Part[] {
  // critic R1: a thin strap read as a pen; now a broad tapering strap (fleur end), a square back leaf, a fat 3-part knuckle between them
  const strap: Pt[] = [[-0.5, 0.36], [0.55, 0.22], [0.8, 0.42], [1.05, 0], [0.8, -0.42], [0.55, -0.22], [-0.5, -0.36]];
  return [
    { geo: ext(strap, 0.12, 0.05), c: k.m, p: [0.05, 0, 0] },
    { geo: rb(0.6, 0.86, 0.12, 0.06), c: k.m, p: [-0.92, 0, 0] },
    ...[-0.3, 0, 0.3].map((y, i): Part => ({ geo: cy(0.15, 0.15, 0.27, 16), c: i === 1 ? k.d : k.m, p: [-0.55, y, 0.06] })),
    { geo: cy(0.05, 0.05, 0.98, 8), c: k.l, p: [-0.55, 0, 0.06] },
    ...([[-1.05, 0.25], [-1.05, -0.25], [-0.78, 0.25], [-0.78, -0.25], [-0.15, 0], [0.4, 0]] as const).map(([x, y]): Part => ({ geo: sp(0.08), c: k.l, p: [x, y, 0.1] })),
    { geo: sp(0.16), c: k.a ?? C.rust, p: [0.12, -0.12, 0.06], s: [1.6, 0.9, 0.4] },
    { geo: sp(0.1), c: k.a ?? C.rust, p: [0.7, 0.12, 0.06], s: [1.3, 0.8, 0.4] },
  ];
}

/** MIMIC TONGUE: a long S-curved red tongue (k.m) with a dark middle groove (k.d), a rose shine (k.l), two teeth at the root (accent). */
function mimicTongue(k: Ramp): Part[] {
  const out: Part[] = [];
  const pts: V3[] = [[-0.7, 0.75, 0], [-0.4, 0.55, 0], [-0.25, 0.2, 0], [-0.25, -0.15, 0], [0.0, -0.45, 0], [0.35, -0.6, 0], [0.65, -0.5, 0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]!;
    const [x1, y1] = pts[i + 1]!;
    const r = 0.38 - i * 0.03; // critic R1: fatter (it read as a worm)
    out.push({ geo: ca(r, Math.hypot(x1 - x0, y1 - y0)), c: k.m, p: [(x0 + x1) / 2, (y0 + y1) / 2, 0], r: [0, 0, Math.atan2(-(x1 - x0), y1 - y0)], s: [1, 1, 0.55] });
    out.push(...line(x0, y0, x1, y1, 0.035, k.d, 0.15));
  }
  out.push({ geo: sp(0.12), c: k.l, p: [-0.5, 0.62, 0.12], s: [1.4, 0.7, 0.5] });
  out.push({ geo: sp(0.1), c: k.l, p: [-0.35, 0.0, 0.13], s: [0.8, 1.4, 0.5] });
  out.push({ geo: co(0.1, 0.32, 8), c: k.m, p: [0.86, -0.36, 0], r: [0, 0, -1.2] });
  out.push({ geo: co(0.1, 0.32, 8), c: k.m, p: [0.86, -0.62, 0], r: [0, 0, -1.9] });
  out.push({ geo: co(0.1, 0.3, 4), c: k.a ?? C.cream, p: [-0.92, 0.6, 0.05], r: [0, 0, 2.2] });
  out.push({ geo: co(0.1, 0.3, 4), c: k.a ?? C.cream, p: [-0.62, 0.98, 0.05], r: [0, 0, 2.9] });
  return out;
}

/** GILDED LOCK: a gold padlock body (k.m), a butter shackle and rivets (k.l), a clay base band (k.d), an ink keyhole (accent). */
function gildedLock(k: Ramp): Part[] {
  return [
    { geo: to(0.32, 0.1, PI), c: k.l, p: [0, 0.3, 0] },
    { geo: cy(0.1, 0.1, 0.2, 12), c: k.l, p: [-0.32, 0.22, 0] },
    { geo: cy(0.1, 0.1, 0.2, 12), c: k.l, p: [0.32, 0.22, 0] },
    { geo: rb(1.05, 0.88, 0.48, 0.16), c: k.m, p: [0, -0.3, 0] },
    { geo: rb(1.07, 0.14, 0.5, 0.06), c: k.d, p: [0, -0.66, 0] },
    { geo: rb(1.07, 0.1, 0.5, 0.04), c: k.l, p: [0, 0.1, 0] },
    { geo: sp(0.11), c: k.a ?? C.ink, p: [0, -0.22, 0.24], s: [1, 1, 0.4] },
    { geo: rb(0.08, 0.22, 0.05, 0.02), c: k.a ?? C.ink, p: [0, -0.38, 0.24] },
    ...([[-0.38, -0.05], [0.38, -0.05], [-0.38, -0.52], [0.38, -0.52]] as const).map(([x, y]): Part => ({ geo: sp(0.06), c: k.l, p: [x, y, 0.25] })),
  ];
}

/** A faceted heart (k.m) with a rose bevel shine (k.l) and a dark cleft (k.d). */
function heartBase(k: Ramp): Part[] {
  return [
    { geo: ext(heartPts(), 0.42, 0.14), c: k.m },
    { geo: sp(0.2), c: k.l, p: [-0.45, 0.42, 0.28], s: [1.3, 0.8, 0.5], r: [0, 0, 0.6] },
    { geo: sp(0.08), c: k.l, p: [-0.62, 0.15, 0.3] },
  ];
}
/** GREEDY HEART (28 Dec: was a money box): a cracked ruby bound in two straps of black iron, two old coins grown into it (accent). */
function greedyHeart(k: Ramp): Part[] {
  return [
    ...heartBase(k),
    // the straps, crossing low on the front, with a rivet where they meet
    { geo: rb(0.16, 1.5, 0.66, 0.04), c: C.night, p: [0.08, -0.12, 0], r: [0, 0, 0.62] },
    { geo: rb(0.16, 1.3, 0.62, 0.04), c: C.dusk, p: [-0.1, -0.14, 0], r: [0, 0, -0.7] },
    { geo: sp(0.1), c: C.steel, p: [-0.03, -0.25, 0.34] },
    // the crack from the dip down
    ...line(0.02, 0.5, -0.1, 0.28, 0.035, k.d, 0.27),
    ...line(-0.1, 0.28, 0.06, 0.1, 0.03, k.d, 0.27),
    { geo: cy(0.22, 0.22, 0.12, 24), c: k.a ?? C.amber, p: [0.5, 0.34, 0.24], r: [PI / 2 - 0.3, 0, 0.5] },
    { geo: cy(0.18, 0.18, 0.1, 24), c: k.a ?? C.amber, p: [-0.5, -0.02, 0.26], r: [PI / 2, 0, -0.3] },
  ];
}
/** KING'S HEART: a heart wearing a small gold crown (accent), a dark cleft line. */
function kingsHeart(k: Ramp): Part[] {
  return [
    ...heartBase(k),
    { geo: ext(xf(CROWN, 1.5), 0.24, 0.06), c: k.a ?? C.butter, p: [0.05, 0.62, 0.0], r: [0, 0, -0.12] },
    { geo: sp(0.09), c: k.d, p: [0.05, 0.52, 0.2] },
    ...line(0.0, 0.35, 0.12, -0.25, 0.04, k.d, 0.24),
  ];
}

/** KING'S SEAL: a red wax seal (k.m) with a lumpy rim, a pressed dark middle (k.d), a gold crown in it (accent), a rose shine (k.l). */
function kingSeal(k: Ramp): Part[] {
  const out: Part[] = [
    { geo: cy(0.78, 0.78, 0.22, 40), c: k.m, r: [PI / 2, 0, 0] },
    { geo: cy(0.56, 0.56, 0.06, 40), c: k.d, p: [0, 0, 0.11], r: [PI / 2, 0, 0] },
    { geo: ext(xf(CROWN, 0.72, 0, -0.02), 0.08, 0.03), c: k.a ?? C.amber, p: [0, 0, 0.16] },
    { geo: rb(0.26, 0.42, 0.06, 0.03), c: k.d, p: [-0.2, -0.9, -0.05], r: [0, 0, 0.35] },
    { geo: rb(0.26, 0.42, 0.06, 0.03), c: k.d, p: [0.2, -0.9, -0.05], r: [0, 0, -0.35] },
  ];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * PI * 2 + 0.2;
    out.push({ geo: sp(0.17), c: k.m, p: [0.74 * Math.cos(a), 0.74 * Math.sin(a), 0], s: [1, 1, 0.65] });
  }
  out.push({ geo: sp(0.14), c: k.l, p: [-0.5, 0.48, 0.12], s: [1.5, 0.7, 0.5], r: [0, 0, 0.7] });
  return out;
}

/** CROWN SHARD: a broken piece of a gold crown (k.m) with a jagged break, a butter band (k.l), clay pits (k.d), a red gem (accent). */
function crownShard(k: Ramp): Part[] {
  const shard: Pt[] = [[-0.85, -0.55], [0.55, -0.55], [0.72, -0.3], [0.5, -0.15], [0.66, 0.05], [0.42, 0.22], [0.3, 0.92], [0.05, 0.25], [-0.28, 0.85], [-0.52, 0.2], [-0.85, 0.55]];
  return [
    { geo: ext(shard, 0.26, 0.08), c: k.m },
    { geo: rb(1.38, 0.26, 0.1, 0.05), c: k.l, p: [-0.12, -0.36, 0.16] },
    { geo: sp(0.1), c: k.l, p: [0.3, 0.92, 0.05] },
    { geo: sp(0.1), c: k.l, p: [-0.28, 0.85, 0.05] },
    { geo: sp(0.1), c: k.l, p: [-0.85, 0.55, 0.05] },
    { geo: facet(0.17), c: k.a ?? C.red, p: [-0.18, -0.36, 0.24], s: [1, 1, 0.6], flat: true },
    { geo: sp(0.06), c: k.d, p: [0.3, -0.36, 0.22] },
    { geo: sp(0.06), c: k.d, p: [-0.62, -0.36, 0.22] },
  ];
}

/** CRYSTAL: a cluster of hexagonal prisms with pointed tips, three tones, one white glint (accent). */
function crystal(k: Ramp): Part[] {
  const out: Part[] = [];
  const spikes: readonly [number, number, number, number, number, string][] = [
    [0, 0, 0.3, 1.2, 0, k.m], [-0.42, 0.02, 0.22, 0.8, 0.45, k.l], [0.42, -0.05, 0.22, 0.85, -0.42, k.d], [0.08, 0.32, 0.18, 0.6, -0.15, k.l], [-0.1, -0.35, 0.17, 0.55, 0.25, k.d],
  ];
  for (const [x, z, r, h, tilt, c] of spikes) {
    // one prism + its tip as ONE geometry standing on its base, leaned as a whole
    const body = cy(r, r, h, 6).translate(0, h / 2, 0);
    const tip = co(r, r * 1.5, 6).translate(0, h + r * 0.75, 0);
    out.push({ geo: mergeGeometries([body, tip])!, c, p: [x, -0.6, z], r: [z * 0.6, 0, tilt], flat: true });
  }
  out.push({ geo: co(0.06, 0.34, 4), c: k.a ?? C.white, p: [-0.3, 0.55, 0.4], s: [1, 1, 0.4] });
  out.push({ geo: co(0.06, 0.34, 4), c: k.a ?? C.white, p: [-0.3, 0.55, 0.4], r: [0, 0, PI / 2], s: [1, 1, 0.4] });
  return out;
}

/** DIAMOND: a brilliant cut: steel pavilion (k.d), silver crown (k.m), white table (k.l), one cyan fire glint (accent). */
function diamond(k: Ramp): Part[] {
  // critic R1: the round-cut solid read as a white marshmallow; now the classic gem outline face-on, cut into facets of 3 tones
  const g = (pts: Pt[], c: string, z = 0): Part => ({ geo: ext(pts, 0.16, 0.03), c, p: [0, 0, z], flat: true });
  return [
    g([[-1, 0.3], [-0.55, 0.75], [0.55, 0.75], [1, 0.3], [0, -0.95]], k.d, -0.04),
    g([[-0.55, 0.75], [-0.25, 0.3], [0.25, 0.3], [0.55, 0.75]], k.l, 0.06),
    g([[-1, 0.3], [-0.55, 0.75], [-0.25, 0.3]], k.m, 0.06),
    g([[0.25, 0.3], [0.55, 0.75], [1, 0.3]], k.m, 0.06),
    g([[-1, 0.3], [-0.25, 0.3], [0, -0.95]], k.m, 0.05),
    g([[-0.25, 0.3], [0.25, 0.3], [0, -0.95]], k.l, 0.05),
    { geo: co(0.06, 0.4, 4), c: k.a ?? C.cyan, p: [-0.5, 0.5, 0.2], s: [1, 1, 0.4] },
    { geo: co(0.06, 0.4, 4), c: k.a ?? C.cyan, p: [-0.5, 0.5, 0.2], r: [0, 0, PI / 2], s: [1, 1, 0.4] },
  ];
}

/** RESIN: a sticky drop (k.m) on a small rust puddle (k.d), a lit inner glow (k.l), one butter shine (accent). */
function resin(k: Ramp): Part[] {
  return [
    { geo: cy(0.62, 0.66, 0.1, 28), c: k.d, p: [0, -0.68, 0] },
    { geo: sp(0.52), c: k.m, p: [0, -0.18, 0] },
    { geo: co(0.5, 0.82, 28), c: k.m, p: [0, 0.5, 0] },
    { geo: sp(0.24), c: k.l, p: [-0.12, -0.08, 0.3] },
    { geo: sp(0.09), c: k.a ?? C.butter, p: [-0.22, 0.2, 0.4], s: [0.8, 1.6, 0.6] },
  ];
}

/** AMBER: a polished faceted pebble (k.m, k.d rim) with a little bug caught inside (accent), butter facet shine (k.l). */
function amber(k: Ramp): Part[] {
  return [
    { geo: facet(0.66), c: k.m, s: [1.25, 0.88, 0.62], flat: true },
    { geo: facet(0.68), c: k.d, p: [0, -0.05, -0.04], s: [1.27, 0.82, 0.56], flat: true },
    // critic R1: the bug was too small to see; a fat beetle on the front face, legs out
    { geo: ca(0.13, 0.28), c: k.a ?? C.ink, p: [0.08, -0.04, 0.4], r: [0, 0, 0.9], s: [1, 1, 0.5] },
    { geo: sp(0.11), c: k.a ?? C.ink, p: [-0.16, 0.16, 0.4], s: [1, 1, 0.5] },
    ...line(-0.05, 0.12, -0.25, -0.12, 0.035, k.a ?? C.ink, 0.4),
    ...line(0.15, -0.08, 0.38, 0.12, 0.035, k.a ?? C.ink, 0.4),
    ...line(0.05, 0.05, 0.28, 0.25, 0.035, k.a ?? C.ink, 0.4),
    { geo: sp(0.16), c: k.l, p: [-0.42, 0.25, 0.3], s: [1.4, 0.7, 0.5], r: [0, 0, 0.5] },
  ];
}

/** GOLDEN ACORN: a gold nut (k.m) with a lit shine (k.l) and a clay tip (k.d), in a walnut cup with a stalk (accent). */
function goldenAcorn(k: Ramp): Part[] {
  const cup = k.a ?? C.walnut;
  return [
    // critic R1: the cup hid the gold; a bigger shining nut under a shallow cap
    { geo: sp(0.6), c: k.m, p: [0, -0.3, 0], s: [1, 1.15, 1] },
    { geo: co(0.12, 0.2, 12), c: k.d, p: [0, -1.06, 0], r: [PI, 0, 0] },
    { geo: cap(0.64, 1), c: cup, p: [0, 0.2, 0], s: [1, 0.5, 1] },
    { geo: to(0.6, 0.07), c: cup, p: [0, 0.2, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.07, 0.09, 0.3, 10), c: cup, p: [0.06, 0.6, 0], r: [0, 0, -0.35] },
    { geo: sp(0.2), c: k.l, p: [-0.26, -0.2, 0.4], s: [0.8, 1.5, 0.6] },
    { geo: sp(0.07), c: k.l, p: [0.3, -0.5, 0.45] },
  ];
}

/** KEY: an old brass key: ring bow, shaft, two-tooth bit (k.m, k.l edges, k.d bit), a red ribbon on the bow (accent). */
function key(k: Ramp): Part[] {
  return [
    { geo: to(0.32, 0.1), c: k.m, p: [0, 0.68, 0] },
    { geo: to(0.32, 0.04, PI * 0.6), c: k.l, p: [0, 0.68, 0.06], r: [0, 0, PI * 0.45] },
    { geo: cy(0.08, 0.08, 1.3, 14), c: k.m, p: [0, -0.2, 0] },
    { geo: to(0.11, 0.05), c: k.l, p: [0, 0.3, 0], r: [PI / 2, 0, 0] },
    { geo: rb(0.32, 0.12, 0.1, 0.03), c: k.d, p: [0.18, -0.68, 0] },
    { geo: rb(0.24, 0.12, 0.1, 0.03), c: k.d, p: [0.14, -0.46, 0] },
    { geo: sp(0.12), c: k.a ?? C.red, p: [-0.24, 0.95, 0.06], s: [1.4, 0.8, 0.5], r: [0, 0, 0.5] },
    { geo: sp(0.12), c: k.a ?? C.red, p: [0.24, 0.95, 0.06], s: [1.4, 0.8, 0.5], r: [0, 0, -0.5] },
  ];
}

/** GOLD: a short stack of fat gold coins (k.m, lit rims k.l, dark edges k.d) with one coin leaning in front, a white glint (accent). */
function goldStack(k: Ramp): Part[] {
  // critic R1: one tall stack with a coin in front read as a cup; now two short stacks of thin coins (each edge a dark line) and one
  // coin face-up in front with a lit star stamp
  const out: Part[] = [];
  const coin = (x: number, y: number, z: number, r: number): void => {
    out.push({ geo: cy(r, r, 0.12, 32), c: k.m, p: [x, y, z] });
    out.push({ geo: cy(r * 0.98, r * 0.98, 0.03, 32), c: k.d, p: [x, y - 0.065, z] });
    out.push({ geo: to(r * 0.8, 0.03), c: k.l, p: [x, y + 0.065, z], r: [PI / 2, 0, 0] });
  };
  [0, 1, 2, 3].forEach((i) => coin(-0.32 + (i % 2) * 0.04, -0.55 + i * 0.15, -0.25, 0.42));
  [0, 1].forEach((i) => coin(0.45 + i * 0.03, -0.55 + i * 0.15, -0.1, 0.38));
  coin(0.05, -0.62, 0.52, 0.4);
  out.push({ geo: ext(xf([[0, 0.2], [0.06, 0.06], [0.2, 0.06], [0.09, -0.03], [0.13, -0.18], [0, -0.09], [-0.13, -0.18], [-0.09, -0.03], [-0.2, 0.06], [-0.06, 0.06]], 1.3), 0.03, 0.01), c: k.l, p: [0.05, -0.54, 0.52], r: [-PI / 2, 0, 0] });
  out.push({ geo: co(0.04, 0.34, 4), c: k.a ?? C.white, p: [-0.5, 0.0, 0.0], s: [1, 1, 0.4] });
  out.push({ geo: co(0.04, 0.34, 4), c: k.a ?? C.white, p: [-0.5, 0.0, 0.0], r: [0, 0, PI / 2], s: [1, 1, 0.4] });
  return out;
}

/** HEALTH POTION: a round flask (k.m), a lit shine (k.l), a dark base (k.d), a cork (accent). */
function potion(k: Ramp): Part[] {
  return [
    { geo: sp(0.6), c: k.m, p: [0, -0.3, 0] },
    { geo: cy(0.5, 0.5, 0.06, 28), c: k.d, p: [0, -0.84, 0] },
    { geo: cy(0.17, 0.22, 0.4, 20), c: k.l, p: [0, 0.4, 0] },
    { geo: to(0.18, 0.05), c: k.l, p: [0, 0.58, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.15, 0.13, 0.26, 16), c: k.a ?? C.oak, p: [0, 0.72, 0] },
    { geo: sp(0.17), c: k.l, p: [-0.27, -0.08, 0.42], s: [0.8, 1.4, 0.5] },
    { geo: sp(0.06), c: k.l, p: [0.3, -0.5, 0.48] },
  ];
}

/** DYE VIAL: a slim corked bottle full of colour (k.m), dark foot (k.d), lit neck and shine (k.l), cork (accent), a drip down the side. */
function dyeVial(k: Ramp): Part[] {
  return [
    { geo: cy(0.36, 0.42, 0.95, 24), c: k.m, p: [0, -0.32, 0] },
    { geo: cap(0.36, 1), c: k.m, p: [0, 0.15, 0], s: [1, 0.55, 1] },
    { geo: cy(0.43, 0.43, 0.08, 24), c: k.d, p: [0, -0.8, 0] },
    { geo: cy(0.13, 0.16, 0.3, 16), c: k.l, p: [0, 0.4, 0] },
    { geo: to(0.15, 0.045), c: k.l, p: [0, 0.55, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.13, 0.11, 0.24, 14), c: k.a ?? C.oak, p: [0, 0.68, 0] },
    { geo: rb(0.1, 0.6, 0.08, 0.04), c: k.l, p: [-0.2, -0.28, 0.32], r: [0, -0.5, 0] },
    { geo: ca(0.05, 0.12), c: k.m, p: [0.17, 0.42, 0.12] },
  ];
}

/** VERIFY 20 DEC (RB7): a jewel SETTING = an upright band (k.m, a k.l shine) with a dark crown plate (k.d) holding three cut stones: the
 *  middle one the accent, the two side ones the setting's other jewels (`side`), so the Sunward and Moonward halves read apart. */
function setting(side: readonly [string, string]): (k: Ramp) => Part[] {
  return (k) => [
    { geo: to(0.5, 0.14), c: k.m, p: [0, -0.3, 0], r: [0.3, 0, 0] },
    { geo: to(0.5, 0.06, PI * 0.5), c: k.l, p: [0, -0.3, 0.1], r: [0.3, 0, PI * 0.55] },
    { geo: cy(0.5, 0.36, 0.18, 8), c: k.d, p: [0, 0.32, -0.08] },
    { geo: facet(0.2), c: side[0], p: [-0.32, 0.52, -0.02], flat: true },
    { geo: facet(0.2), c: side[1], p: [0.32, 0.52, -0.02], flat: true },
    { geo: facet(0.26), c: k.a ?? C.red, p: [0, 0.6, 0.04], flat: true },
    { geo: sp(0.06), c: C.white, p: [-0.08, 0.72, 0.22] },
  ];
}
/** VERIFY 20 DEC (RB6): the DOWSING LANTERN = a small hand lantern: walnut foot and cap (k.d), oak posts and roof (k.m), a glowing cyan
 *  glass (accent) with a sand shine, a ring handle on top (k.l). */
function dowseLantern(k: Ramp): Part[] {
  const out: Part[] = [
    { geo: cy(0.4, 0.44, 0.16, 8), c: k.d, p: [0, -0.66, 0] },
    { geo: cy(0.3, 0.3, 0.72, 8), c: k.a ?? C.cyan, p: [0, -0.2, 0], flat: true },
    { geo: rb(0.07, 0.5, 0.04), c: k.l, p: [-0.12, -0.16, 0.29] },
    { geo: co(0.46, 0.34, 8), c: k.m, p: [0, 0.34, 0] },
    { geo: cy(0.12, 0.12, 0.12, 8), c: k.d, p: [0, 0.55, 0] },
    { geo: to(0.18, 0.055), c: k.l, p: [0, 0.76, 0] },
  ];
  for (const [x, z] of [[-0.27, -0.27], [0.27, -0.27], [-0.27, 0.27], [0.27, 0.27]] as const) out.push({ geo: rb(0.1, 0.78, 0.1), c: k.m, p: [x, -0.2, z] });
  return out;
}

export const LOOT_SHAPES: Record<string, Shape> = {
  lt_bone: { pose: 'face', roll: -PI / 4, parts: bone },
  lt_royal_bone: { pose: 'face', roll: -PI / 4, parts: royalBone },
  lt_bone_dust: { pose: 'stand', parts: boneDust },
  lt_sticky_core: { pose: 'stand', parts: stickyCore },
  lt_royal_jelly: { pose: 'stand', turn: 0.4, parts: royalJelly },
  lt_bat_wing: { pose: 'face', roll: 0.15, parts: batWing },
  lt_echo_fang: { pose: 'face', roll: 0.35, parts: echoFang },
  lt_moon_membrane: { pose: 'face', roll: 0.1, parts: moonMembrane },
  lt_night_pearl: { pose: 'stand', turn: 0.4, parts: nightPearl },
  lt_rusty_buckle: { pose: 'face', roll: 0.2, parts: rustyBuckle },
  lt_grave_ring: { pose: 'stand', turn: 0.4, parts: graveRing },
  lt_ancient_skull: { pose: 'stand', turn: 0.5, parts: ancientSkull },
  lt_chest_hinge: { pose: 'face', roll: 0.5, parts: chestHinge },
  lt_mimic_tongue: { pose: 'face', parts: mimicTongue },
  lt_gilded_lock: { pose: 'stand', turn: 0.5, parts: gildedLock },
  lt_greedy_heart: { pose: 'face', roll: 0.12, parts: greedyHeart },
  lt_kings_heart: { pose: 'face', roll: -0.08, parts: kingsHeart },
  lt_king_seal: { pose: 'face', roll: 0.1, parts: kingSeal },
  lt_crown_shard: { pose: 'face', roll: 0.15, parts: crownShard },
  lt_crystal: { pose: 'stand', parts: crystal },
  lt_diamond: { pose: 'face', roll: 0.08, parts: diamond },
  lt_resin: { pose: 'stand', parts: resin },
  lt_amber: { pose: 'stand', turn: 0.5, parts: amber },
  lt_golden_acorn: { pose: 'stand', parts: goldenAcorn },
  lt_key: { pose: 'face', roll: -PI / 4, parts: key },
  lt_gold: { pose: 'stand', parts: goldStack },
  lt_potion: { pose: 'stand', turn: 0.5, parts: potion },
  lt_dye: { pose: 'stand', turn: 0.5, parts: dyeVial },
  lt_sun_setting: { pose: 'stand', turn: 0.35, parts: setting([C.orange, C.butter]) },
  lt_moon_setting: { pose: 'stand', turn: 0.35, parts: setting([C.green, C.white]) },
  lt_dowse_lantern: { pose: 'stand', turn: 0.4, parts: dowseLantern },
};
