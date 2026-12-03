// Blocky clothes: one builder per top, bottoms and outer id (shared/data/clothing.json ids, unchanged) plus the role-only
// monk_robe, the waist apron and the shoes. Every piece is a soft block on the shared bones; colours come from the Look's
// ramps [light, base, shade, deep] or the clothing icon colours.
import type { PaletteName } from '@pixel-hotel/shared';
import type { Look } from '../look3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { flatPoly, oval } from './shapes.ts';

type F = BlockyBuilder;
type Part = (f: F, L: Look) => void;
const SIDES = ['L', 'R'] as const;

// ---------- shared pieces ----------
/** The torso's scale at chest height y (it tapers toward the shoulders). */
const taperAt = (f: F, y: number): number => 1 + (f.P.taper - 1) * Math.min(1, Math.max(0, (y + 0.025) / (f.P.torsoH + 0.025)));
const frontZ = (f: F, y: number): number => (f.P.torsoD / 2) * taperAt(f, y);
const lean = (f: F): number => -Math.atan2((f.P.torsoD / 2) * (1 - f.P.taper), f.P.torsoH);
/** A thin plate lying on the torso's front (dir 1) or back (-1), from y0 to y1; `out` = how proud it stands. */
function plate(f: F, c: PaletteName, w: number, y0: number, y1: number, x = 0, out = 0.008, dir = 1, kind?: 'metal' | 'glow'): void {
  const y = (y0 + y1) / 2;
  f.box('chest', w, y1 - y0, 0.024, c, x, y, dir * (frontZ(f, y) + out - 0.012), { r: 0.012, s: 0, rx: dir * lean(f), kind });
}
/** A round button or clasp on the chest. */
function dot(f: F, c: PaletteName, size: number, x: number, y: number, out = 0.012, kind?: 'metal' | 'glow'): void {
  f.add('chest', oval(size, size, 6), c, x, y, frontZ(f, y) + out, { rx: lean(f), kind });
}
/** A flat shape (bone chest, x/y in chest space) lying on the front. */
function panel(f: F, c: PaletteName, points: [number, number][], atY: number, out = 0.013): void {
  f.add('chest', flatPoly(points.map(([x, y]) => [x, y - atY] as const)), c, 0, atY, frontZ(f, atY) + out, { rx: lean(f) });
}

const torso = (f: F, c: PaletteName, grow = 0): void => {
  const P = f.P;
  f.span('chest', P.torsoW + grow, -0.025, P.torsoH, P.torsoD + grow, c, 0, 0, { r: 0.11, top: 0.13, bot: 0.05, s: 2, taperTop: P.taper });
};

/** CLOTHES ARE THE STAR (doll r2): a contrasting band round the torso foot (the doll head hides any collar from the camera). */
const footBand = (f: F, c: PaletteName, h = 0.055): void => {
  const P = f.P;
  f.span('chest', P.torsoW + 0.02, -0.03, -0.03 + h, P.torsoD + 0.02, c, 0, 0, { r: 0.1, top: 0.012, bot: 0.012, s: 1 });
};
/** Leg-relative length (fixed hanging lengths were written for the 0.47 hip of the old body). */
const drop = (f: F, share: number): number => (f.P.hipY + 0.02) * share;

/** Long sleeves: upper and fore colour, optional cuff band; `wide` fattens them (wide robe sleeves, puffy jumpers). */
const sleeves = (f: F, upper: PaletteName, fore: PaletteName, cuff?: PaletteName, wide = 0): void => {
  const P = f.P;
  for (const s of SIDES) {
    f.span(`arm${s}`, P.armW + 0.012 + wide, -P.upper - 0.025, 0.055, P.armW + 0.022 + wide, upper, 0, 0, { r: 0.058, s: 1 });
    f.span(`fore${s}`, P.armW + wide, -P.fore + 0.005, 0.025, P.armW + 0.008 + wide, fore, 0, 0, { r: 0.036, flat: true });
    if (cuff) f.span(`fore${s}`, P.armW + 0.024 + wide, -P.fore - 0.005, -P.fore + 0.065, P.armW + 0.032 + wide, cuff, 0, 0, { r: 0.022, flat: true });
  }
};
/** Short or rolled sleeves over bare skin (`len` = share of the upper arm covered). */
const bareArms = (f: F, sleeve: PaletteName, skin: PaletteName, len: number, trim?: PaletteName): void => {
  const P = f.P;
  for (const s of SIDES) {
    f.span(`arm${s}`, P.armW - 0.012, -P.upper - 0.02, -0.02, P.armW - 0.006, skin, 0, 0, { r: 0.034, flat: true });
    f.span(`fore${s}`, P.armW - 0.016, -P.fore + 0.005, 0.02, P.armW - 0.01, skin, 0, 0, { r: 0.034, flat: true });
    f.span(`arm${s}`, P.armW + 0.028, -P.upper * len, 0.055, P.armW + 0.036, sleeve, 0, 0, { r: 0.058, s: 1 });
    if (trim) f.span(`arm${s}`, P.armW + 0.038, -P.upper * len - 0.005, -P.upper * len + 0.035, P.armW + 0.046, trim, 0, 0, { r: 0.016, s: 1 });
  }
};

const pelvis = (f: F, c: PaletteName): void => f.span('hips', f.P.torsoW - 0.04, -0.12, 0.04, f.P.torsoD - 0.025, c, 0, 0, { r: 0.06, flat: true });

const thighLen = (f: F): number => (f.P.hipY - 0.02) * 0.47;
const shinLen = (f: F): number => f.P.hipY - 0.02 - thighLen(f);
/** Legs: a thigh and a shin block per side; `grow` fattens, `cuff` is a band above the shoe. */
const legs = (f: F, thigh: PaletteName, shin: PaletteName, grow = 0, cuff?: PaletteName): void => {
  const w = f.P.legW + grow;
  for (const s of SIDES) {
    f.span(`thigh${s}`, w, -thighLen(f) - 0.025, 0.035, w + 0.012, thigh, 0, 0, { r: 0.045, flat: true });
    f.span(`shin${s}`, w - 0.012, -shinLen(f) + 0.045, 0.025, w, shin, 0, 0, { r: 0.042, flat: true });
    if (cuff) f.span(`shin${s}`, w + 0.01, -shinLen(f) + 0.095, -shinLen(f) + 0.145, w + 0.022, cuff, 0, 0, { r: 0.024, flat: true });
  }
};

/** Chunky round-toed boots with a dark sole (look.shoes). */
export function buildShoes(f: F, L: Look): void {
  const S = L.shoes;
  const y = -shinLen(f);
  const w = f.P.legW + 0.012;
  for (const s of SIDES) {
    f.span(`shin${s}`, w, y + 0.018, y + 0.125, w + 0.075, S[1], 0, 0.035, { r: 0.068, top: 0.062, bot: 0.025, s: 1 });
    f.span(`shin${s}`, w + 0.012, y, y + 0.034, w + 0.088, S[3], 0, 0.036, { r: 0.05, top: 0.008, bot: 0.012, s: 1 });
  }
}

const belt = (f: F, c: PaletteName, buckle: PaletteName = 'gold'): void => {
  const P = f.P;
  f.belted = true;
  f.span('hips', P.torsoW + 0.018, -0.012, 0.062, P.torsoD + 0.018, c, 0, 0, { r: 0.075, top: 0.016, bot: 0.016, s: 1 });
  f.box('hips', 0.085, 0.075, 0.026, buckle, 0, 0.025, P.torsoD / 2 + 0.014, { r: 0.012, s: 0, kind: 'metal' });
};

/** A hanging hem from the hips (tunics, skirts, robes): a soft block that widens downward and sways with the skirt bone.
 * `len` is a share of the leg (1 = to the floor). */
const hem = (f: F, c: PaletteName, len: number, flare: number, trim?: PaletteName, trimKind?: 'metal' | 'glow'): void => {
  const P = f.P;
  const h = (P.hipY + 0.02) * len;
  const w = (P.torsoW - 0.012) * flare;
  const d = (P.torsoD - 0.006) * flare;
  const y1 = 0.035;
  f.span('skirt', w, y1 - h, y1, d, c, 0, 0, { r: 0.085, top: 0.024, bot: 0.026, s: 1, taperTop: 1 / flare });
  if (trim) f.span('skirt', w + 0.016, y1 - h - 0.004, y1 - h + 0.04, d + 0.016, trim, 0, 0, { r: 0.1, top: 0.014, bot: 0.014, s: 1, kind: trimKind, taperTop: 0.98 });
  f.hemFront = Math.max(f.hemFront ?? 0, d / 2);
};
/** The front depth of that hem at height y (skirt bone space), for pieces lying on it. */
const hemZ = (f: F, len: number, flare: number, y: number): number => {
  const h = (f.P.hipY + 0.02) * len;
  const k = Math.min(1, Math.max(0, (0.035 - y) / h));
  return ((f.P.torsoD - 0.006) / 2) * (1 + (flare - 1) * k);
};

/** A hood lying on the back and a soft collar roll. */
const hoodDown = (f: F, c: PaletteName, inner: PaletteName): void => {
  const P = f.P;
  const z = -(P.torsoD * P.taper) / 2;
  f.box('chest', P.torsoW * 0.84, 0.19, 0.15, c, 0, P.torsoH - 0.09, z - 0.035, { r: 0.065, s: 1 });
  if (inner !== c) f.box('chest', P.torsoW * 0.6, 0.05, 0.09, inner, 0, P.torsoH + 0.002, z - 0.045, { r: 0.022, flat: true });
};
/** A short shoulder mantle (cloaks): a wide soft collar. */
const mantle = (f: F, c: PaletteName): void => {
  const P = f.P;
  f.span('chest', P.torsoW + 0.075, P.torsoH - 0.135, P.torsoH + 0.012, P.torsoD + 0.06, c, 0, 0, { r: 0.12, top: 0.09, bot: 0.022, s: 1, taperTop: 0.74 });
};
/** CLOTHING r1: the two cloak fronts hanging from the shoulders down both sides of the chest, so a cloak reads from the
 *  FRONT too (the big doll head hides the mantle and the cape). `edge` = a thin trim on the inner edges. */
const drapes = (f: F, c: PaletteName, edge?: PaletteName, edgeKind?: 'metal' | 'glow'): void => {
  const P = f.P;
  const h = P.torsoH;
  for (const sx of [-1, 1]) {
    const x = sx * ((P.torsoW * taperAt(f, h * 0.5)) / 2 - 0.05);
    plate(f, c, 0.1, -0.045, h - 0.005, x, 0.03);
    if (edge) plate(f, edge, 0.022, -0.045, h - 0.005, x - sx * 0.056, 0.034, 1, edgeKind);
  }
};
/** A four-point star (glow stitching, moonweave stars). */
const star4 = (s: number) => {
  const ring: [number, number][] = [[0, -s], [s * 0.3, -s * 0.3], [s, 0], [s * 0.3, s * 0.3], [0, s], [-s * 0.3, s * 0.3], [-s, 0], [-s * 0.3, -s * 0.3]];
  return flatPoly([[0, 0], ...ring, ring[0]!]); // a fan from the centre (flatPoly is convex-only)
};
/** A flame tongue (base on y 0, tip at h, leaning a little to the side). */
const flame = (w: number, h: number, lean = 0.2) => flatPoly([[0, 0], [w / 2, 0], [w * 0.42, h * 0.42], [w * lean, h], [-w * 0.3, h * 0.5], [-w / 2, 0]]);
/** The long cape on the cape bone (it lifts while walking). */
const cape = (f: F, c: PaletteName, lining: PaletteName): void => {
  const P = f.P;
  const len = P.torsoH + P.hipY * 0.62;
  f.span('cape', P.torsoW + 0.16, -len, 0.02, 0.055, c, 0, -0.012, { r: 0.027, s: 1, taperTop: 0.76 });
  f.span('cape', P.torsoW + 0.17, -len - 0.005, -len + 0.05, 0.062, lining, 0, -0.012, { s: 0 });
};

/** Light cloth colours: a white piece on them would vanish. */
const LIGHT = new Set<PaletteName>(['white', 'cream', 'silver', 'butter', 'sand', 'cyan', 'rose', 'lime', 'skin']);

// ---------- tops ----------
export const TOPS: Record<string, Part> = {
  t_shirt: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    torso(f, T[1]);
    bareArms(f, T[1], L.skin[1], 0.62, T[2]);
    // A round neckline and a little patch pocket.
    f.add('chest', oval(0.17, 0.11, 8, Math.PI, Math.PI * 2), L.skin[2], 0, h - 0.015, frontZ(f, h - 0.045) + 0.012, { rx: lean(f) });
    footBand(f, T[2]);
  },
  long_sleeve: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    torso(f, T[1]);
    sleeves(f, T[1], T[1], T[2]);
    plate(f, T[2], 0.06, 0.02, h - 0.06);
    for (let i = 0; i < 2; i++) dot(f, T[0], 0.05, 0, h * (0.62 - i * 0.3), 0.016);
  },
  vest: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    torso(f, T[1]);
    sleeves(f, 'cream', 'cream', 'sand');
    panel(f, 'cream', [[-0.03, 0.04], [0.03, 0.04], [0.1, h - 0.025], [-0.1, h - 0.025]], h * 0.5);
    for (let i = 0; i < 2; i++) dot(f, 'gold', 0.045, 0.088, h * (0.6 - i * 0.28), 0.017, 'metal');
    footBand(f, T[2]);
  },
  hoodie: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    torso(f, T[1], 0.025);
    sleeves(f, T[1], T[1], T[2], 0.018);
    hoodDown(f, T[2], T[3]);
    plate(f, T[2], 0.26, 0.04, 0.16, 0, 0.026);
    for (const sx of [-1, 1]) {
      plate(f, 'cream', 0.018, h - 0.19, h - 0.04, sx * 0.055, 0.024);
      dot(f, 'cream', 0.032, sx * 0.055, h - 0.195, 0.028);
    }
    f.span('hips', f.P.torsoW + 0.02, -0.03, 0.035, f.P.torsoD + 0.02, T[2], 0, 0, { r: 0.08, top: 0.014, bot: 0.014, s: 1 });
  },
  apron: (f, L) => {
    const T = L.topColor;
    const P = f.P;
    const h = P.torsoH;
    torso(f, T[1]);
    bareArms(f, T[1], L.skin[1], 0.9, T[0]);
    // CLOTHING r1: on a light shirt (the cream default!) the white apron vanished: then it is a brown leather work apron.
    const [ap, tie] = LIGHT.has(T[1]) ? (['oak', 'walnut'] as const) : (['white', 'sand'] as const);
    plate(f, ap, 0.25, 0.02, h * 0.72, 0, 0.026);
    for (const sx of [-1, 1]) plate(f, ap, 0.04, h * 0.7, h - 0.025, sx * 0.1, 0.018);
    plate(f, tie, 0.26, h * 0.68, h * 0.75, 0, 0.032);
    f.span('hips', P.torsoW * 0.8, -drop(f, 0.6), 0.045, 0.028, ap, 0, P.torsoD / 2 + 0.018, { r: 0.013, s: 1 });
    f.box('hips', 0.15, 0.08, 0.016, tie, 0, -drop(f, 0.25), P.torsoD / 2 + 0.036, { s: 0 });
  },
  tunic: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    torso(f, T[1]);
    sleeves(f, T[1], T[1], T[2]);
    panel(f, L.skin[2], [[0, h - 0.15], [0.075, h - 0.02], [-0.075, h - 0.02]], h - 0.09, 0.016);
    // CLOTHING r1 (rare): gold embroidery: a diamond with two small ones on the chest, a gold hem band.
    const dia = (s: number) => flatPoly([[0, -s], [s * 0.8, 0], [0, s], [-s * 0.8, 0]]);
    f.add('chest', dia(0.06), 'gold', 0, h * 0.5, frontZ(f, h * 0.5) + 0.014, { rx: lean(f), kind: 'metal' });
    for (const sx of [-1, 1]) f.add('chest', dia(0.03), 'gold', sx * 0.09, h * 0.5, frontZ(f, h * 0.5) + 0.014, { rx: lean(f), kind: 'metal' });
    hem(f, T[1], 0.45, 1.2, 'gold', 'metal');
    belt(f, 'walnut');
  },
  jerkin: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    torso(f, T[1]);
    sleeves(f, 'cream', 'cream', 'sand');
    panel(f, 'cream', [[-0.025, h * 0.3], [0.025, h * 0.3], [0.07, h - 0.025], [-0.07, h - 0.025]], h * 0.6);
    for (const [y, rz] of [[h * 0.45, 0.5], [h * 0.64, -0.5]] as const) f.box('chest', 0.1, 0.022, 0.014, T[3], 0, y, frontZ(f, y) + 0.018, { rz, s: 0 });
    for (const s of SIDES) f.span(`arm${s}`, f.P.armW + 0.06, -0.04, 0.075, f.P.armW + 0.07, T[2], 0, 0, { r: 0.05, flat: true });
    // CLOTHING r1 (rare): brass studs down both front edges of the leather.
    for (const sx of [-1, 1]) for (const k of [0.35, 0.62]) dot(f, 'gold', 0.034, sx * 0.13, h * k, 0.012, 'metal');
    hem(f, T[1], 0.28, 1.13, T[3]);
    belt(f, T[3]);
  },
  wayfarer_cloak: (f, L) => {
    const T = L.topColor;
    torso(f, T[1]);
    sleeves(f, T[1], T[1], T[2]);
    hem(f, T[1], 0.36, 1.18);
    belt(f, 'walnut');
    if (L.outer === 'cloak' || L.outer === 'tabard') return;
    // CLOTHING r1 (ultra rare): the cloak shows from the front (fronts with a silver edge, a silver chain between two
    // clasps) and from the back (a glowing silver star stitched on the cape, a silver hem).
    const h = f.P.torsoH;
    mantle(f, T[2]);
    hoodDown(f, T[3], T[3]);
    cape(f, T[2], 'silver');
    drapes(f, T[2], 'silver', 'metal');
    plate(f, 'silver', 0.16, h - 0.115, h - 0.095, 0, 0.05, 1, 'metal');
    for (const sx of [-1, 1]) dot(f, 'gold', 0.06, sx * 0.085, h - 0.105, 0.05, 'metal');
    const len = f.P.torsoH + f.P.hipY * 0.62;
    f.add('cape', star4(0.075), 'cyan', 0, -len * 0.42, -0.012 - 0.034, { ry: Math.PI, kind: 'glow' });
  },
  ember_robe: (f, L) => {
    const T = L.topColor;
    const P = f.P;
    const h = P.torsoH;
    torso(f, T[1]);
    sleeves(f, T[1], T[1], 'gold', 0.03);
    hem(f, T[1], 0.82, 1.3, 'gold', 'glow');
    plate(f, 'gold', 0.055, 0, h - 0.04, 0, 0.014, 1, 'metal');
    f.belted = true;
    for (const sx of [-1, 1]) f.box('chest', 0.15, 0.065, 0.055, 'gold', sx * 0.085, h - 0.035, frontZ(f, h - 0.06) - 0.012, { r: 0.022, flat: true, rz: sx * 0.42, kind: 'metal' });
    f.span('hips', P.torsoW + 0.02, -0.01, 0.065, P.torsoD + 0.02, 'gold', 0, 0, { r: 0.08, top: 0.016, bot: 0.016, s: 1, kind: 'metal' });
    // CLOTHING r1 (legendary): big two-tone flames licking up from the hem, front and back (an orange tongue with a butter
    // core), a glowing ember gem on the chest, and flame tongues rising from both cuffs.
    const bottom = 0.035 - (P.hipY + 0.02) * 0.82;
    for (const [i, x] of [-0.19, -0.095, 0, 0.095, 0.19].entries()) {
      const tall = i % 2 ? 0.15 : 0.22;
      const y = bottom + 0.03;
      const z = hemZ(f, 0.82, 1.3, bottom + 0.1) + 0.012;
      for (const dir of [1, -1]) {
        const o = { kind: 'glow' as const, ry: dir > 0 ? 0 : Math.PI, rx: -0.13 };
        f.add('skirt', flame(0.1, tall, i % 2 ? -0.15 : 0.2), 'butter', x, y, dir * z, o);
        f.add('skirt', flame(0.05, tall * 0.55, 0.1), 'white', x, y, dir * (z + 0.004), o);
      }
    }
    f.add('chest', oval(0.085, 0.1, 6), 'butter', 0, h * 0.5, frontZ(f, h * 0.5) + 0.03, { rx: lean(f), kind: 'glow' });
    f.add('chest', oval(0.045, 0.055, 6), 'white', 0, h * 0.5, frontZ(f, h * 0.5) + 0.034, { rx: lean(f), kind: 'glow' });
    for (const s of SIDES) f.add(`fore${s}`, flame(0.08, 0.1, 0.25), 'butter', 0, -P.fore + 0.06, P.armW / 2 + 0.03, { kind: 'glow' });
  },
  // ---- r3 new tops (free in clothing.json): big readable colour shapes, the doll's clothes are the star ----
  smock: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    // A peasant smock: puffy cream shirt sleeves, a cream bib down the belly (the doll head hides the chest top) with red ties, a short flared hem.
    torso(f, T[1], 0.012);
    sleeves(f, 'cream', 'cream', T[2], 0.03);
    plate(f, 'cream', 0.24, 0.03, h * 0.72, 0, 0.02);
    for (let i = 0; i < 2; i++) dot(f, 'crimson', 0.042, 0, h * (0.55 - i * 0.25), 0.034);
    hem(f, T[1], 0.3, 1.24, 'cream');
  },
  striped_shirt: (f, L) => {
    const T = L.topColor;
    const P = f.P;
    const h = P.torsoH;
    // Bold cream stripes round the torso and the upper arms (they read as stripes even at 24 px).
    torso(f, T[1]);
    sleeves(f, T[1], T[1], T[2]);
    for (const k of [0.22, 0.5, 0.78]) {
      const y = h * k;
      const s = taperAt(f, y);
      f.span('chest', P.torsoW * s + 0.014, y - 0.028, y + 0.028, P.torsoD * s + 0.014, 'cream', 0, 0, { r: 0.1, top: 0.01, bot: 0.01, s: 1 });
    }
    for (const s of SIDES) f.span(`arm${s}`, P.armW + 0.026, -P.upper * 0.6, -P.upper * 0.6 + 0.05, P.armW + 0.034, 'cream', 0, 0, { r: 0.04, flat: true });
    footBand(f, T[2]);
  },
  kirtle: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    // A long medieval dress: a laced bodice (cream X lacing), short puffed cream sleeves and a skirt to the ankles.
    torso(f, T[1]);
    bareArms(f, 'cream', L.skin[1], 0.55, T[2]);
    plate(f, T[2], 0.1, 0.03, h - 0.03, 0, 0.012);
    for (const [y, rz] of [[h * 0.3, 0.6], [h * 0.3, -0.6], [h * 0.6, 0.6], [h * 0.6, -0.6]] as const) f.box('chest', 0.09, 0.02, 0.012, 'cream', 0, y, frontZ(f, y) + 0.026, { rz, s: 0 });
    hem(f, T[1], 0.78, 1.32, T[2]);
    f.belted = true;
  },
  // CLOTHING r1 (free): a quilted doublet: puffed shoulder caps in the deep tone, a diamond quilting lattice, gold buttons.
  doublet: (f, L) => {
    const T = L.topColor;
    const h = f.P.torsoH;
    torso(f, T[1], 0.012);
    sleeves(f, T[1], T[1], 'cream');
    for (const s of SIDES) f.ball(`arm${s}`, 0.105, T[2], 0, -0.01, 0, 1.15, 0.8, 1.15, 1);
    for (const rz of [0.62, -0.62]) for (const dx of [-0.075, 0.075]) f.box('chest', 0.014, h * 0.82, 0.01, T[2], dx, h * 0.48, frontZ(f, h * 0.48) + 0.01, { s: 0, rz, rx: lean(f) });
    for (const k of [0.3, 0.55, 0.8]) dot(f, 'gold', 0.038, 0, h * k, 0.018, 'metal');
    footBand(f, T[3]);
  },
  // 3D role-only (roles3d.ts): a brown robe with a rope belt and a hood down the back.
  monk_robe: (f, L) => {
    const T = L.topColor;
    const P = f.P;
    torso(f, T[1]);
    sleeves(f, T[1], T[1], T[2], 0.04);
    hem(f, T[1], 0.82, 1.22, T[2]);
    f.belted = true;
    f.span('hips', P.torsoW + 0.022, 0.0, 0.045, P.torsoD + 0.022, 'sand', 0, 0, { r: 0.08, top: 0.018, bot: 0.018, s: 1 });
    const rope = drop(f, 0.5);
    f.box('hips', 0.036, rope, 0.03, 'sand', 0.09, -rope / 2 + 0.015, hemZ(f, 0.82, 1.22, -rope / 2) + 0.014, { s: 0, rx: -0.07 });
    f.ball('hips', 0.036, 'sand', 0.09, -rope + 0.01, hemZ(f, 0.82, 1.22, -rope) + 0.016, 1, 1, 1, 1);
    hoodDown(f, T[2], T[3]);
  },
};

// ---------- bottoms ----------
export const BOTTOMS: Record<string, Part> = {
  trousers: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    legs(f, B[1], B[1], 0, B[2]);
  },
  shorts: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    legs(f, L.skin[1], L.skin[1], -0.03, 'cream');
    for (const s of SIDES) f.span(`thigh${s}`, f.P.legW + 0.016, -thighLen(f) * 0.82, 0.04, f.P.legW + 0.03, B[1], 0, 0, { r: 0.045, top: 0.045, bot: 0.016, s: 1 });
  },
  skirt: (f, L) => {
    const B = L.legsColor;
    legs(f, L.skin[1], L.skin[1], -0.035);
    hem(f, B[1], 0.58, 1.33, B[2]);
  },
  baggy: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    const w = f.P.legW;
    for (const s of SIDES) {
      f.span(`thigh${s}`, w + 0.045, -thighLen(f) - 0.03, 0.035, w + 0.06, B[1], 0, 0, { r: 0.075, s: 1 });
      f.span(`shin${s}`, w + 0.045, -shinLen(f) + 0.12, 0.03, w + 0.058, B[1], 0, 0, { r: 0.075, s: 1 });
      f.span(`shin${s}`, w - 0.012, -shinLen(f) + 0.085, -shinLen(f) + 0.135, w, B[2], 0, 0, { r: 0.024, flat: true });
      // CLOTHING r1: a light fold band where the wide leg gathers (baggy read the same as trousers on the sheet).
      f.span(`shin${s}`, w + 0.055, -shinLen(f) + 0.13, -shinLen(f) + 0.165, w + 0.066, B[0], 0, 0, { r: 0.06, flat: true });
    }
    // A cream drawstring knot hanging from the waist.
    for (const sx of [-1, 1]) f.box('hips', 0.02, 0.09, 0.016, 'cream', sx * 0.03, -0.05, f.P.torsoD / 2 + 0.006, { s: 0, rz: sx * 0.25 });
  },
  overalls: (f, L) => {
    const B = L.legsColor;
    const P = f.P;
    const h = P.torsoH;
    pelvis(f, B[1]);
    legs(f, B[1], B[1], 0.006, B[0]);
    f.span('hips', P.torsoW + 0.012, -0.03, 0.065, P.torsoD + 0.012, B[1], 0, 0, { r: 0.08, top: 0.018, bot: 0.018, s: 1 });
    // The bib stands proud of whatever the top draws on the chest.
    plate(f, B[1], 0.27, 0.03, h * 0.58, 0, 0.034);
    plate(f, B[2], 0.12, h * 0.26, h * 0.43, 0, 0.04);
    for (const sx of [-1, 1]) {
      plate(f, B[1], 0.052, h * 0.52, h - 0.015, sx * 0.105, 0.032);
      plate(f, B[1], 0.052, 0.03, h - 0.015, sx * 0.105, 0.016, -1);
      dot(f, 'gold', 0.046, sx * 0.105, h * 0.56, 0.05, 'metal');
    }
  },
  kilt: (f, L) => {
    const B = L.legsColor;
    legs(f, L.skin[1], 'cream', -0.025, 'crimson');
    hem(f, B[1], 0.54, 1.25);
    const h = (f.P.hipY + 0.02) * 0.54;
    // Tartan: two bands round and two upright stripes, a sporran in front.
    for (const [k, c] of [[0.52, 'crimson'], [0.82, 'cream']] as const) {
      const y = 0.035 - h * k;
      const s = 1 + 0.25 * k;
      f.span('skirt', (f.P.torsoW - 0.012) * s + 0.008, y - 0.014, y + 0.014, (f.P.torsoD - 0.006) * s + 0.008, c, 0, 0, { r: 0.1, top: 0.008, bot: 0.008, s: 1 });
    }
    for (const x of [-0.14, 0.14]) f.box('skirt', 0.026, h * 0.9, 0.012, 'crimson', x, 0.035 - h * 0.52, hemZ(f, 0.54, 1.25, 0.035 - h * 0.52) + 0.009, { s: 0, rx: -0.12 });
    f.box('skirt', 0.11, 0.11, 0.05, 'walnut', 0, 0.035 - h * 0.46, hemZ(f, 0.54, 1.25, 0.035 - h * 0.46) + 0.022, { r: 0.025, flat: true });
  },
  breeches: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    const w = f.P.legW;
    for (const s of SIDES) {
      f.span(`thigh${s}`, w + 0.06, -thighLen(f) - 0.015, 0.035, w + 0.07, B[1], 0, 0, { r: 0.075, s: 1 });
      f.span(`shin${s}`, w - 0.02, -shinLen(f) + 0.05, 0.025, w - 0.008, 'white', 0, 0, { r: 0.05, s: 1 });
      // CLOTHING r1 (rare): a crimson garter under the knee with a gold button on the outer side.
      f.span(`shin${s}`, w + 0.004, -0.06, -0.008, w + 0.016, 'crimson', 0, 0, { r: 0.02, flat: true });
      f.ball(`shin${s}`, 0.022, 'gold', (s === 'L' ? -1 : 1) * (w / 2 + 0.008), -0.034, 0.012, 0.6, 1, 1, 1, { kind: 'metal' });
    }
  },
  // r3 (free): trousers with big contrasting knee patches and a rolled cuff.
  patched: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    legs(f, B[1], B[1], 0.004, B[0]);
    const w = f.P.legW;
    // CLOTHING r1: bigger patches where the camera sees them (left knee, right shin), each with a dark cross stitch.
    const pz = (w + 0.012) / 2 + 0.008;
    for (const [bone, c, y, rz] of [['shinL', 'tan', -0.035, 0.14], ['shinR', 'oak', -shinLen(f) * 0.42, -0.12]] as const) {
      f.box(bone, w * 0.96, 0.12, 0.016, c, 0, y, pz, { s: 0, rz });
      for (const d of [0.7, -0.7]) f.box(bone, 0.075, 0.014, 0.01, 'walnut', 0, y, pz + 0.011, { s: 0, rz: rz + d });
    }
  },
  // CLOTHING r1 (free): striped hose: bold cream rings round both legs (they read even as a 10 px sliver), a short trunk.
  striped_hose: (f, L) => {
    const B = L.legsColor;
    pelvis(f, B[1]);
    legs(f, B[1], B[1], -0.008);
    const w = f.P.legW - 0.008;
    for (const s of SIDES) {
      f.box(`thigh${s}`, w + 0.014, 0.042, w + 0.026, 'cream', 0, -thighLen(f) * 0.55, 0, { s: 0 });
      for (const k of [0.25, 0.6]) f.box(`shin${s}`, w + 0.002, 0.042, w + 0.014, 'cream', 0, -shinLen(f) * k, 0, { s: 0 });
    }
    f.span('hips', f.P.torsoW + 0.01, -0.07, 0.04, f.P.torsoD + 0.01, B[2], 0, 0, { r: 0.07, top: 0.016, bot: 0.016, s: 1 });
  },
  moonweave: (f, L) => {
    const B = L.legsColor;
    legs(f, L.skin[1], L.skin[1], -0.035);
    // CLOTHING r1 (ultra rare): a glowing pale hem band and fewer, BIGGER stars (the small ones vanished at phone size).
    hem(f, B[1], 0.8, 1.36, 'cyan', 'glow');
    const star = star4(0.045);
    for (const [x, k] of [[-0.14, 0.42], [0.03, 0.68], [0.16, 0.34], [-0.06, 0.2]] as const) {
      const y = 0.035 - (f.P.hipY + 0.02) * 0.8 * k;
      for (const dir of [1, -1]) f.add('skirt', star, 'white', x, y, dir * (hemZ(f, 0.8, 1.36, y) + 0.008), { kind: 'glow', ry: dir > 0 ? 0 : Math.PI, rx: -0.15 });
    }
  },
};

// ---------- outer pieces (fixed colours: the clothing icon colours) ----------
export const OUTER: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  belt: (f, a, b) => {
    // The top may have belted already: then only the pouch is new.
    if (!f.belted) belt(f, a, b);
    f.box('hips', 0.11, 0.12, 0.075, a, f.P.torsoW / 2 - 0.05, -0.05, f.P.torsoD / 2 + 0.014, { r: 0.035, s: 1 });
    f.box('hips', 0.115, 0.035, 0.085, 'oak', f.P.torsoW / 2 - 0.05, -0.002, f.P.torsoD / 2 + 0.014, { r: 0.016, flat: true });
  },
  tabard: (f, a, b) => {
    const P = f.P;
    const h = P.torsoH;
    for (const dir of [1, -1]) {
      plate(f, a, P.torsoW * 0.6, -0.01, h - 0.015, 0, dir > 0 ? 0.046 : 0.026, dir);
      f.span('hips', P.torsoW * 0.62, -drop(f, 0.55), 0.03, 0.028, a, 0, dir * (P.torsoD / 2 + 0.036), { s: 0 });
      f.span('hips', P.torsoW * 0.63, -drop(f, 0.55) - 0.005, -drop(f, 0.55) + 0.04, 0.034, b, 0, dir * (P.torsoD / 2 + 0.036), { s: 0, kind: 'metal' });
    }
    plate(f, b, 0.045, h * 0.26, h * 0.74, 0, 0.052, 1, 'metal');
    plate(f, b, 0.17, h * 0.52, h * 0.62, 0, 0.054, 1, 'metal');
    if (!f.belted) belt(f, 'walnut');
  },
  cloak: (f, a, b) => {
    // CLOTHING r1 (rare): fronts down both sides of the chest (it read only from behind), a gold clasp on each front.
    cape(f, a, b);
    mantle(f, b);
    drapes(f, a, b);
    for (const sx of [-1, 1]) dot(f, 'gold', 0.065, sx * 0.08, f.P.torsoH - 0.1, 0.05, 'metal');
  },
};

/** The waiter's waist apron (Look.apron, when no outer piece is worn). */
export function buildWaistApron(f: F): void {
  const P = f.P;
  const z = Math.max(P.torsoD / 2 + 0.018, (f.hemFront ?? 0) + 0.014);
  const rx = f.hemFront ? -0.12 : 0;
  f.span('hips', P.torsoW + 0.026, 0.0, 0.05, P.torsoD + 0.026, 'cream', 0, 0, { r: 0.08, top: 0.018, bot: 0.018, s: 1 });
  const h = Math.min(0.24, drop(f, 0.55));
  f.box('hips', P.torsoW * 0.76, h, 0.026, 'cream', 0, 0.03 - h / 2, z, { r: 0.012, flat: true, rx });
  f.box('hips', 0.13, Math.min(0.07, h * 0.4), 0.014, 'sand', 0.07, 0.03 - h * 0.45, z + 0.019, { s: 0, rx });
}
