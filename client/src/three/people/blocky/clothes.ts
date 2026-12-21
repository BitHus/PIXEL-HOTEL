// Blocky clothes: one builder per top, bottoms and outer id (shared/data/clothing.json ids, unchanged) plus the role-only
// monk_robe, the waist apron and the shoes. Every piece is a soft block on the shared bones; colours come from the Look's
// ramps [light, base, shade, deep] or the clothing icon colours.
import { getClothing, type PaletteName } from '@pixel-hotel/shared';
import { ramp4, type Look, type Ramp4 } from '../look3d.ts';
import type { MatKind } from '../rig3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { addDrape, addDrapeBands, drapeBackZ, type DrapeSpec } from './drape.ts';
import { emberGeo, glintGeo } from './rarityFx.ts';
import { flatPoly, oval, ring } from './shapes.ts';
import { SET_OUTER } from './setPieces.ts';

type F = BlockyBuilder;
type Part = (f: F, L: Look) => void;
const SIDES = ['L', 'R'] as const;

// ---------- shared pieces ----------
/** The torso's scale at chest height y (it tapers toward the shoulders). */
const taperAt = (f: F, y: number): number => 1 + (f.P.taper - 1) * Math.min(1, Math.max(0, (y + 0.025) / (f.P.torsoH + 0.025)));
const frontZ = (f: F, y: number): number => (f.P.torsoD / 2) * taperAt(f, y);
const lean = (f: F): number => -Math.atan2((f.P.torsoD / 2) * (1 - f.P.taper), f.P.torsoH);
/** A thin plate lying on the torso's front (dir 1) or back (-1), from y0 to y1; `out` = how proud it stands. */
function plate(f: F, c: PaletteName, w: number, y0: number, y1: number, x = 0, out = 0.008, dir = 1, kind?: MatKind): void {
  const y = (y0 + y1) / 2;
  f.box('chest', w, y1 - y0, 0.024, c, x, y, dir * (frontZ(f, y) + out - 0.012), { r: 0.012, s: 0, rx: dir * lean(f), kind });
}
/** A round button or clasp on the chest. */
function dot(f: F, c: PaletteName, size: number, x: number, y: number, out = 0.012, kind?: MatKind): void {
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

const belt = (f: F, c: PaletteName, buckle: PaletteName = 'gold', kind: 'metal' | 'sheen' = 'metal'): void => {
  const P = f.P;
  f.belted = true;
  f.span('hips', P.torsoW + 0.018, -0.012, 0.062, P.torsoD + 0.018, c, 0, 0, { r: 0.075, top: 0.016, bot: 0.016, s: 1 });
  f.box('hips', 0.085, 0.075, 0.026, buckle, 0, 0.025, P.torsoD / 2 + 0.014, { r: 0.012, s: 0, kind });
};

// ---------- EI-A1 rarity helpers (people/blocky/rarityFx.ts) ----------
/** RARE AND UP HAVE FIXED DESIGN COLOURS (plan 5.2): the piece's own ramp (icon colour 1) and accent (icon colour 2), so a
 *  piece is known at a glance whatever colour the player picked. */
const fixedRamp = (id: string, fb: PaletteName): [Ramp4, PaletteName] => {
  const c = getClothing(id)?.icon?.colors as PaletteName[] | undefined;
  return [ramp4(c?.[0] ?? fb), c?.[1] ?? fb];
};
/** A star glint (twinkle) on a bone: flashes on its own beat, seen from every side. */
const glint = (f: F, bone: Parameters<F['add']>[0], c: PaletteName, size: number, seed: number, x: number, y: number, z: number): void => f.add(bone, glintGeo(size, seed), c, x, y, z, { kind: 'spark' });
/** A rising ember (radiant). */
const ember = (f: F, bone: Parameters<F['add']>[0], c: PaletteName, seed: number, x: number, y: number, z: number): void => f.add(bone, emberGeo(0.024, seed), c, x, y, z, { kind: 'ember' });

/** A hanging hem from the hips (tunics, skirts, robes): a soft block that widens downward and sways with the skirt bone.
 * `len` is a share of the leg (1 = to the floor). */
const hem = (f: F, c: PaletteName, len: number, flare: number, trim?: PaletteName, trimKind?: MatKind): void => {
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
const drapes = (f: F, c: PaletteName, edge?: PaletteName, edgeKind?: MatKind): void => {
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
/** Where the body's middle is in the cape bone's space (the bone sits just behind the shoulders). */
const capeCz = (f: F): number => (f.P.torsoD * f.P.taper) / 2 + 0.025;
/** EI-A2 r4: a cape as CLOTH hanging from the shoulders (drape.ts): narrow and close at the top, flaring to a wavy hem `len`
 *  below, `wide` = how far the hem stands out past the body. On the cape bone (it lifts while walking). */
export const capeSpec = (f: F, len: number, wide: number, folds: number, depth: number, trimAt = 0.86): DrapeSpec => {
  const P = f.P;
  const back = (P.torsoD * P.taper) / 2;
  return {
    a0: -0.9,
    a1: 0.9,
    top: { rx: (P.torsoW * P.taper) / 2 + 0.09, rz: back + 0.03, y: 0.02 },
    hem: { rx: P.torsoW / 2 + wide, rz: back + 0.03 + wide * 0.55, y: -len },
    folds,
    depth,
    cz: capeCz(f),
    rows: [0, trimAt, 1],
  };
};
/** The long cape of the cloaks: the outside in c, a hem band and the inside in the lining colour. */
const cape = (f: F, c: PaletteName, lining: PaletteName): void => {
  addDrape(f, 'cape', capeSpec(f, f.P.torsoH + f.P.hipY * 0.62, 0.15, 3, 0.04), c, lining, lining);
};

/** Light cloth colours: a white piece on them would vanish. */
const LIGHT = new Set<PaletteName>(['white', 'cream', 'silver', 'butter', 'sand', 'cyan', 'rose', 'lime', 'skin']);

// ---------- tops ----------
export const TOPS: Record<string, Part> = {
  // D24 Last Table. Plum wool over a cream shirt, with brass buttons and a folded service cloth.
  last_table_waistcoat: (f) => {
    const h = f.P.torsoH;
    const w = f.P.torsoW;
    torso(f, 'plum', 0.012);
    sleeves(f, 'cream', 'cream', 'navy', 0.008);
    footBand(f, 'walnut', 0.072);
    // A low V and gold-edged turned lapels stay visible below the doll's chin.
    panel(f, 'cream', [[-0.097, h * 0.83], [0, h * 0.44], [0.097, h * 0.83]], h * 0.66, 0.011);
    for (const s of [-1, 1]) {
      panel(f, 'gold', [[s * 0.132, h * 0.79], [s * 0.138, h * 0.58], [0, h * 0.34], [s * 0.10, h * 0.81]], h * 0.57, 0.015);
      panel(f, 'navy', [[s * 0.127, h * 0.82], [s * 0.129, h * 0.60], [0, h * 0.39], [s * 0.075, h * 0.82]], h * 0.58, 0.019);
    }
    // Folded pocket linen, welt and two brass buttons.
    panel(f, 'cream', [[0.071, h * 0.28], [0.099, h * 0.43], [0.118, h * 0.36], [0.15, h * 0.405], [0.147, h * 0.28]], h * 0.34, 0.025);
    plate(f, 'navy', 0.105, h * 0.22, h * 0.30, 0.11, 0.029);
    for (const k of [0.19, 0.36]) dot(f, 'gold', 0.043, 0, h * k, 0.024, 'sheen');
    // A folded service cloth hangs from the upper arm, clear of the hand and tray.
    const x = -f.P.armW / 2 - 0.065;
    f.box('armL', 0.15, 0.25, 0.14, 'cream', x, -0.145, 0, { r: 0.025, s: 1, rz: -0.16 });
    f.box('armL', 0.155, 0.028, 0.145, 'navy', x - 0.012, -0.222, 0, { r: 0.012, s: 0, rz: -0.16 });
    // Back cinch and keeper.
    plate(f, 'navy', w * 0.56, h * 0.235, h * 0.36, 0, 0.014, -1);
    plate(f, 'gold', 0.056, h * 0.215, h * 0.38, 0, 0.023, -1, 'sheen');
  },
  // EI-R1: the bound LINEN UNDERCLOTHES (an empty top, look3d LINEN): a plain undyed sand vest with short sleeves, no trim, so
  // a doll is never naked and nothing about it looks like a piece you own.
  linen: (f, L) => {
    torso(f, 'sand');
    bareArms(f, 'sand', L.skin[1], 0.4);
    footBand(f, 'tan', 0.04);
  },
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
  // EI-A1 (common, "hooded smock"): ONE colour block + ONE trim, the player's colour. A roomy body that hangs a little over
  // the hips, a big kangaroo pocket where the camera sees it, chunky ribbed cuffs and band, and a FULL hood up the back of the
  // head (the lump shows beside and behind the head; the old hood lay flat on the back, hidden by the head).
  hoodie: (f, L) => {
    const T = L.topColor;
    const P = f.P;
    const h = P.torsoH;
    torso(f, T[1], 0.04);
    sleeves(f, T[1], T[1], T[2], 0.03);
    // The hood: a soft cowl standing up behind the head, its opening rim in the trim colour.
    const z = -(P.torsoD * P.taper) / 2;
    f.span('chest', P.torsoW * 0.98, h - 0.12, h + 0.26, 0.2, T[1], 0, z - 0.1, { r: 0.09, top: 0.1, bot: 0.04, s: 1, taperTop: 0.8 });
    f.span('chest', P.torsoW * 0.9, h - 0.06, h + 0.2, 0.05, T[2], 0, z + 0.0, { r: 0.05, top: 0.06, bot: 0.02, s: 1, taperTop: 0.8 });
    // Kangaroo pocket (lighter tone, one slit line) and two drawstrings with knots.
    plate(f, T[0], 0.3, 0.025, h * 0.42, 0, 0.034);
    plate(f, T[2], 0.2, h * 0.38, h * 0.42, 0, 0.04);
    for (const sx of [-1, 1]) {
      plate(f, 'cream', 0.02, h * 0.5, h - 0.03, sx * 0.06, 0.03);
      dot(f, 'cream', 0.04, sx * 0.06, h * 0.49, 0.036);
    }
    // Ribbed band round the hips.
    f.span('hips', P.torsoW + 0.05, -0.05, 0.03, P.torsoD + 0.05, T[2], 0, 0, { r: 0.08, top: 0.016, bot: 0.016, s: 1 });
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
  // EI-A1 (rare, SHEEN): fixed walnut leather + tan. Outline: big PUFFED SHOULDER PADS standing past the arms under the
  // head, and a split skirt of four leather tabs. The sheen sweeps the brass (pad rims, studs, the broad belt's buckle).
  jerkin: (f) => {
    const [T, acc] = fixedRamp('jerkin', 'walnut');
    const P = f.P;
    const h = P.torsoH;
    torso(f, T[1], 0.012);
    sleeves(f, 'cream', 'cream', acc, 0.02);
    panel(f, 'cream', [[-0.025, h * 0.3], [0.025, h * 0.3], [0.07, h - 0.025], [-0.07, h - 0.025]], h * 0.6);
    for (const [y, rz] of [[h * 0.45, 0.5], [h * 0.64, -0.5]] as const) f.box('chest', 0.1, 0.022, 0.014, T[3], 0, y, frontZ(f, y) + 0.018, { rz, s: 0 });
    for (const s of SIDES) {
      const sx = s === 'L' ? -1 : 1;
      // A two-step shoulder pad: a wide leather puff and a smaller cap on it, with a brass rim (sheen).
      f.ball(`arm${s}`, 0.12, T[2], sx * 0.045, -0.005, 0, 1.45, 0.78, 1.25, 2);
      f.ball(`arm${s}`, 0.1, T[1], sx * 0.06, 0.04, 0, 1.25, 0.62, 1.05, 1);
      f.span(`arm${s}`, P.armW + 0.2, -0.07, -0.045, P.armW + 0.14, 'gold', sx * 0.045, 0, { r: 0.05, flat: true, kind: 'sheen' });
    }
    for (const sx of [-1, 1]) for (const k of [0.3, 0.55, 0.8]) dot(f, 'gold', 0.04, sx * 0.13, h * k, 0.014, 'sheen');
    // Four leather tabs in front instead of one hem (they flare out at the sides).
    for (const [x, rz] of [[-0.16, -0.32], [-0.055, -0.08], [0.055, 0.08], [0.16, 0.32]] as const) {
      f.box('hips', 0.115, 0.17, 0.03, T[1], x, -0.085, P.torsoD / 2 + 0.02, { r: 0.025, flat: true, rz });
    }
    // The back: one wide flap (the tabs only show from the front).
    f.box('hips', P.torsoW * 0.9, 0.16, 0.03, T[1], 0, -0.08, -P.torsoD / 2 - 0.02, { r: 0.025, flat: true });
    f.span('hips', P.torsoW + 0.04, -0.02, 0.075, P.torsoD + 0.04, T[3], 0, 0, { r: 0.08, top: 0.016, bot: 0.016, s: 1 });
    f.belted = true;
    f.box('hips', 0.13, 0.1, 0.03, 'gold', 0, 0.028, P.torsoD / 2 + 0.034, { r: 0.016, s: 0, kind: 'sheen' });
  },
  // EI-A1 (ultra rare, TWINKLE): fixed dusk + navy, silver edges. Outline: a POINTED HOOD rising behind the head (its tip shows
  // over the head; only without a hat) and a cloak flaring past the legs at the hem. Motion: the cape swings (cape bone).
  // Glints: the clasp star, the hood tip and the star stitched on the back.
  wayfarer_cloak: (f, L) => {
    const [T] = fixedRamp('wayfarer_cloak', 'dusk');
    const P = f.P;
    torso(f, T[1]);
    sleeves(f, T[1], T[1], T[2]);
    hem(f, T[1], 0.36, 1.18);
    belt(f, 'walnut');
    if (L.outer === 'cloak' || L.outer === 'tabard') return;
    const h = P.torsoH;
    mantle(f, T[2]);
    // The cloak (navy, lined dusk): wide at the hem, narrow at the shoulders, a deep lining band along the hem.
    const C = ramp4('navy');
    const len = P.torsoH + P.hipY * 0.95;
    const cloth = capeSpec(f, len, 0.2, 3, 0.05, 0.88);
    addDrape(f, 'cape', cloth, C[1], T[1], T[1]);
    drapes(f, C[1], 'silver', 'metal');
    // The hood: a soft cowl behind the head whose long point (liripipe) droops back over the crown and shows above it.
    if (!L.hat) {
      const hz = -P.headD / 2 - 0.03;
      f.span('head', P.headW * 0.9, 0.02, P.headH * 0.92, 0.18, C[1], 0, hz, { r: 0.12, top: 0.16, bot: 0.04, s: 1, taperTop: 0.8 });
      f.span('head', P.headW * 0.94, 0.0, 0.06, 0.2, 'silver', 0, hz + 0.01, { r: 0.04, top: 0.012, bot: 0.012, s: 1, kind: 'metal' });
      f.ball('head', 0.13, C[1], 0, P.headH * 0.92, hz - 0.02, 1.2, 0.9, 1, 2);
      f.spike('head', 0.2, 0.24, 0.17, C[1], 0, P.headH * 0.98, hz - 0.06, { rx: -1.05 });
      f.ball('head', 0.04, 'silver', 0, P.headH * 0.98 + 0.15, hz - 0.28, 1, 1, 1, 1, { kind: 'metal' });
      glint(f, 'head', 'cyan', 0.08, 0.13, 0, P.headH + 0.16, hz - 0.3);
    }
    // The chain between two clasps and the twinkling star clasp in the middle.
    plate(f, 'silver', 0.16, h - 0.115, h - 0.095, 0, 0.05, 1, 'metal');
    for (const sx of [-1, 1]) dot(f, 'gold', 0.06, sx * 0.085, h - 0.105, 0.05, 'metal');
    f.add('chest', star4(0.05), 'silver', 0, h - 0.105, frontZ(f, h - 0.1) + 0.06, { rx: lean(f), kind: 'metal' });
    glint(f, 'chest', 'cyan', 0.085, 0.47, 0, h - 0.105, frontZ(f, h - 0.1) + 0.075);
    // the star stitched on the back lies on the cloth's middle fold (tilted with its fall)
    const fall = Math.atan2(cloth.hem.rz - cloth.top.rz + cloth.depth, len);
    f.add('cape', star4(0.1), 'cyan', 0, -len * 0.45, drapeBackZ(cloth, 0.45) - 0.008, { ry: Math.PI, rx: fall, kind: 'glow' });
    glint(f, 'cape', 'white', 0.09, 0.81, 0, -len * 0.45, drapeBackZ(cloth, 0.45) - 0.04);
    glint(f, 'cape', 'cyan', 0.06, 0.29, 0.2, -len * 0.85, drapeBackZ(cloth, 0.85) - 0.04);
  },
  // EI-A1 (legendary, RADIANT): fixed orange + gold. A shape no other piece has: a floor-length A-line robe, BELL SLEEVES
  // hanging wide, and a FLAME COLLAR whose tongues rise beside the head. Steady glow (hem flames, collar, chest gem, cuffs) and
  // up to 12 embers rising from the hem and the collar.
  ember_robe: (f) => {
    const [T] = fixedRamp('ember_robe', 'orange');
    const P = f.P;
    const h = P.torsoH;
    const LEN = 0.98;
    const FL = 1.72;
    torso(f, T[1]);
    sleeves(f, T[1], T[1], undefined, 0.02);
    // Bell sleeves: wide flared cuffs off the forearms with a glowing gold rim.
    for (const s of SIDES) {
      f.span(`fore${s}`, P.armW + 0.2, -P.fore - 0.08, 0.02, P.armW + 0.16, T[1], 0, 0, { r: 0.05, top: 0.02, bot: 0.03, s: 1, taperTop: 0.55 });
      f.span(`fore${s}`, P.armW + 0.22, -P.fore - 0.09, -P.fore - 0.055, P.armW + 0.18, 'butter', 0, 0, { r: 0.05, top: 0.01, bot: 0.01, s: 1, kind: 'glow' });
    }
    hem(f, T[1], LEN, FL, 'butter', 'glow');
    plate(f, 'gold', 0.055, 0, h - 0.04, 0, 0.014, 1, 'metal');
    f.belted = true;
    f.span('hips', P.torsoW + 0.02, -0.01, 0.065, P.torsoD + 0.02, 'gold', 0, 0, { r: 0.08, top: 0.016, bot: 0.016, s: 1, kind: 'metal' });
    // The flame collar: a gold yoke and five tongues standing up round the back and sides of the head (orange with a butter core).
    f.span('chest', P.torsoW + 0.1, h - 0.07, h + 0.02, P.torsoD + 0.06, 'gold', 0, -0.01, { r: 0.1, top: 0.03, bot: 0.02, s: 1, taperTop: 0.8, kind: 'metal' });
    for (const [x, tall, rz, z] of [[-0.5, 0.5, 0.5, -0.02], [-0.33, 0.58, 0.24, -0.16], [0, 0.42, 0, -0.26], [0.33, 0.58, -0.24, -0.16], [0.5, 0.5, -0.5, -0.02]] as const) {
      f.add('chest', flame(0.17, tall, x < 0 ? 0.3 : x > 0 ? -0.3 : 0.1), 'orange', x, h - 0.04, z, { kind: 'glow', rz, ry: x * 0.9 });
      f.add('chest', flame(0.09, tall * 0.6, 0.1), 'butter', x, h - 0.04, z + 0.006, { kind: 'glow', rz, ry: x * 0.9 });
      f.add('chest', flame(0.17, tall, x < 0 ? 0.3 : x > 0 ? -0.3 : 0.1), 'orange', x, h - 0.04, z - 0.004, { kind: 'glow', rz, ry: Math.PI + x * 0.9 });
    }
    // Hem flames licking up, front and back (an orange tongue with a butter core).
    const bottom = 0.035 - (P.hipY + 0.02) * LEN;
    for (const [i, x] of [-0.26, -0.13, 0, 0.13, 0.26].entries()) {
      const tall = i % 2 ? 0.16 : 0.24;
      const y = bottom + 0.03;
      const z = hemZ(f, LEN, FL, bottom + 0.1) + 0.012;
      for (const dir of [1, -1]) {
        const o = { kind: 'glow' as const, ry: dir > 0 ? 0 : Math.PI, rx: -0.2 };
        f.add('skirt', flame(0.12, tall, i % 2 ? -0.15 : 0.2), 'butter', x, y, dir * z, o);
        f.add('skirt', flame(0.06, tall * 0.55, 0.1), 'white', x, y, dir * (z + 0.004), o);
      }
    }
    f.add('chest', oval(0.09, 0.11, 6), 'butter', 0, h * 0.5, frontZ(f, h * 0.5) + 0.03, { rx: lean(f), kind: 'glow' });
    f.add('chest', oval(0.05, 0.06, 6), 'white', 0, h * 0.5, frontZ(f, h * 0.5) + 0.034, { rx: lean(f), kind: 'glow' });
    // Embers: 8 round the hem, 4 off the collar (EMBER_MAX 12).
    const rx = ((P.torsoW - 0.012) * FL) / 2;
    const rz = ((P.torsoD - 0.006) * FL) / 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      ember(f, 'skirt', i % 3 ? 'orange' : 'butter', (i * 0.137 + 0.05) % 1, Math.sin(a) * rx * 0.95, bottom + 0.06 + (i % 3) * 0.05, Math.cos(a) * rz * 0.95);
    }
    for (const [i, x] of [-0.42, -0.25, 0.25, 0.42].entries()) ember(f, 'chest', i % 2 ? 'butter' : 'orange', 0.61 + i * 0.09, x, h + 0.1, -0.1);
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
  // EI-R1: the bound linen drawers (an empty bottoms): short undyed sand legs over bare shins.
  linen: (f, L) => {
    pelvis(f, 'sand');
    legs(f, L.skin[1], L.skin[1], -0.03);
    for (const s of SIDES) f.span(`thigh${s}`, f.P.legW + 0.012, -thighLen(f) * 0.7, 0.04, f.P.legW + 0.024, 'sand', 0, 0, { r: 0.045, top: 0.045, bot: 0.016, s: 1 });
  },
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
  // EI-A1 (rare, SHEEN): fixed pine tartan + crimson. Outline: a deep PLEATED FLARE (wider than the legs below the hands) and
  // the loose end of the plaid hanging from the belt on the left side past the hem. Sheen: the belt buckle, the plaid's round
  // brooch and the sporran clasp.
  kilt: (f, L) => {
    const [B, acc] = fixedRamp('kilt', 'pine');
    const P = f.P;
    const LEN = 0.64;
    const FL = 1.72;
    legs(f, L.skin[1], 'cream', -0.025, acc);
    hem(f, B[1], LEN, FL);
    const h = (P.hipY + 0.02) * LEN;
    // Tartan: two bold crimson bands round, two upright pleat lines.
    for (const [k, c, t] of [[0.32, acc, 0.022], [0.66, acc, 0.03]] as const) {
      const y = 0.035 - h * k;
      const s = 1 + (FL - 1) * k;
      f.span('skirt', (P.torsoW - 0.012) * s + 0.008, y - t, y + t, (P.torsoD - 0.006) * s + 0.008, c, 0, 0, { r: 0.1, top: 0.008, bot: 0.008, s: 1 });
    }
    for (const x of [-0.12, 0.12]) f.box('skirt', 0.024, h * 0.92, 0.012, B[3], x * (1 + (FL - 1) * 0.55), 0.035 - h * 0.52, hemZ(f, LEN, FL, 0.035 - h * 0.52) + 0.009, { s: 0, rx: -0.2, rz: -x * 0.6 });
    // The plaid's loose end: a long crimson tartan panel off the right hip (the side the play view sees), past the hem.
    const sx = 1;
    const px = sx * ((P.torsoW * 1.3) / 2);
    const ph = h + 0.1;
    f.box('skirt', 0.17, ph, 0.032, acc, px + sx * 0.05, 0.05 - ph / 2, 0.06, { r: 0.02, flat: true, rz: sx * 0.34, ry: sx * 0.55 });
    f.box('skirt', 0.174, 0.04, 0.036, B[1], px + sx * 0.05 + sx * Math.sin(0.34) * ph * 0.32, 0.05 - ph * 0.8, 0.06, { s: 0, rz: sx * 0.34, ry: sx * 0.55 });
    f.ball('skirt', 0.055, 'silver', px, 0.02, P.torsoD / 2 + 0.01, 1, 1, 0.5, 1, { kind: 'sheen' });
    // Belt with a brass buckle and a sporran on a chain.
    belt(f, 'walnut', 'gold', 'sheen');
    f.box('skirt', 0.13, 0.13, 0.055, 'walnut', 0, 0.035 - h * 0.36, hemZ(f, LEN, FL, 0.035 - h * 0.36) + 0.026, { r: 0.03, flat: true, rx: -0.2 });
    f.box('skirt', 0.13, 0.035, 0.06, 'gold', 0, 0.035 - h * 0.26, hemZ(f, LEN, FL, 0.035 - h * 0.26) + 0.03, { s: 0, rx: -0.2, kind: 'sheen' });
  },
  // EI-A1 (rare, SHEEN): fixed oak riding breeches + tan cuffs. Outline: flared jodhpur THIGHS and TALL BOOTS whose wide folded
  // cuffs splay out under the knee. Sheen: the boot straps and buckles.
  breeches: (f) => {
    // Design colour OAK buckskin, not the icon's cream: cream breeches read as bare skin on the doll (sheet r1). Cuffs = icon tan.
    const [, acc] = fixedRamp('breeches', 'cream');
    const B = ramp4('oak');
    const P = f.P;
    pelvis(f, B[1]);
    const w = P.legW;
    for (const s of SIDES) {
      const sx = s === 'L' ? -1 : 1;
      f.span(`thigh${s}`, w + 0.07, -thighLen(f) * 0.6, 0.035, w + 0.07, B[1], 0, 0, { r: 0.07, s: 1 });
      f.ball(`thigh${s}`, 0.1, B[1], sx * 0.06, -thighLen(f) * 0.6, 0, 1.7, 1.15, 1.1, 2);
      f.span(`thigh${s}`, w + 0.01, -thighLen(f) - 0.02, -thighLen(f) * 0.5, w + 0.012, B[2], 0, 0, { r: 0.05, flat: true });
      // A bold crimson cavalry stripe down the outer side of the puff.
      f.box(`thigh${s}`, 0.045, thighLen(f) * 0.9, 0.11, 'crimson', sx * (0.06 + 0.17 - 0.012), -thighLen(f) * 0.58, 0, { s: 0, rz: -sx * 0.1 });
      // Tall boots: a walnut shaft from the shoe to the knee and a wide splayed tan cuff folded over its top (below the hands).
      f.span(`shin${s}`, w + 0.05, -shinLen(f) + 0.06, -0.01, w + 0.06, 'walnut', 0, 0, { r: 0.05, flat: true });
      f.span(`shin${s}`, w + 0.22, -0.08, 0.035, w + 0.15, acc, sx * 0.05, 0, { r: 0.05, flat: true, taperBot: 0.55, rz: -sx * 0.28 });
      f.span(`shin${s}`, w + 0.045, -shinLen(f) * 0.62, -shinLen(f) * 0.62 + 0.035, w + 0.055, 'gold', 0, 0, { r: 0.03, flat: true, kind: 'sheen' });
      f.box(`shin${s}`, 0.045, 0.05, 0.02, 'gold', sx * ((w + 0.045) / 2), -shinLen(f) * 0.62 + 0.017, 0.02, { s: 0, kind: 'sheen' });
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
  // EI-A1 (ultra rare, TWINKLE): fixed silver + sky. Outline: a BELL to the floor (far wider than the legs, 0.2 out at the
  // floor). Motion: the bell sways (skirt bone). Glints: two on the bell and two loose ones floating beside it.
  moonweave: (f, L) => {
    const [B, acc] = fixedRamp('moonweave', 'silver');
    const P = f.P;
    const LEN = 0.97;
    const FL = 1.8;
    legs(f, L.skin[1], L.skin[1], -0.035);
    f.span('skirt', P.torsoW - 0.02, -0.03, 0.05, P.torsoD - 0.01, acc, 0, 0, { r: 0.08, top: 0.016, bot: 0.016, s: 1 });
    hem(f, B[1], LEN, FL, 'cyan', 'glow');
    // A second, deeper band of sky above the glowing hem (night sky).
    const H = (P.hipY + 0.02) * LEN;
    const yb = 0.035 - H * 0.72;
    const sb = 1 + (FL - 1) * 0.72;
    f.span('skirt', (P.torsoW - 0.012) * sb + 0.01, yb - 0.04, yb + 0.03, (P.torsoD - 0.006) * sb + 0.01, acc, 0, 0, { r: 0.1, top: 0.012, bot: 0.012, s: 1 });
    const star = star4(0.05);
    for (const [x, k] of [[-0.18, 0.5], [0.04, 0.3], [0.2, 0.55], [-0.04, 0.85]] as const) {
      const y = 0.035 - H * k;
      const sk = 1 + (FL - 1) * k;
      for (const dir of [1, -1]) f.add('skirt', star, 'white', x * sk, y, dir * (hemZ(f, LEN, FL, y) + 0.01), { kind: 'glow', ry: dir > 0 ? 0 : Math.PI, rx: -0.35 });
    }
    glint(f, 'skirt', 'cyan', 0.07, 0.21, -0.18 * 1.36, 0.035 - H * 0.5, hemZ(f, LEN, FL, 0.035 - H * 0.5) + 0.03);
    glint(f, 'skirt', 'cyan', 0.06, 0.64, 0.2 * 1.4, 0.035 - H * 0.55, -hemZ(f, LEN, FL, 0.035 - H * 0.55) - 0.03);
    // Loose stars floating beside the bell (they sway with it).
    glint(f, 'skirt', 'white', 0.08, 0.38, -((P.torsoW * FL) / 2 + 0.12), 0.035 - H * 0.42, 0.04);
    glint(f, 'skirt', 'cyan', 0.065, 0.9, (P.torsoW * FL) / 2 + 0.14, 0.035 - H * 0.2, -0.05);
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

// ---------- EI-R2 new pieces, EI-A2 redo (artist 9 Dec) ----------
// Every piece leaves the plain doll outline somewhere (plan 5.2 outline rule) and reads at phone size: the poncho's wide cone
// over the arms with a V point and a fringe, the bell skirt's flare with pleats and a light hem, the scarf's fat roll and a tail
// flung back past the arm, the ruff's pleated ring wider than the head. Commons take the player's colour; the rare ruff has fixed
// colours + a SHEEN ribbon and pendant.
const fringe = (f: F, c: PaletteName, xs: readonly number[], y: number, z: number, dir: 1 | -1, rx = 0): void => {
  const tri: [number, number][] = [[-0.024 * dir, 0], [0, -0.06], [0.024 * dir, 0]];
  for (const x of xs) f.add('chest', flatPoly(tri), c, x, y, z, { ry: dir > 0 ? 0 : Math.PI, rx: dir * rx });
};
Object.assign(TOPS, {
  poncho: (f: F, L: Look) => {
    const T = L.topColor;
    const P = f.P;
    const h = P.torsoH;
    torso(f, T[1]);
    sleeves(f, T[2], T[1]);
    // EI-A2 r4 (two flat diamond boards read as hard plates): ONE square blanket worn cornerwise, as real cloth (drape.ts). It
    // falls from under the head as a soft tent: corners low at the front and back and out over the arms, edges sagging between
    // them, woven stripes following the hem (a light band and a deep border): a V of stripes from the front, the back and the side.
    const side = Math.sin;
    addDrapeBands(
      f,
      'chest',
      {
        a0: -Math.PI,
        a1: Math.PI,
        ths: Array.from({ length: 17 }, (_, i) => -Math.PI + (i * Math.PI) / 8),
        top: { rx: 0.25, rz: 0.17, y: h + 0.02 },
        hem: { rx: P.torsoW / 2 + 0.22, rz: P.torsoD / 2 + 0.2, y: -0.15 },
        // a diamond in plan (corners front, back and over the arms) whose edges sag in; the arm corners hang less low
        hemAt: (th) => ({ k: (1 - 0.1 * side(2 * th) ** 2) / (Math.abs(Math.sin(th)) + Math.abs(Math.cos(th))) ** 0.8, dy: 0.3 * side(th) ** 2 + 0.07 * side(2 * th) ** 2 }),
        folds: 0,
        depth: 0,
        rows: [0, 0.3, 0.56, 0.72, 0.88, 1],
        billow: 0.07,
      },
      [T[1], T[1], T[0], T[1], T[3]],
      T[2],
    );
  },
} satisfies Record<string, Part>);

Object.assign(BOTTOMS, {
  bell_skirt: (f: F, L: Look) => {
    const B = L.legsColor;
    const P = f.P;
    legs(f, L.skin[1], L.skin[1], -0.035);
    // A deep waistband, a wide bell to just above the shoes with a light hem, and soft pleats running down it (shade colour).
    const LEN = 0.9;
    const FL = 1.62;
    f.span('hips', P.torsoW + 0.024, -0.03, 0.05, P.torsoD + 0.024, B[3], 0, 0, { r: 0.08, top: 0.012, bot: 0.012, s: 1 });
    hem(f, B[1], LEN, FL, B[0]);
    const hh = (P.hipY + 0.02) * LEN;
    const yMid = 0.035 - hh * 0.55;
    const W = (P.torsoW - 0.012) * FL;
    const halfW = (W / 2) * (1 / FL + (1 - 1 / FL) * 0.55);
    const zMid = hemZ(f, LEN, FL, yMid);
    const slope = Math.atan2((W / 2) * (1 - 1 / FL), hh);
    for (const t of [-1.0, -0.5, 0, 0.5, 1.0, Math.PI - 0.55, Math.PI + 0.55]) {
      const x = Math.sin(t) * (halfW + 0.008);
      const z = Math.cos(t) * (zMid + 0.008);
      f.box('skirt', 0.036, hh * 0.72, 0.03, B[2], x, yMid - 0.01, z, { s: 0, rz: Math.sin(t) * slope, rx: -Math.cos(t) * slope });
    }
  },
} satisfies Record<string, Part>);

Object.assign(OUTER, {
  long_scarf: (f: F, a: PaletteName, b: PaletteName) => {
    const P = f.P;
    const h = P.torsoH;
    // A fat knitted roll round the neck (wider than the shoulders' top) with a knot at the throat.
    f.span('chest', P.torsoW * P.taper + 0.13, h - 0.1, h + 0.035, P.torsoD * P.taper + 0.13, a, 0, 0, { r: 0.065, s: 1 });
    f.ball('chest', 0.06, a, 0.07, h - 0.09, frontZ(f, h) + 0.06, 1.2, 1, 0.8, 1);
    // The front tail hanging past the belt: two cream stripes and a cream fringe.
    const tl = h + 0.08;
    const ty = h - 0.1 - tl / 2;
    const tz = frontZ(f, h * 0.4) + 0.04;
    f.box('chest', 0.12, tl, 0.035, a, 0.1, ty, tz, { s: 0, rz: 0.05, rx: lean(f) });
    for (const dy of [0.03, 0.1]) f.box('chest', 0.124, 0.03, 0.04, b, 0.1, ty - tl / 2 + dy, tz, { s: 0, rz: 0.05, rx: lean(f) });
    fringe(f, b, [0.065, 0.1, 0.135], ty - tl / 2 + 0.005, tz + 0.02, 1);
    // The back tail flung over the left shoulder on the cape bone (it lifts with the walk), angling out past the arm.
    f.box('cape', 0.12, 0.44, 0.035, a, -0.25, -0.16, -0.02, { s: 0, rz: -0.8 });
    for (const t of [-0.08, 0.0]) f.box('cape', 0.124, 0.03, 0.04, b, -0.25 - Math.sin(0.8) * (t - 0.1), -0.16 + Math.cos(0.8) * (t - 0.1), -0.02, { s: 0, rz: -0.8 });
  },
  ruff: (f: F, a: PaletteName, b: PaletteName) => {
    const P = f.P;
    const y = P.torsoH - 0.03;
    // A plum ribbon band with a SHEEN under a ring of 12 white pleat lobes that stands out past the head (rare: the outline
    // rule) and a plum pendant with a sheen under the chin.
    // A thick white millstone disc wider than the head, its top fluted by 12 pale silver pleat lines (one flat strip each), on a
    // plum ribbon rim as wide as the disc (its dark underside: the ruff stands off a cream card or a pale shirt).
    const rx = P.headW / 2 + 0.12;
    const rz = P.headD / 2 + 0.1;
    f.span('chest', rx * 2 + 0.01, y - 0.085, y - 0.035, rz * 2 + 0.01, b, 0, 0, { r: 0.24, top: 0.012, bot: 0.012, s: 1, kind: 'sheen' });
    f.span('chest', rx * 2, y - 0.05, y + 0.05, rz * 2, a, 0, 0, { r: 0.24, top: 0.045, bot: 0.045, s: 1 });
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * Math.PI * 2 + Math.PI / 12;
      // in the flat plane (rx -90 degrees): plane (x, y) = world (x, -z); radial = (sin t, -cos t), across = (cos t, sin t)
      const [ux, uy, vx, vy] = [Math.sin(t), -Math.cos(t), Math.cos(t), Math.sin(t)];
      const r0 = P.headW / 2 - 0.08;
      const r1 = Math.hypot(rx * Math.sin(t), rz * Math.cos(t)) - 0.01;
      const pt = (r: number, w: number): [number, number] => [ux * r + vx * w, uy * r + vy * w];
      f.add('chest', flatPoly([pt(r0, -0.012), pt(r0, 0.012), pt(r1, 0.02), pt(r1, -0.02)]), 'silver', 0, y + 0.052, 0, { rx: -Math.PI / 2 });
    }
    f.ball('chest', 0.05, b, 0, y - 0.1, rz - 0.04, 1, 1.3, 0.8, 1, { kind: 'sheen' });
  },
} satisfies Record<string, (f: F, a: PaletteName, b: PaletteName) => void>);

// ---------- MI-10 FOUR OUTFITS (docs/PLAN-MORE-ITEMS-10DEC.md; sets in shared/data/clothingSets.json) ----------
// Woodsman, Wandering Bard, Market Peddler, Greenfinger. Commons (check overshirt, patch coat, rope sash, coin purse) take the
// player's colour (outers their icon colours) and carry no effect; the rares (motley doublet, leaf jerkin, vine wrap) have fixed
// design colours and ONE sheen accent, and leave the plain doll outline by at least OUTLINE_RULE.rare (rarityFx.test.ts).
const PI = Math.PI;
/** A leaf: a flat pointed blade (a four-sided spike squashed thin), tip along +y before the turn. */
const leaf = (f: F, bone: Parameters<F['add']>[0], c: PaletteName, w: number, h: number, x: number, y: number, z: number, o: { rx?: number; ry?: number; rz?: number } = {}): void =>
  f.spike(bone, w, h, 0.02, c, x, y, z, o);
Object.assign(TOPS, {
  // common (Woodsman): a lumber-camp overshirt in the player's colour, a dark CHECK (two bands round, two upright lines), worn
  // OPEN over a cream undershirt, sleeves rolled to the elbow with a dark cuff, the tails hanging loose over the hips.
  check_overshirt: (f: F, L: Look) => {
    const T = L.topColor;
    const P = f.P;
    const h = P.torsoH;
    torso(f, T[1], 0.016);
    bareArms(f, T[1], L.skin[1], 0.9, T[3]);
    for (const k of [0.3, 0.66]) {
      const y = h * k;
      const s = taperAt(f, y);
      f.span('chest', P.torsoW * s + 0.03, y - 0.022, y + 0.022, P.torsoD * s + 0.03, T[3], 0, 0, { r: 0.1, top: 0.008, bot: 0.008, s: 1 });
    }
    for (const sx of [-1, 1]) plate(f, T[3], 0.032, 0.0, h - 0.04, sx * 0.13, 0.02);
    panel(f, 'cream', [[-0.03, 0.03], [0.03, 0.03], [0.085, h - 0.02], [-0.085, h - 0.02]], h * 0.5, 0.03);
    hem(f, T[1], 0.24, 1.18, T[3]);
  },
  // common (Market Peddler): a long coat to the knee in the player's colour, sewn from odd PATCHES (tan, sky, rust squares with a
  // dark stitch), turned-back cuffs and two big pockets; the skirt flares a little past the hips.
  patch_coat: (f: F, L: Look) => {
    const T = L.topColor;
    const P = f.P;
    const h = P.torsoH;
    const LEN = 0.55;
    const FL = 1.3;
    torso(f, T[1], 0.024);
    sleeves(f, T[1], T[1], T[2], 0.02);
    hem(f, T[1], LEN, FL, T[2]);
    plate(f, T[3], 0.04, 0.0, h - 0.03, 0, 0.022);
    const patches: [PaletteName, number, number, number][] = [['tan', -0.1, h * 0.62, 0.25], ['sky', 0.11, h * 0.3, -0.2]];
    for (const [c, x, y, rz] of patches) {
      f.box('chest', 0.1, 0.1, 0.016, c, x, y, frontZ(f, y) + 0.026, { s: 0, rz, rx: lean(f) });
      f.box('chest', 0.07, 0.012, 0.01, 'walnut', x, y, frontZ(f, y) + 0.036, { s: 0, rz: rz + 0.7, rx: lean(f) });
    }
    const hh = (P.hipY + 0.02) * LEN;
    for (const [c, x, k] of [['rust', -0.12, 0.45], [T[2], 0.13, 0.5]] as const) {
      const y = 0.035 - hh * k;
      f.box('skirt', 0.12, 0.11, 0.018, c, x, y, hemZ(f, LEN, FL, y) + 0.01, { s: 0, rx: -0.25 });
    }
    f.box('skirt', 0.11, 0.1, 0.016, 'sand', -0.1, 0.035 - hh * 0.5, -hemZ(f, LEN, FL, 0.035 - hh * 0.5) - 0.01, { s: 0, rx: 0.25 });
  },
  // rare (Wandering Bard, SHEEN): fixed crimson + navy MOTLEY: the left half navy, the right half crimson, sleeves crossed the other
  // way. Outline: big two-tone PUFFED shoulders and a DAGGED hem (pointed tabs flaring past the hips). Sheen: the gold shoulder
  // rims and the buttons.
  motley_doublet: (f: F) => {
    const [T, acc] = fixedRamp('motley_doublet', 'crimson');
    const A = ramp4(acc);
    const P = f.P;
    const h = P.torsoH;
    torso(f, T[1], 0.012);
    for (const dir of [1, -1]) plate(f, A[1], P.torsoW * 0.5 - 0.01, -0.02, h - 0.01, -0.105, 0.0, dir);
    for (const s of SIDES) {
      const sx = s === 'L' ? -1 : 1;
      const c = sx < 0 ? T[1] : A[1];
      f.span(`arm${s}`, P.armW + 0.012, -P.upper - 0.025, 0.055, P.armW + 0.022, c, 0, 0, { r: 0.058, s: 1 });
      f.span(`fore${s}`, P.armW, -P.fore + 0.005, 0.025, P.armW + 0.008, c, 0, 0, { r: 0.036, flat: true });
      f.ball(`arm${s}`, 0.125, sx < 0 ? A[1] : T[1], sx * 0.05, -0.005, 0, 1.5, 0.8, 1.25, 2);
      f.span(`arm${s}`, P.armW + 0.2, -0.065, -0.04, P.armW + 0.14, 'gold', sx * 0.05, 0, { r: 0.05, flat: true, kind: 'sheen' });
    }
    for (const k of [0.3, 0.55, 0.8]) dot(f, 'gold', 0.038, 0, h * k, 0.016, 'sheen');
    // The dagged hem: six pointed tabs round the hips, alternating halves, flaring out.
    const r = P.torsoW / 2 + 0.02;
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * PI * 2 + PI / 6;
      const x = Math.sin(t) * r;
      const z = Math.cos(t) * (P.torsoD / 2 + 0.02);
      f.spike('hips', 0.16, 0.2, 0.03, i % 2 ? T[1] : A[1], x, 0.0, z, { ry: t, rx: PI - 0.5 });
    }
    f.belted = true;
    f.span('hips', P.torsoW + 0.03, -0.015, 0.06, P.torsoD + 0.03, 'walnut', 0, 0, { r: 0.08, top: 0.016, bot: 0.016, s: 1 });
  },
  // rare (Greenfinger, SHEEN): fixed green + forest. A jerkin of overlapping LEAVES: rows of forest leaf scales on the chest, big
  // leaf EPAULETTES fanning out over the shoulders (the outline) and leaf tabs over the hips. Sheen: a gold acorn clasp.
  leaf_jerkin: (f: F) => {
    const [T, acc] = fixedRamp('leaf_jerkin', 'green');
    const P = f.P;
    const h = P.torsoH;
    torso(f, T[1], 0.012);
    sleeves(f, T[1], T[1], acc);
    for (const [k, xs] of [[0.28, [-0.12, 0, 0.12]], [0.58, [-0.06, 0.06]]] as const) {
      const y = h * k;
      for (const x of xs) leaf(f, 'chest', acc, 0.1, 0.15, x, y, frontZ(f, y) + 0.016, { rx: lean(f) + PI, rz: 0 });
    }
    for (const s of SIDES) {
      const sx = s === 'L' ? -1 : 1;
      for (const [rz, len] of [[-sx * 1.25, 0.26], [-sx * 1.75, 0.22], [-sx * 0.8, 0.2]] as const) leaf(f, `arm${s}`, rz === -sx * 1.25 ? T[2] : T[1], 0.13, len, sx * 0.04, 0.02, 0, { rz });
    }
    for (const [x, rz] of [[-0.15, 0.3], [-0.05, 0.08], [0.05, -0.08], [0.15, -0.3]] as const) leaf(f, 'hips', T[2], 0.12, 0.2, x, 0.01, P.torsoD / 2 + 0.02, { rz: PI + rz });
    f.belted = true;
    f.span('hips', P.torsoW + 0.02, -0.01, 0.06, P.torsoD + 0.02, 'walnut', 0, 0, { r: 0.08, top: 0.016, bot: 0.016, s: 1 });
    f.ball('chest', 0.045, 'gold', 0, h - 0.1, frontZ(f, h - 0.1) + 0.04, 1, 1.2, 0.8, 1, { kind: 'sheen' });
    f.ball('chest', 0.04, 'walnut', 0, h - 0.06, frontZ(f, h - 0.06) + 0.035, 1.1, 0.6, 0.9, 1);
  },
} satisfies Record<string, Part>);

Object.assign(BOTTOMS, {
  // rare (Greenfinger, SHEEN): fixed forest + lime. Forest leggings bound by lime VINE bands winding up both legs, a short skirt
  // of big leaves flaring out round the hips (the outline). Sheen: a gold seed-pod buckle.
  vine_wrap: (f: F) => {
    const [B, acc] = fixedRamp('vine_wrap', 'forest');
    const P = f.P;
    pelvis(f, B[1]);
    legs(f, B[1], B[1], 0.004);
    const w = P.legW;
    for (const s of SIDES) {
      for (const [bone, y, rz] of [[`thigh${s}`, -thighLen(f) * 0.35, 0.35], [`thigh${s}`, -thighLen(f) * 0.8, -0.35], [`shin${s}`, -shinLen(f) * 0.3, 0.35], [`shin${s}`, -shinLen(f) * 0.65, -0.35]] as const) {
        f.box(bone, w + 0.03, 0.03, w + 0.04, acc, 0, y, 0, { s: 0, rz });
      }
      leaf(f, `shin${s}`, acc, 0.07, 0.11, 0, -shinLen(f) * 0.48, (w + 0.02) / 2 + 0.01, { rx: 0.2, rz: 0.6 });
    }
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * PI * 2 + PI / 8;
      const x = Math.sin(t) * (P.torsoW / 2 + 0.01);
      const z = Math.cos(t) * (P.torsoD / 2 + 0.01);
      leaf(f, 'hips', i % 2 ? B[2] : acc, 0.17, 0.3, x, -0.02, z, { ry: t, rx: PI - 0.8 });
    }
    f.span('hips', P.torsoW + 0.02, -0.03, 0.04, P.torsoD + 0.02, B[3], 0, 0, { r: 0.08, top: 0.014, bot: 0.014, s: 1 });
    f.ball('hips', 0.045, 'gold', 0, 0.005, P.torsoD / 2 + 0.03, 1.2, 0.9, 0.8, 1, { kind: 'sheen' });
  },
} satisfies Record<string, Part>);

Object.assign(OUTER, {
  // common (Woodsman, sand + oak): a thick ROPE tied round the waist with a knot in front, two frayed ends hanging, and a COIL of
  // spare rope hung on the right hip below the hand (it leaves the leg outline).
  rope_sash: (f: F, a: PaletteName, b: PaletteName) => {
    const P = f.P;
    f.belted = true;
    f.span('hips', P.torsoW + 0.03, -0.005, 0.05, P.torsoD + 0.03, a, 0, 0, { r: 0.08, top: 0.024, bot: 0.024, s: 1 });
    const z = P.torsoD / 2 + 0.03;
    f.ball('hips', 0.05, a, -0.06, 0.02, z, 1.2, 1, 0.9, 1);
    for (const [x, rz, len] of [[-0.075, 0.2, 0.2], [-0.04, -0.1, 0.16]] as const) {
      f.box('hips', 0.035, len, 0.035, a, x, 0.0 - len / 2, z, { s: 0, rz });
      f.box('hips', 0.045, 0.035, 0.045, b, x + Math.sin(rz) * len * 0.5, -len + 0.005, z, { s: 0, rz });
    }
    const cx = P.torsoW / 2 + 0.03;
    f.add('hips', ring(0.1, 0.065, 10), a, cx, -0.17, 0.02, { ry: PI / 2 - 0.4 });
    f.box('hips', 0.04, 0.09, 0.04, b, cx, -0.06, 0.02, { s: 0 });
  },
  // common (Market Peddler, tan + gold): a belt with a FAT drawstring purse hanging on the left hip below the hand (the outline),
  // gold coins peeking from its mouth and one more on a cord.
  coin_purse: (f: F, a: PaletteName, b: PaletteName) => {
    const P = f.P;
    if (!f.belted) belt(f, 'walnut', b);
    const x = -(P.torsoW / 2 + 0.03);
    const y = -0.17;
    f.box('hips', 0.03, 0.12, 0.03, 'walnut', x + 0.02, -0.05, 0.04, { s: 0, rz: -0.15 });
    f.ball('hips', 0.1, a, x, y, 0.04, 1, 1.05, 0.85, 2);
    f.span('hips', 0.11, y + 0.08, y + 0.13, 0.09, a, x, 0.04, { r: 0.03, taperBot: 0.6 });
    f.box('hips', 0.12, 0.022, 0.1, 'walnut', x, y + 0.085, 0.04, { s: 0 });
    for (const [dx, dz] of [[-0.02, 0.0], [0.025, 0.02]] as const) f.add('hips', oval(0.055, 0.055, 6), b, x + dx, y + 0.14, 0.04 + dz, { rx: -0.4, kind: 'metal' });
  },
} satisfies Record<string, (f: F, a: PaletteName, b: PaletteName) => void>);

// ---------- EI-A3 pieces 20 and 22 (docs/PLAN-EVERYTHING-ITEM.md 5.6; artist 18 Dec) ----------
// ultra rare (Crypt Knight, silver + crimson, TWINKLE; earned: the Bone King twice). KNIGHT PAULDRONS over a quilted crimson
// gambeson: huge silver shoulder plates of three stacked lames each, standing out past the arms (the outline), a round gorget at the
// neck, a silver plackart on the belly; rivets in gold; star glints wink on both pauldrons and the gorget. Metal, no sheen.
Object.assign(TOPS, {
  pauldrons: (f: F) => {
    const [T, acc] = fixedRamp('pauldrons', 'silver');
    const C = ramp4(acc);
    const P = f.P;
    const h = P.torsoH;
    torso(f, C[1], 0.014);
    sleeves(f, C[1], C[2], T[2], 0.012);
    // quilting: two dark lines across the gambeson
    for (const k of [0.56]) {
      const y = h * k;
      const s = taperAt(f, y);
      f.span('chest', P.torsoW * s + 0.02, y - 0.012, y + 0.012, P.torsoD * s + 0.02, C[3], 0, 0, { r: 0.1, top: 0.006, bot: 0.006, s: 0 });
    }
    // the plackart: a steel plate on the belly with a gold rivet each side
    plate(f, T[1], P.torsoW * 0.56, -0.02, h * 0.42, 0, 0.022, 1, 'metal');
    for (const sx of [-1, 1]) dot(f, 'gold', 0.035, sx * 0.11, h * 0.3, 0.03, 'metal');
    // the gorget: a short silver collar ring under the chin
    f.span('chest', P.torsoW * P.taper + 0.05, h - 0.07, h + 0.03, P.torsoD * P.taper + 0.05, T[1], 0, 0, { r: 0.1, top: 0.03, bot: 0.02, s: 0, kind: 'metal' });
    for (const s of SIDES) {
      const sx = s === 'L' ? -1 : 1;
      // three lames, the top one biggest, each a flattened dome stepping down the arm and out
      const lames: [number, number, number, PaletteName][] = [[0.19, 0.07, 0.05, T[0]], [0.17, -0.02, 0.1, T[1]], [0.15, -0.1, 0.14, T[2]]];
      for (const [rad, dy, dx, c] of lames) f.ball(`arm${s}`, rad, c, sx * dx, dy, 0, 1.15, 0.75, 1.1, 1, { kind: 'metal', rz: -sx * 0.45 });
      // a gold rivet on the top lame
      f.ball(`arm${s}`, 0.03, 'gold', sx * 0.05, 0.16, 0.13, 1, 1, 0.6, 1, { kind: 'metal' });
      f.add(`arm${s}`, glintGeo(0.05, s === 'L' ? 41 : 42), 'white', sx * 0.2, 0.17, 0.08, { kind: 'spark' });
    }
    glint(f, 'chest', 'white', 0.045, 43, 0.12, h + 0.02, frontZ(f, h) + 0.06);
    belt(f, 'walnut', 'gold');
  },
} satisfies Record<string, Part>);

// ultra rare (Midwinter Lights, white + crimson, TWINKLE; limited: the Midwinter stall). A FUR MANTLE: a fat, bumpy ring of white fur
// round the shoulders, wider than the head (the outline), over a short crimson cape behind, two gold rosettes clasping it in
// front; snowflake glints sit in the fur.
Object.assign(OUTER, {
  fur_mantle: (f: F, a: PaletteName, b: PaletteName) => {
    const P = f.P;
    const h = P.torsoH;
    f.box('cape', P.torsoW * 0.95, h * 0.95, 0.04, b, 0, -h * 0.45, -capeCz(f) + 0.01, { r: 0.02, s: 0, taperTop: 0.8 });
    const y = h - 0.04;
    const rx = P.headW / 2 + 0.17;
    const rz = P.headD / 2 + 0.12;
    f.span('chest', rx * 2 - 0.08, y - 0.08, y + 0.05, rz * 2 - 0.08, a, 0, 0, { r: 0.22, top: 0.06, bot: 0.04, s: 1 });
    // the bumps: 6 fur tufts round the ring, alternating a touch of cream so the fur reads
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * Math.PI * 2;
      f.ball('chest', 0.095, i % 2 === 1 ? 'cream' : a, Math.sin(t) * (rx - 0.06), y - 0.005 + (i % 2) * 0.02, Math.cos(t) * (rz - 0.06), 1.15, 0.8, 1.15, 1);
    }
    // the clasp: two gold rosettes and a chain between them
    const cz = rz - 0.02;
    for (const sx of [-1, 1]) f.add('chest', oval(0.07, 0.07, 6), 'gold', sx * 0.08, y - 0.07, cz + 0.02, { kind: 'metal' });
    for (const [x, z, seed] of [[-rx + 0.06, 0.04, 51], [rx - 0.1, 0.06, 52]] as const) glint(f, 'chest', 'white', 0.045, seed, x, y + 0.09, z);
  },
} satisfies Record<string, (f: F, a: PaletteName, b: PaletteName) => void>);

// MI-15 HEARTH HOST (ultra rare, crimson + orange, TWINKLE + GLOW; the Rare Clothes Pack). An EMBER SHAWL: a thick crimson knitted
// shawl over the shoulders, wider than them (the outline), its point hanging down the back; the front edges end in a fringe of
// GLOWING ember-orange knots, a gold pin closes it at the chest and three glints wink in the wool like sparks off a fire.
Object.assign(OUTER, {
  ember_shawl: (f: F, a: PaletteName, b: PaletteName) => {
    const P = f.P;
    const h = P.torsoH;
    // the point down the back (on the cape bone, tapering to a tip)
    f.box('cape', P.torsoW * 1.0, h * 0.7, 0.045, a, 0, -h * 0.3, -capeCz(f) + 0.01, { r: 0.02, s: 0, taperTop: 0.05 });
    const y = h - 0.06;
    const rx = P.torsoW / 2 + 0.09;
    const rz = (P.torsoD * P.taper) / 2 + 0.06;
    // the thick roll over the shoulders
    f.span('chest', rx * 2, y - 0.07, y + 0.04, rz * 2, a, 0, 0, { r: 0.12, top: 0.05, bot: 0.03, s: 0 });
    // two front tails crossing at the chest
    for (const sx of [-1, 1]) {
      f.box('chest', 0.11, h * 0.38, 0.05, a, sx * 0.09, y - h * 0.24, rz - 0.01, { r: 0.02, s: 0, rz: sx * 0.22 });
      // the glowing fringe at the end of each tail
      f.box('chest', 0.12, 0.045, 0.03, b, sx * 0.11, y - h * 0.44, rz + 0.01, { s: 0, rz: sx * 0.22, kind: 'glow' });
    }
    // a glowing ember band along the roll's front edge
    f.box('chest', rx * 1.6, 0.025, 0.02, b, 0, y - 0.065, rz + 0.005, { s: 0, kind: 'glow' });
    f.add('chest', oval(0.055, 0.055, 6), 'gold', 0, y - h * 0.16, rz + 0.03, { kind: 'metal' });
    for (const [x, yy, z, seed] of [[-rx + 0.04, y + 0.06, 0.03, 61], [rx - 0.05, y + 0.04, 0.05, 62], [0.06, y - h * 0.3, rz + 0.04, 63]] as const) glint(f, 'chest', 'white', 0.045, seed, x, yy, z);
  },
} satisfies Record<string, (f: F, a: PaletteName, b: PaletteName) => void>);

// ---------- MI-16 FACES AND FOOTWEAR (19 Dec): two outer pieces ----------
Object.assign(OUTER, {
  // common (Master Builder, tan + steel): a thick leather MASON'S APRON: a bib on the chest on a walnut neck strap, the skirt to the knee
  // with a walnut pocket band, a steel chisel standing up out of the pocket, and a small steel hammer hung
  // on the right hip outside the leg (the outline).
  mason_apron: (f: F, a: PaletteName, b: PaletteName) => {
    const P = f.P;
    const h = P.torsoH;
    plate(f, a, P.torsoW * 0.6, h * 0.12, h * 0.86, 0, 0.03, 1);
    for (const sx of [-1, 1]) f.box('chest', 0.035, h * 0.3, 0.02, 'walnut', sx * P.torsoW * 0.24, h * 0.92, frontZ(f, h * 0.92) + 0.01, { s: 0, rz: -sx * 0.25 });
    if (!f.belted) belt(f, 'walnut', b);
    const z = Math.max(P.torsoD / 2 + 0.03, (f.hemFront ?? 0) + 0.016);
    const rx = f.hemFront ? -0.12 : 0;
    const H = drop(f, 0.62);
    f.box('hips', P.torsoW * 0.8, H, 0.03, a, 0, 0.03 - H / 2, z, { r: 0.014, s: 0, rx });
    const py = 0.03 - H * 0.42;
    f.box('hips', P.torsoW * 0.7, H * 0.26, 0.026, 'walnut', 0, py, z + 0.02, { r: 0.01, s: 0, rx });
    f.box('hips', 0.035, 0.13, 0.03, b, -0.07, py + 0.07, z + 0.01, { s: 0, kind: 'metal' });
    // the hammer on the right hip: an oak haft hanging down, the steel head across it
    const hx = P.torsoW / 2 + 0.06;
    f.box('hips', 0.04, 0.22, 0.04, 'oak', hx, -0.13, 0.02, { s: 0 });
    f.box('hips', 0.15, 0.06, 0.06, b, hx, -0.03, 0.02, { r: 0.012, s: 0, kind: 'metal' });
  },
  // rare (red + gold, SHEEN): a HERALD'S SASH: a broad red band from the right shoulder across the chest to the left hip (front and
  // back), a gold medallion on the chest (the one sheen accent), and a big bow at the left hip whose two loops stand out past the hand
  // (the outline) with two tails hanging below.
  herald_sash: (f: F, a: PaletteName, b: PaletteName) => {
    const P = f.P;
    const h = P.torsoH;
    for (const dir of [1, -1]) f.box('chest', 0.1, h * 1.3, 0.024, a, 0, h * 0.48, dir * (frontZ(f, h * 0.48) + 0.016), { r: 0.012, s: 0, rz: 0.62, rx: dir * lean(f) });
    f.add('chest', oval(0.09, 0.09, 8), b, 0.02, h * 0.56, frontZ(f, h * 0.56) + 0.034, { rx: lean(f), kind: 'sheen' });
    f.add('chest', ring(0.065, 0.045, 8), 'walnut', 0.02, h * 0.56, frontZ(f, h * 0.56) + 0.038, { rx: lean(f) });
    const bx = -(P.torsoW / 2 + 0.05);
    f.ball('hips', 0.05, a, bx, 0.0, 0.06, 1, 1, 0.8, 1);
    for (const [sx, rz] of [[-1, 0.35], [1, -0.35]] as const) f.add('hips', oval(0.22, 0.13, 8), a, bx + sx * 0.12, 0.02, 0.07, { rz });
    for (const [dx, rz] of [[-0.04, 0.25], [0.03, -0.15]] as const) f.box('hips', 0.06, 0.2, 0.02, a, bx + dx, -0.11, 0.07, { s: 0, rz });
    f.box('hips', 0.07, 0.025, 0.025, b, bx - 0.065, -0.21, 0.07, { s: 0, rz: 0.25, kind: 'metal' });
  },
} satisfies Record<string, (f: F, a: PaletteName, b: PaletteName) => void>);

// ---------- M-E MINE GEAR (19 Dec): the padded mine coat (forge-made, shared/src/mineGear.ts) ----------
Object.assign(OUTER, {
  // rare (oak + cream, SHEEN): a PADDED MINE COAT: a thick quilted oak vest over the chest (three cream quilting seams), two fat padded
  // shoulder ROLLS that stand out past the arms (the outline: it takes the knocks of a cave-in), a short skirt to the hip and one copper
  // buckle on the chest strap (the sheen).
  padded_mine_coat: (f: F, a: PaletteName, b: PaletteName) => {
    const P = f.P;
    const h = P.torsoH;
    for (const dir of [1, -1]) plate(f, a, P.torsoW * 0.98, h * 0.08, h * 0.95, 0, 0.026, dir);
    for (const y of [h * 0.3, h * 0.52, h * 0.74]) plate(f, b, P.torsoW * 0.9, y - 0.012, y + 0.012, 0, 0.034);
    f.box('chest', 0.05, h * 0.8, 0.02, 'walnut', 0, h * 0.5, frontZ(f, h * 0.5) + 0.04, { s: 0, rx: lean(f) });
    dot(f, 'orange', 0.075, 0, h * 0.56, 0.05, 'sheen');
    const sy = h - 0.03;
    for (const sx of [-1, 1]) f.ball('chest', 0.1, a, sx * (P.torsoW / 2 + 0.07), sy, 0, 1.5, 0.95, 1.25, 1);
    const H = drop(f, 0.3);
    f.box('hips', P.torsoW + 0.05, H, P.torsoD + 0.05, a, 0, 0.03 - H / 2, 0, { r: 0.03, s: 0 });
  },
} satisfies Record<string, (f: F, a: PaletteName, b: PaletteName) => void>);

// SURPRISE LADDER V6 (setPieces.ts): the oilskin slicker (Old Mooring) and the geode pauldrons (Lodestar).
Object.assign(OUTER, SET_OUTER);
