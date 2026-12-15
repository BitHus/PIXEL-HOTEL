// ICON AUDIT 4 DEC, KEEPSAKE CHARMS R3 (docs/ICON-AUDIT-4DEC.md redo rows 4-6): the last pixel / CODE bag things that are not clothes
// join the baked charm family: the 3 forged armors, the carnival ticket + prize token, the 3 pets, the 6 water things and the 3
// Midwinter pieces (ticket, stamp, pine bough). Rules as lootCharms3d.ts: one object, 3 tones of ONE ramp (k.d / k.m / k.l) + ONE
// accent (k.a), light top-left (the bake rig), no outline, no podium, chunky parts. 'face' = turned to the camera, 'stand' = upright.
// Bake: node e2e/tools/icon-bake.mjs --set=misc --live <port> (iconBakeList KEEPSAKE_CHARMS).
import * as THREE from 'three';
import { arc, C, ca, co, cy, ext, line, rb, sp, star, to, xf, type Part, type Ramp, type Shape } from './charmGeo.ts';

const PI = Math.PI;
type Pt = readonly [number, number];
const A = (k: Ramp, f: string = C.amber): string => k.a ?? f;
/** A thick ring (a crown band) turned on a lathe: inner radius ri, outer ro, from y0 to y1. */
const ring = (ri: number, ro: number, y0: number, y1: number): THREE.BufferGeometry =>
  new THREE.LatheGeometry([new THREE.Vector2(ri, y0), new THREE.Vector2(ro, y0), new THREE.Vector2(ro, y1), new THREE.Vector2(ri, y1), new THREE.Vector2(ri, y0)].reverse(), 40);
/** The top part of a sphere (0 .. frac of the half from the pole). */
const cap = (r: number, frac: number): THREE.BufferGeometry => new THREE.SphereGeometry(r, 24, 12, 0, PI * 2, 0, (PI / 2) * frac);

// ---------------------------------------------------------------- armor
/** The cuirass outline: broad shoulders, a neck scoop, a pinched waist and a flared skirt. */
const CUIRASS: Pt[] = [
  [-0.56, -0.86], [0.56, -0.86], [0.62, -0.55], [0.48, -0.12], [0.6, 0.5], [0.4, 0.8], [0.2, 0.66], [0, 0.58], [-0.2, 0.66], [-0.4, 0.8], [-0.6, 0.5], [-0.48, -0.12], [-0.62, -0.55],
];
function armorBase(k: Ramp): Part[] {
  return [
    { geo: ext(CUIRASS, 0.34, 0.12), c: k.m },
    // the chest bulges forward (a rounded plate, not a slab), its upper-left lit
    { geo: sp(0.56), c: k.m, p: [0, 0.12, 0.12], s: [1, 1.05, 0.4] },
    { geo: sp(0.22), c: k.l, p: [-0.24, 0.36, 0.3], s: [1, 0.85, 0.25] },
    // pauldrons
    { geo: sp(0.3), c: k.m, p: [-0.62, 0.6, 0.02], s: [1.05, 0.72, 0.8] },
    { geo: sp(0.3), c: k.d, p: [0.62, 0.6, 0.02], s: [1.05, 0.72, 0.8] },
    { geo: sp(0.12), c: k.l, p: [-0.7, 0.72, 0.18], s: [1.2, 0.6, 0.5] },
    // belt and buckle (the accent)
    { geo: rb(1.12, 0.2, 0.2, 0.06), c: k.d, p: [0, -0.5, 0.24] },
    { geo: rb(0.3, 0.28, 0.12, 0.05), c: A(k), p: [0, -0.5, 0.36] },
    { geo: rb(0.14, 0.12, 0.08, 0.03), c: k.d, p: [0, -0.5, 0.42] },
    // skirt shadow
    { geo: rb(1.08, 0.12, 0.1, 0.03), c: k.d, p: [0, -0.8, 0.24] },
  ];
}
/** LEATHER: stitched laces down the chest. */
function armorLeather(k: Ramp): Part[] {
  const out = armorBase(k);
  for (const y of [0.4, 0.2, 0]) {
    out.push(...line(-0.12, y + 0.07, 0.12, y - 0.07, 0.04, k.l, 0.42), ...line(0.12, y + 0.07, -0.12, y - 0.07, 0.04, k.l, 0.42));
  }
  out.push({ geo: rb(0.07, 0.7, 0.06, 0.02), c: k.d, p: [0, 0.15, 0.38] });
  return out;
}
/** IRON: a centre ridge and rivets. */
function armorIron(k: Ramp): Part[] {
  const out = armorBase(k);
  out.push({ geo: rb(0.1, 0.9, 0.1, 0.04), c: k.l, p: [0, 0.12, 0.38] });
  for (const [x, y] of [[-0.34, 0.5], [0.34, 0.5], [-0.32, -0.25], [0.32, -0.25]] as const) out.push({ geo: sp(0.07), c: k.d, p: [x, y, x < 0 && y > 0 ? 0.36 : 0.3] });
  return out;
}
/** MITHRIL: a ridge, a raised collar and a gem set in the chest (accent). */
function armorMithril(k: Ramp): Part[] {
  const out = armorBase(k);
  out.push(
    { geo: rb(0.1, 0.5, 0.1, 0.04), c: k.l, p: [0, -0.08, 0.38] },
    { geo: to(0.24, 0.06, PI), c: k.l, p: [0, 0.58, 0.12], r: [0, 0, PI] },
    { geo: new THREE.OctahedronGeometry(0.19, 0), c: A(k), p: [0, 0.3, 0.4], s: [0.8, 1.1, 0.5] },
    { geo: sp(0.05), c: C.white, p: [-0.05, 0.36, 0.48] },
  );
  return out;
}

// ---------------------------------------------------------------- tickets, token, stamp
/** A paper ticket with notched corners. */
const TICKET: Pt[] = [
  [-0.82, -0.36], [-0.7, -0.48], [0.7, -0.48], [0.82, -0.36], [0.82, 0.36], [0.7, 0.48], [-0.7, 0.48], [-0.82, 0.36],
];
function ticketBase(k: Ramp): Part[] {
  const out: Part[] = [
    { geo: ext(TICKET, 0.1, 0.04), c: k.m },
    { geo: ext(xf(TICKET, 0.82, -0.08), 0.04, 0.02), c: k.l, p: [0, 0, 0.07] },
  ];
  // the tear line of the stub
  for (let i = 0; i < 5; i++) out.push({ geo: sp(0.045), c: k.d, p: [0.5, -0.36 + i * 0.18, 0.08] });
  out.push({ geo: rb(0.16, 0.6, 0.05, 0.03), c: k.d, p: [0.67, 0, 0.06] });
  return out;
}
/** CARNIVAL TICKET: orange stub ticket, a red star. */
function carnivalTicket(k: Ramp): Part[] {
  return [...ticketBase(k), { geo: ext(star(5, 0.3, 0.13), 0.06, 0.02), c: A(k, C.red), p: [-0.15, 0, 0.12] }];
}
/** MIDWINTER TICKET: red stub ticket, a white snowflake. */
function snowflake(r: number, c: string, z: number, x = 0, y = 0): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i * PI) / 3 + PI / 2;
    out.push(...line(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.13, c, z));
    for (const s of [-1, 1]) {
      // the little side twigs near each tip
      const tx = x + s * Math.cos(a) * r * 0.62, ty = y + s * Math.sin(a) * r * 0.62;
      out.push({ geo: sp(r * 0.16), c, p: [tx, ty, z] });
    }
  }
  out.push({ geo: sp(r * 0.22), c, p: [x, y, z + 0.02] });
  return out;
}
function midwinterTicket(k: Ramp): Part[] {
  return [...ticketBase(k), ...snowflake(0.27, A(k, C.white), 0.12, -0.15, 0)];
}
/** CARNIVAL PRIZE TOKEN: a fat brass token with a raised rim and a red star set in it. */
function carnivalToken(k: Ramp): Part[] {
  const out: Part[] = [
    { geo: cy(0.8, 0.8, 0.2, 40), c: k.m, r: [PI / 2, 0, 0] },
    { geo: cy(0.8, 0.8, 0.04, 40), c: k.d, p: [0, 0, -0.1], r: [PI / 2, 0, 0] },
    { geo: to(0.72, 0.07), c: k.l, p: [0, 0, 0.1] },
    { geo: cy(0.6, 0.6, 0.05, 40), c: k.d, p: [0, 0, 0.09], r: [PI / 2, 0, 0] },
    { geo: ext(star(5, 0.46, 0.2), 0.08, 0.03), c: A(k, C.red), p: [0, -0.02, 0.14] },
    { geo: sp(0.12), c: C.white, p: [-0.45, 0.45, 0.14], s: [1.3, 0.8, 0.4] },
  ];
  // the punched pips round the rim
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI * 2;
    out.push({ geo: sp(0.05), c: k.l, p: [Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0.11] });
  }
  return out;
}
/** MIDWINTER STAMP: a red wax seal with a lumpy edge, a raised face with a snowflake (accent) and two ribbon tails. */
function midwinterStamp(k: Ramp): Part[] {
  const out: Part[] = [
    // ribbon tails behind
    { geo: rb(0.26, 0.8, 0.05, 0.03), c: k.d, p: [-0.28, -0.6, -0.12], r: [0, 0, -0.35] },
    { geo: rb(0.26, 0.8, 0.05, 0.03), c: k.d, p: [0.28, -0.6, -0.12], r: [0, 0, 0.35] },
    { geo: cy(0.7, 0.7, 0.18, 36), c: k.m, p: [0, 0.12, 0], r: [PI / 2, 0, 0] },
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * PI * 2 + 0.2;
    out.push({ geo: sp(0.15), c: i % 3 === 0 ? k.d : k.m, p: [Math.cos(a) * 0.7, 0.12 + Math.sin(a) * 0.7, 0], s: [1, 1, 0.6] });
  }
  out.push(
    { geo: to(0.5, 0.06), c: k.d, p: [0, 0.12, 0.09] },
    { geo: cy(0.46, 0.46, 0.04, 32), c: k.l, p: [0, 0.12, 0.08], r: [PI / 2, 0, 0], s: [1, 1, 1] },
    ...snowflake(0.34, A(k, C.white), 0.13, 0, 0.12),
    { geo: sp(0.1), c: C.white, p: [-0.46, 0.55, 0.12], s: [1.3, 0.8, 0.4] },
  );
  return out;
}
/** PINE BOUGH: a brown twig with fat tufts of needles in the green ramp (lit k.l on the upper-left side), snow and red berries (accent). */
function pineBough(k: Ramp): Part[] {
  const out: Part[] = [...line(-0.85, -0.85, 0.8, 0.8, 0.07, C.walnut, 0)];
  const d = [Math.SQRT1_2, Math.SQRT1_2] as const;
  const n = [-Math.SQRT1_2, Math.SQRT1_2] as const;
  for (let i = 0; i < 11; i++) {
    const t = -0.76 + i * 0.145;
    const len = 0.5 - Math.max(0, i - 6) * 0.07;
    for (const side of [1, -1]) {
      const dx = n[0] * side + d[0] * 0.8, dy = n[1] * side + d[1] * 0.8;
      const m = Math.hypot(dx, dy);
      const ux = dx / m, uy = dy / m;
      const c = side === 1 ? (i % 2 ? k.m : k.l) : i % 2 ? k.d : k.m;
      out.push({ geo: ca(0.075, len), c, p: [t + ux * len * 0.55, t + uy * len * 0.55, side === 1 ? 0.05 : -0.03], r: [0, 0, Math.atan2(uy, ux) - PI / 2] });
    }
  }
  // the dark heart of the bough behind the needles, so it reads as one full branch at 32 px
  out.push({ geo: ca(0.24, 1.6), c: k.d, p: [0, 0, -0.12], r: [0, 0, -PI / 4] });
  // snow on the upper side
  out.push({ geo: sp(0.15), c: C.white, p: [-0.5, -0.14, 0.14], s: [1.6, 0.6, 0.5], r: [0, 0, PI / 4] });
  out.push({ geo: sp(0.13), c: C.white, p: [0.02, 0.4, 0.14], s: [1.6, 0.6, 0.5], r: [0, 0, PI / 4] });
  // berries
  for (const [x, y] of [[0.14, -0.2], [0.3, -0.1], [0.24, -0.36]] as const) out.push({ geo: sp(0.13), c: A(k, C.red), p: [x, y, 0.22] });
  out.push({ geo: sp(0.045), c: C.white, p: [0.1, -0.15, 0.34] });
  return out;
}

// ---------------------------------------------------------------- pets
/** EMBER MOUSE: a round orange mouse seen from the side, big ears, a curled tail with a little flame on its tip (accent). */
function emberMouse(k: Ramp): Part[] {
  return [
    { geo: sp(0.55), c: k.m, p: [-0.12, -0.25, 0], s: [1.25, 0.95, 0.9] },
    { geo: sp(0.32), c: k.l, p: [-0.3, -0.05, 0.25], s: [1, 0.8, 0.5] },
    { geo: sp(0.36), c: k.m, p: [0.45, -0.02, 0.05] },
    { geo: co(0.2, 0.34, 16), c: k.m, p: [0.78, -0.08, 0.05], r: [0, 0, -PI / 2] },
    { geo: sp(0.07), c: C.rose, p: [0.95, -0.08, 0.05] },
    // ears
    { geo: cy(0.25, 0.25, 0.08, 24), c: k.d, p: [0.28, 0.38, -0.05], r: [PI / 2, 0, 0.2] },
    { geo: cy(0.16, 0.16, 0.06, 20), c: C.rose, p: [0.28, 0.38, 0.0], r: [PI / 2, 0, 0.2] },
    { geo: cy(0.22, 0.22, 0.08, 24), c: k.d, p: [0.56, 0.34, -0.12], r: [PI / 2, 0, -0.2] },
    // eye with a glint
    { geo: sp(0.075), c: C.ink, p: [0.58, 0.06, 0.32] },
    { geo: sp(0.025), c: C.white, p: [0.56, 0.09, 0.39] },
    // feet
    { geo: sp(0.1), c: k.d, p: [0.15, -0.75, 0.2], s: [1.4, 0.6, 1] },
    { geo: sp(0.1), c: k.d, p: [-0.45, -0.75, 0.2], s: [1.4, 0.6, 1] },
    // tail curling up over the back, the ember on its tip
    { geo: to(0.32, 0.05, PI * 1.1), c: k.d, p: [-0.75, 0.0, -0.05], r: [0, 0, -PI * 0.55] },
    { geo: sp(0.17), c: A(k, C.butter), p: [-0.72, 0.38, -0.02], s: [0.9, 1.2, 0.9] },
    { geo: co(0.12, 0.3, 12), c: A(k, C.butter), p: [-0.72, 0.6, -0.02] },
    { geo: sp(0.08), c: C.white, p: [-0.72, 0.38, 0.12] },
  ];
}
/** LANTERN MOTH: four broad wings with eye spots, a fuzzy body and a glowing lantern belly (accent). */
const WING_UP: Pt[] = [[0, 0], [0.3, 0.1], [0.72, 0.46], [0.92, 0.84], [0.62, 0.98], [0.24, 0.74], [0.02, 0.35]];
const WING_LO: Pt[] = [[0, 0], [0.02, -0.34], [0.22, -0.7], [0.52, -0.78], [0.68, -0.5], [0.46, -0.14]];
function lanternMoth(k: Ramp): Part[] {
  const out: Part[] = [];
  for (const s of [-1, 1]) {
    const flip = (pts: Pt[]): Pt[] => (s === 1 ? pts : pts.map(([x, y]) => [-x, y] as const).reverse());
    out.push(
      { geo: ext(flip(WING_UP), 0.06, 0.03), c: s === -1 ? k.l : k.m, p: [0, 0.02, -0.04] },
      { geo: ext(flip(WING_LO), 0.06, 0.03), c: k.m, p: [0, 0.0, -0.06] },
      { geo: sp(0.12), c: k.d, p: [s * 0.52, 0.56, 0.03], s: [1, 1, 0.4] },
      { geo: sp(0.06), c: C.cream, p: [s * 0.52, 0.56, 0.06], s: [1, 1, 0.4] },
      { geo: sp(0.08), c: k.d, p: [s * 0.36, -0.42, 0.01], s: [1, 1, 0.4] },
      ...line(s * 0.04, 0.42, s * 0.3, 0.82, 0.02, k.d, 0.04),
      { geo: sp(0.05), c: k.d, p: [s * 0.3, 0.84, 0.04] },
    );
  }
  // wing edges darker along the outer rim
  out.push(
    { geo: ca(0.1, 0.38), c: k.d, p: [0, 0.28, 0.06] },
    { geo: sp(0.12), c: k.d, p: [0, 0.46, 0.06] },
    { geo: sp(0.2), c: A(k, C.white), p: [0, -0.18, 0.08], s: [0.85, 1.25, 0.8] },
    { geo: sp(0.1), c: C.white, p: [-0.04, -0.12, 0.2] },
  );
  return out;
}
/** POCKET DRAGON: a chubby green dragon sitting up, pale belly, small wings, two horns and eyes in the accent, a tail round its feet. */
const DRAGON_WING: Pt[] = [[0, 0], [0.5, 0.25], [0.72, 0.62], [0.5, 0.5], [0.42, 0.3], [0.3, 0.32], [0.18, 0.18]];
function pocketDragon(k: Ramp): Part[] {
  const out: Part[] = [];
  for (const s of [-1, 1]) {
    const pts: Pt[] = s === 1 ? DRAGON_WING : DRAGON_WING.map(([x, y]) => [-x, y] as const).reverse();
    out.push({ geo: ext(pts, 0.06, 0.03), c: s === -1 ? k.m : k.d, p: [s * 0.25, -0.05, -0.32] });
  }
  out.push(
    // tail curling in front of the feet
    { geo: to(0.42, 0.09, PI * 1.05), c: k.d, p: [0.05, -0.68, 0.05], r: [PI / 2 - 0.35, 0, PI * 1.05] },
    { geo: co(0.1, 0.2, 4), c: k.d, p: [-0.4, -0.74, 0.32], r: [0, 0, PI / 2] },
    // body + belly
    { geo: sp(0.48), c: k.m, p: [0, -0.35, 0], s: [1, 1.05, 0.9] },
    { geo: sp(0.32), c: k.l, p: [0, -0.38, 0.3], s: [0.9, 1.15, 0.5] },
    // head + snout
    { geo: sp(0.4), c: k.m, p: [0, 0.32, 0.02] },
    { geo: sp(0.24), c: k.m, p: [0.02, 0.2, 0.32], s: [1.15, 0.8, 0.9] },
    { geo: sp(0.04), c: k.d, p: [-0.07, 0.24, 0.53] },
    { geo: sp(0.04), c: k.d, p: [0.11, 0.24, 0.53] },
    { geo: sp(0.16), c: k.l, p: [-0.18, 0.5, 0.18], s: [1.2, 0.8, 0.5] },
    // horns
    { geo: co(0.08, 0.28, 10), c: A(k), p: [-0.2, 0.7, -0.04], r: [0, 0, 0.35] },
    { geo: co(0.08, 0.28, 10), c: A(k), p: [0.2, 0.7, -0.04], r: [0, 0, -0.35] },
    // eyes
    { geo: sp(0.09), c: C.ink, p: [-0.16, 0.42, 0.36] },
    { geo: sp(0.09), c: C.ink, p: [0.18, 0.42, 0.36] },
    { geo: sp(0.035), c: C.white, p: [-0.18, 0.46, 0.44] },
    { geo: sp(0.035), c: C.white, p: [0.16, 0.46, 0.44] },
    // arms + feet
    { geo: sp(0.11), c: k.d, p: [-0.3, -0.25, 0.3], s: [1, 1.2, 0.9] },
    { geo: sp(0.11), c: k.d, p: [0.3, -0.25, 0.3], s: [1, 1.2, 0.9] },
    { geo: sp(0.13), c: k.d, p: [-0.26, -0.78, 0.26], s: [1.3, 0.7, 1.1] },
    { geo: sp(0.13), c: k.d, p: [0.26, -0.78, 0.26], s: [1.3, 0.7, 1.1] },
    // back spikes
    { geo: co(0.07, 0.16, 4), c: A(k), p: [0, 0.74, -0.25], r: [-0.5, 0, 0] },
  );
  return out;
}

// ---------------------------------------------------------------- water things
/** OLD BOOT: a worn brown boot, toe to the right, a hole by the toe and weed (accent) hanging from the cuff. */
function oldBoot(k: Ramp): Part[] {
  return [
    { geo: rb(0.6, 1.0, 0.56, 0.16), c: k.m, p: [-0.22, 0.12, 0], r: [0, 0, 0.06] },
    { geo: rb(1.25, 0.46, 0.58, 0.2), c: k.m, p: [0.12, -0.45, 0.01] },
    { geo: sp(0.3), c: k.m, p: [0.68, -0.44, 0.01], s: [1, 0.8, 0.98] },
    { geo: rb(1.42, 0.12, 0.62, 0.05), c: k.d, p: [0.15, -0.72, 0] },
    { geo: rb(0.68, 0.16, 0.62, 0.06), c: k.d, p: [-0.24, 0.62, 0] },
    { geo: rb(0.18, 0.86, 0.06, 0.04), c: k.l, p: [-0.4, 0.12, 0.29], r: [0, 0, 0.06] },
    { geo: sp(0.1), c: C.ink, p: [0.72, -0.42, 0.24], s: [1, 0.7, 0.4] },
    // laces
    ...[0.32, 0.08, -0.16].map((y): Part => ({ geo: sp(0.05), c: k.l, p: [0.08, y, 0.27] })),
    ...line(0.08, 0.32, 0.08, -0.16, 0.025, k.d, 0.29),
    // weed
    { geo: ca(0.06, 0.5), c: A(k, C.green), p: [-0.05, 0.42, 0.3], r: [0, 0, 0.35] },
    { geo: ca(0.05, 0.36), c: A(k, C.green), p: [-0.42, 0.45, 0.3], r: [0, 0, -0.2] },
    { geo: sp(0.1), c: A(k, C.green), p: [-0.22, 0.7, 0.2], s: [2.2, 0.6, 1.2] },
  ];
}
/** DRIFTWOOD: a pale, bent log with a broken branch, two knots and a strand of weed (accent). */
function driftwood(k: Ramp): Part[] {
  return [
    { geo: ca(0.3, 1.15), c: k.m, r: [0, 0, PI / 2 - 0.08] },
    { geo: ca(0.1, 0.9), c: k.l, p: [-0.04, 0.14, 0.2], r: [0, 0, PI / 2 - 0.08] },
    { geo: cy(0.27, 0.27, 0.05, 24), c: k.l, p: [0.88, 0.07, 0], r: [0, 0, PI / 2 - 0.08] },
    { geo: to(0.13, 0.035), c: k.d, p: [0.91, 0.07, 0], r: [0, PI / 2, 0] },
    { geo: ca(0.13, 0.42), c: k.m, p: [-0.3, 0.45, -0.02], r: [0, 0, 0.55] },
    { geo: cy(0.12, 0.12, 0.04, 16), c: k.l, p: [-0.45, 0.72, -0.02], r: [0, 0, 0.55] },
    { geo: sp(0.1), c: k.d, p: [0.25, -0.02, 0.29], s: [1.3, 0.8, 0.4] },
    { geo: sp(0.08), c: k.d, p: [-0.55, -0.05, 0.29], s: [1.3, 0.8, 0.4] },
    { geo: rb(1.3, 0.05, 0.1, 0.02), c: k.d, p: [0.05, -0.15, 0.26], r: [0, 0, -0.08] },
    // weed draped over the log
    { geo: ca(0.06, 0.4), c: A(k, C.green), p: [0.05, -0.24, 0.26], r: [0, 0, 0.15] },
    { geo: ca(0.05, 0.3), c: A(k, C.green), p: [-0.12, -0.24, 0.24], r: [0, 0, -0.25] },
    { geo: sp(0.1), c: A(k, C.green), p: [-0.03, 0.2, 0.2], s: [2, 0.6, 1] },
  ];
}
/** The scallop fan outline: hinge at (0, -0.6), the rounded top a scalloped arc. */
function fanPts(s = 1): [number, number][] {
  const out: [number, number][] = [[0, -0.6 * s]];
  for (let i = 0; i <= 24; i++) {
    const a = PI * 0.14 + (i / 24) * PI * 0.72;
    const wave = 1 + 0.035 * Math.cos(i * PI); // the scallops of the rim
    out.push([Math.cos(a) * 0.9 * wave * s, (-0.42 + Math.sin(a) * 1.1 * wave) * s]);
  }
  return out;
}
/** Raised ribs fanning out of the hinge (lit on the left), at depth z. */
function ribs(k: Ramp, s: number, z: number, accent: boolean): Part[] {
  const out: Part[] = [];
  for (let i = 0; i < 7; i++) {
    const a = PI * 0.24 + (i / 6) * PI * 0.52;
    const x1 = Math.cos(a) * 0.9 * s, y1 = (-0.42 + Math.sin(a) * 1.0) * s;
    // a rib swells toward the rim (thin at the hinge, fat at the scallop), lit ribs on the upper left
    const len = Math.hypot(x1, y1 + 0.48 * s);
    const ang = Math.atan2(y1 + 0.48 * s, x1);
    out.push({ geo: co(0.1 * s, len, 10), c: i >= 4 ? k.l : i === 3 ? k.m : k.d, p: [x1 / 2, (y1 - 0.48 * s) / 2, z], r: [0, 0, ang + PI / 2], s: [1, 1, 0.55] });
    if (accent && i % 2 === 1) out.push({ geo: sp(0.06 * s), c: A(k, C.rose), p: [x1 * 0.72, -0.48 * s + (y1 + 0.48 * s) * 0.72, z + 0.06] });
  }
  return out;
}
/** SHELL: a scallop with a scalloped rim, ribs lit on the left, a dark hinge with two ears and a rosy band (accent). */
function shell(k: Ramp): Part[] {
  return [
    { geo: ext(fanPts(), 0.2, 0.08), c: k.m },
    { geo: sp(0.62), c: k.m, p: [0, 0.08, 0.06], s: [1.15, 1.0, 0.28] },
    { geo: ext([[-0.38, -0.74], [0.38, -0.74], [0.24, -0.46], [-0.24, -0.46]], 0.18, 0.05), c: k.d, p: [0, 0, 0.03] },
    ...ribs(k, 1, 0.2, true),
    { geo: sp(0.12), c: C.white, p: [-0.42, 0.36, 0.2], s: [1.3, 0.7, 0.4] },
  ];
}
/** OLD ONE'S SCALE (L2e S3 big catch keepsake): one big old scale of the park pond's Old One, a broad fan wider than tall (a gently
 *  bowed root edge on top, a round free edge below): growth rings around the focus, three grooves up to the root, a lit sheen
 *  upper-left, a row of pale spines along the free edge, a silver rim gleam (the accent) and a white glint. Deep water blues. */
function oldScalePts(): [number, number][] {
  return [...arc(0, 0.02, 0.8, PI * 0.85, PI * 2.15, 30), ...arc(0, -1.0, 1.55, 1.11, PI - 1.11, 10).slice(1, -1)];
}
function oldScale(k: Ramp): Part[] {
  const fy = -0.02; // the focus
  const ring = (R: number, z: number): Part => ({ geo: to(R, 0.032, PI * 0.8), c: k.d, p: [0, fy, z], r: [0, 0, PI * 0.1] });
  const out: Part[] = [
    { geo: ext(oldScalePts(), 0.14, 0.07), c: k.d },
    { geo: ext(xf(oldScalePts(), 0.87, 0, 0.0), 0.14, 0.07), c: k.m, p: [0, 0, 0.05] },
    { geo: sp(0.3), c: k.l, p: [-0.3, 0.2, 0.19], s: [1.2, 0.8, 0.22], r: [0, 0, 0.3] },
    ring(0.24, 0.22),
    ring(0.46, 0.22),
    ...line(-0.04, fy, -0.36, 0.5, 0.026, k.d, 0.22),
    ...line(0, fy, 0, 0.56, 0.026, k.d, 0.22),
    ...line(0.04, fy, 0.36, 0.5, 0.026, k.d, 0.22),
    { geo: to(0.76, 0.045, PI * 0.45), c: A(k, C.silver), p: [0, 0.02, 0.2], r: [0, 0, PI * 1.02] },
    { geo: sp(0.08), c: C.white, p: [-0.42, 0.34, 0.26], s: [1.3, 0.8, 0.4] },
  ];
  // the spines of the free edge: small pale bumps just inside the round bottom
  for (let i = 0; i < 7; i++) {
    const a = PI * 1.2 + (i / 6) * PI * 0.6;
    out.push({ geo: sp(0.05), c: k.l, p: [Math.cos(a) * 0.66, 0.02 + Math.sin(a) * 0.66, 0.21], s: [1, 1, 0.5] });
  }
  return out;
}
/** GLASS BOTTLE: a sea-glass bottle, lit side, a cork and a rolled note (accent) inside. */
function glassBottle(k: Ramp): Part[] {
  return [
    { geo: cy(0.42, 0.44, 0.95, 32), c: k.m, p: [0, -0.35, 0] },
    { geo: cap(0.43, 1), c: k.m, p: [0, 0.12, 0], s: [1, 0.5, 1] },
    { geo: cy(0.15, 0.2, 0.42, 20), c: k.m, p: [0, 0.48, 0] },
    { geo: to(0.17, 0.05), c: k.l, p: [0, 0.68, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.14, 0.12, 0.22, 16), c: C.oak, p: [0, 0.8, 0] },
    { geo: cy(0.45, 0.45, 0.08, 32), c: k.d, p: [0, -0.84, 0] },
    // the rolled note seen through the glass
    { geo: ca(0.17, 0.5), c: A(k, C.cream), p: [0.06, -0.34, 0.36], r: [0, 0, 0.5], s: [1, 1, 0.45] },
    { geo: to(0.17, 0.035), c: C.red, p: [0.06, -0.34, 0.4], r: [PI / 2, 0, 0.5], s: [1, 1, 0.45] },
    // shine
    { geo: rb(0.1, 0.62, 0.06, 0.04), c: k.l, p: [-0.26, -0.3, 0.32], r: [0, -0.5, 0] },
    { geo: sp(0.05), c: C.white, p: [-0.27, 0.1, 0.36] },
  ];
}
/** PEARL: an open clam, its lid standing open behind, a big white pearl (accent) on the pink inside. */
function pearl(k: Ramp): Part[] {
  return [
    // the lid: a scallop standing up behind, tipped back, its pearly inside to the camera
    { geo: ext(fanPts(0.9), 0.14, 0.06), c: k.d, p: [0, -0.05, -0.42], r: [-0.42, 0, 0] },
    { geo: ext(fanPts(0.78), 0.06, 0.03), c: k.l, p: [0, -0.02, -0.33], r: [-0.42, 0, 0] },
    // the lower shell: a shallow dish, ribs on its front lip
    { geo: sp(0.9), c: k.m, p: [0, -0.52, 0.05], s: [1, 0.3, 0.75] },
    { geo: sp(0.76), c: k.l, p: [0, -0.44, 0.05], s: [1, 0.18, 0.66] },
    ...[-0.5, -0.25, 0, 0.25, 0.5].map((x): Part => ({ geo: sp(0.09), c: k.d, p: [x, -0.6, 0.62 - Math.abs(x) * 0.3], s: [1, 0.8, 0.6] })),
    { geo: sp(0.36), c: A(k, C.white), p: [0, -0.18, 0.12] },
    { geo: sp(0.11), c: C.white, p: [-0.13, -0.04, 0.36], s: [1, 0.8, 0.5] },
  ];
}
/** SUNKEN CROWN: a gold crown band with five points and ball tips, a red gem, white barnacles and seaweed (accent) hanging off it. */
function sunkenCrown(k: Ramp): Part[] {
  const out: Part[] = [
    { geo: ring(0.5, 0.66, -0.55, -0.05), c: k.m },
    { geo: to(0.66, 0.05), c: k.l, p: [0, -0.05, 0], r: [PI / 2, 0, 0] },
    { geo: to(0.66, 0.06), c: k.d, p: [0, -0.55, 0], r: [PI / 2, 0, 0] },
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + PI / 2;
    const x = Math.cos(a) * 0.58, z = Math.sin(a) * 0.58;
    out.push({ geo: co(0.17, 0.5, 4), c: i === 0 || i === 4 ? k.l : k.m, p: [x, 0.2, z], r: [0, -a, 0] });
    out.push({ geo: sp(0.09), c: k.l, p: [x, 0.47, z] });
  }
  out.push(
    { geo: new THREE.OctahedronGeometry(0.14, 0), c: C.red, p: [0, -0.3, 0.67], s: [1, 1.2, 0.5] },
    { geo: sp(0.07), c: C.cream, p: [-0.42, -0.4, 0.48] },
    { geo: sp(0.06), c: C.cream, p: [-0.3, -0.48, 0.56] },
    { geo: sp(0.05), c: C.cream, p: [0.5, -0.2, 0.42] },
    // seaweed hanging over the front and the right
    { geo: ca(0.07, 0.6), c: A(k, C.green), p: [0.3, -0.35, 0.6], r: [0.2, 0, 0.15] },
    { geo: ca(0.06, 0.45), c: A(k, C.green), p: [0.5, -0.3, 0.45], r: [0.2, 0, -0.2] },
    { geo: sp(0.1), c: A(k, C.green), p: [0.42, 0.0, 0.42], s: [2, 0.6, 1.2] },
    { geo: ca(0.05, 0.35), c: A(k, C.green), p: [-0.58, -0.4, 0.25], r: [0, 0, 0.1] },
  );
  return out;
}

// ---------------------------------------------------------------- D7 toy blocks (DB-3, 15 Dec): the bag picture is the THING, not a cube
/** An arch outline: straight sides from yb up to ys, a half-round top. */
const archPts = (w: number, yb: number, ys: number): Pt[] => [[-w, yb], [w, yb], [w, ys], ...arc(0, ys, w, 0, PI, 14), [-w, ys]];
/** A flame with three tongues (wide round foot, tall middle tongue, two side licks). */
const FLAME: Pt[] = [
  [0, -0.55], [0.36, -0.46], [0.55, -0.18], [0.52, 0.16], [0.36, 0.52], [0.26, 0.2], [0.14, 0.42], [0.04, 0.98], [-0.14, 0.5],
  [-0.3, 0.72], [-0.34, 0.3], [-0.5, 0.18], [-0.55, -0.16], [-0.38, -0.45],
];
/** LITTLE DOOR (toy_door): an arched plank door in a dark frame on a stone step: plank grooves, a lit left plank, two iron straps,
 *  a barred peephole and a brass ring pull (accent). Same oak / walnut as the world block. */
function toyDoor(k: Ramp): Part[] {
  const out: Part[] = [
    { geo: rb(1.62, 0.16, 0.7, 0.05), c: C.steel, p: [0, -1.06, 0.06] },
    { geo: ext(archPts(0.68, -1.0, 0.22), 0.3, 0.05), c: k.d, p: [0, 0, -0.04] },
    { geo: ext(archPts(0.52, -0.98, 0.22), 0.14, 0.04), c: k.m, p: [0, 0, 0.1] },
    { geo: rb(0.16, 1.5, 0.05, 0.02), c: k.l, p: [-0.38, -0.12, 0.2] },
    ...line(-0.18, -0.95, -0.18, 0.62, 0.022, k.d, 0.2),
    ...line(0.18, -0.95, 0.18, 0.62, 0.022, k.d, 0.2),
    // the peephole with one bar
    { geo: ext(archPts(0.15, 0.26, 0.42), 0.04, 0.02), c: C.ink, p: [0, 0, 0.21] },
    ...line(0, 0.26, 0, 0.56, 0.03, k.d, 0.24),
  ];
  for (const y of [0.02, -0.7]) {
    out.push({ geo: rb(0.98, 0.11, 0.05, 0.03), c: C.dusk, p: [-0.06, y, 0.23] });
    out.push({ geo: sp(0.045), c: C.steel, p: [-0.46, y + 0.01, 0.26] }, { geo: sp(0.045), c: C.steel, p: [0.3, y + 0.01, 0.26] });
  }
  out.push(
    { geo: sp(0.07), c: k.d, p: [0.32, -0.3, 0.25] },
    { geo: to(0.11, 0.035), c: A(k), p: [0.32, -0.42, 0.28] },
  );
  return out;
}
/** KICK BALL (kick_ball): a stitched leather ball, crimson with a white band (the world block's colours), seams round it,
 *  a lit cap upper-left and a white glint. */
function kickBall(k: Ramp): Part[] {
  const out: Part[] = [
    { geo: sp(0.86), c: k.m },
    // the white band: a short wide cylinder just proud of the ball, its axis tipped toward the camera
    { geo: cy(0.874, 0.874, 0.36, 40), c: A(k, C.white), r: [0.3, 0, 0.55] },
    // the stitched seam across the band
    { geo: to(0.868, 0.028), c: k.d, r: [0.2, PI / 2 - 0.35, 0] },
    // the lit cap and glint face the camera (up and a little left in the picture), set into the surface, not a bump on the rim
    { geo: sp(0.26), c: k.l, p: [0.02, 0.5, 0.6], s: [1.1, 0.8, 0.45] },
    { geo: sp(0.07), c: C.white, p: [0.0, 0.56, 0.66] },
  ];
  return out;
}
/** CAMPFIRE (campfire_block): a ring of grey stones on dark ash, crossed oak logs with lit ends, a three-tongue fire (orange accent
 *  outside, amber, a butter heart) and two sparks. */
function campfire(k: Ramp): Part[] {
  const out: Part[] = [{ geo: cy(0.7, 0.74, 0.08, 28), c: C.ink, p: [0, -0.74, 0] }];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2 + 0.2;
    const front = Math.sin(a) > -0.2; // the stones on the camera side catch the light
    out.push({ geo: sp(0.22), c: front && Math.cos(a) < 0.5 ? C.steel : C.slate, p: [Math.cos(a) * 0.8, -0.68, Math.sin(a) * 0.8], s: [1.1, 0.75, 1] });
  }
  // a teepee of three logs: each leans in by t (its top to the middle), spun round the fire; r = [0, spin, lean] (Rz then Ry)
  const t = 0.85;
  const half = 0.55;
  for (const [a, c] of [[0.2, k.m], [2.3, k.d], [4.3, k.m]] as const) {
    const off = half * Math.sin(t);
    out.push({ geo: ca(0.12, 2 * half - 0.24), c, p: [off * Math.cos(a), -0.68 + half * Math.cos(t), -off * Math.sin(a)], r: [0, a, t] });
    // the lit cut end at the foot of the log
    const fx = 2 * off * Math.cos(a), fz = -2 * off * Math.sin(a);
    out.push({ geo: sp(0.12), c: k.l, p: [fx, -0.68, fz], s: [1, 0.8, 1] });
  }
  out.push(
    { geo: ext(xf(FLAME, 0.72), 0.24, 0.05), c: A(k, C.orange), p: [0, 0.02, 0.06] },
    { geo: ext(xf(FLAME, 0.48, 0, -0.08), 0.22, 0.04), c: C.amber, p: [0, 0.0, 0.16] },
    { geo: ext(xf(FLAME, 0.24, 0, -0.2), 0.2, 0.03), c: C.butter, p: [0, 0.0, 0.26] },
    { geo: sp(0.05), c: C.butter, p: [0.42, 0.78, 0.1] },
    { geo: sp(0.04), c: C.amber, p: [-0.36, 0.95, 0.05] },
  );
  return out;
}

// ---------------------------------------------------------------- MI-12 flotsam (NOT baked yet: iconBakeList KEEPSAKE_CHARMS_PENDING)
/** CORK FLOAT: a fat cork bob, its top half painted (accent), a quill stem and a loop of line. */
function corkFloat(k: Ramp): Part[] {
  return [
    { geo: sp(0.46), c: k.m, p: [0, -0.18, 0], s: [1, 1.1, 1] },
    { geo: cap(0.47, 1), c: A(k, C.red), p: [0, -0.16, 0], s: [1, 1.05, 1] },
    { geo: to(0.47, 0.05), c: C.white, p: [0, -0.16, 0], r: [PI / 2, 0, 0] },
    { geo: cy(0.06, 0.06, 0.62, 12), c: k.l, p: [0, 0.52, 0] },
    { geo: cy(0.05, 0.02, 0.36, 12), c: k.d, p: [0, -0.84, 0] },
    { geo: to(0.12, 0.03), c: k.d, p: [0, 0.86, 0] },
    { geo: sp(0.1), c: C.white, p: [-0.2, 0.16, 0.32], s: [1, 0.7, 0.5] },
  ];
}
/** RUSTY KEY: a big old key, a round bow with a hole, a long shank, two rough bit teeth, rust flecks (accent). */
function rustyKey(k: Ramp): Part[] {
  return [
    { geo: to(0.3, 0.1), c: k.m, p: [-0.5, 0.36, 0] },
    { geo: rb(1.1, 0.16, 0.16, 0.05), c: k.m, p: [0.12, 0.02, 0], r: [0, 0, -0.55] },
    { geo: rb(0.16, 0.3, 0.14, 0.04), c: k.d, p: [0.48, -0.42, 0], r: [0, 0, -0.55] },
    { geo: rb(0.14, 0.2, 0.14, 0.04), c: k.d, p: [0.3, -0.36, 0], r: [0, 0, -0.55] },
    { geo: to(0.3, 0.04), c: k.l, p: [-0.52, 0.4, 0.06] },
    ...[[-0.2, 0.2], [0.2, -0.08], [-0.66, 0.16], [0.4, -0.2]].map(([x, y]): Part => ({ geo: sp(0.06), c: A(k, C.orange), p: [x!, y!, 0.1], s: [1, 0.8, 0.5] })),
  ];
}
/** MESSAGE BOTTLE: a green bottle lying on its side, sealed with red wax, a rolled cream letter tied with string inside. */
function messageBottle(k: Ramp): Part[] {
  return [
    { geo: cy(0.36, 0.36, 1.0, 28), c: k.m, p: [-0.12, -0.08, 0], r: [0, 0, PI / 2] },
    { geo: cap(0.37, 1), c: k.m, p: [0.38, -0.08, 0], r: [0, 0, -PI / 2], s: [1, 0.5, 1] },
    { geo: cy(0.13, 0.17, 0.34, 16), c: k.m, p: [0.62, -0.08, 0], r: [0, 0, PI / 2] },
    { geo: cy(0.15, 0.15, 0.12, 16), c: C.red, p: [0.84, -0.08, 0], r: [0, 0, PI / 2] },
    { geo: cy(0.37, 0.37, 0.06, 28), c: k.d, p: [-0.64, -0.08, 0], r: [0, 0, PI / 2] },
    { geo: ca(0.16, 0.56), c: A(k, C.cream), p: [-0.12, -0.12, 0.12], r: [0, 0, PI / 2], s: [1, 1, 0.5] },
    { geo: to(0.17, 0.03), c: C.oak, p: [-0.12, -0.12, 0.14], r: [0, PI / 2, 0], s: [1, 1, 0.5] },
    { geo: rb(0.7, 0.08, 0.06, 0.03), c: k.l, p: [-0.12, 0.18, 0.3] },
    { geo: sp(0.05), c: C.white, p: [-0.5, 0.18, 0.32] },
  ];
}
/** SEA-GLASS HEART: a frosted, worn heart of sea glass, a paler worn rim, a bright inner glow (accent) and a white glint. */
function seaglassHeart(k: Ramp): Part[] {
  // Counter-clockwise from the bottom tip: up the right side, over the right lobe, the left lobe, down the left side.
  const pts: [number, number][] = [[0, -0.78], [0.62, 0.02], ...arc(0.34, 0.22, 0.34, -0.35, PI, 10), ...arc(-0.34, 0.22, 0.34, 0, PI + 0.35, 10).slice(1), [-0.62, 0.02]];
  const heart = (s: number): [number, number][] => xf(pts, s);
  return [
    { geo: ext(heart(1), 0.3, 0.12), c: k.m, p: [0, 0.04, -0.15] },
    { geo: ext(heart(0.7), 0.1, 0.06), c: k.l, p: [0, 0.06, 0.18] },
    { geo: ext(heart(0.38), 0.08, 0.04), c: A(k, C.white), p: [0, 0.08, 0.26] },
    { geo: ext(heart(1.04), 0.06, 0.03), c: k.d, p: [0, 0.04, -0.2] },
    { geo: sp(0.07), c: C.white, p: [-0.34, 0.34, 0.32] },
  ];
}

export const KEEPSAKE_SHAPES: Record<string, Shape> = {
  ks_toy_door: { pose: 'stand', turn: 0.5, parts: toyDoor },
  ks_kick_ball: { pose: 'stand', turn: 0.3, parts: kickBall },
  ks_campfire: { pose: 'stand', turn: 0.3, parts: campfire },
  ks_armor_leather: { pose: 'face', parts: armorLeather },
  ks_armor_iron: { pose: 'face', parts: armorIron },
  ks_armor_mithril: { pose: 'face', parts: armorMithril },
  ks_ticket_carnival: { pose: 'face', roll: 0.35, parts: carnivalTicket },
  ks_ticket_midwinter: { pose: 'face', roll: -0.35, parts: midwinterTicket },
  ks_token: { pose: 'face', roll: 0.1, parts: carnivalToken },
  ks_stamp: { pose: 'face', roll: 0.08, parts: midwinterStamp },
  ks_bough: { pose: 'face', parts: pineBough },
  ks_mouse: { pose: 'face', parts: emberMouse },
  ks_moth: { pose: 'face', parts: lanternMoth },
  ks_dragon: { pose: 'face', parts: pocketDragon },
  ks_boot: { pose: 'stand', turn: 0.55, parts: oldBoot },
  ks_driftwood: { pose: 'face', roll: 0.35, parts: driftwood },
  ks_shell: { pose: 'face', roll: -0.1, parts: shell },
  ks_bottle: { pose: 'stand', turn: 0.5, parts: glassBottle },
  ks_pearl: { pose: 'stand', turn: 0.9, parts: pearl },
  ks_crown: { pose: 'stand', turn: 0.9, parts: sunkenCrown },
  ks_old_scale: { pose: 'face', roll: 0.25, parts: oldScale },
  // MI-12 flotsam (iconBakeList KEEPSAKE_CHARMS_PENDING until baked)
  ks_cork_float: { pose: 'stand', turn: 0.4, parts: corkFloat },
  ks_rusty_key: { pose: 'face', roll: 0.2, parts: rustyKey },
  ks_message_bottle: { pose: 'face', roll: 0.3, parts: messageBottle },
  ks_seaglass_heart: { pose: 'face', roll: -0.1, parts: seaglassHeart },
};
