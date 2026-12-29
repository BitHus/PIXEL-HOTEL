// The SHOES, one builder per id (shared/data/clothing.json; fixed colours a, b = the clothing icon colours). A shoe piece REPLACES the
// plain coloured boots. REMADE 24 DEC: a boot is one round-toed shell with a sole (garments.ts boots) and its own detail.
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder } from './builder.ts';
import { blade, button, feather, patch, raised, sew, shell, type Ring } from './clothKit.ts';
import { boots, shinLen, SIDES, sideOf } from './garments.ts';
import { glintGeo } from './rarityFx.ts';
import { flatPoly } from './shapes.ts';

type F = BlockyBuilder;
type Piece = (f: F, a: PaletteName, b: PaletteName) => void;
const PI = Math.PI;
const each = (f: F, make: (bone: 'shinL' | 'shinR', sx: number, y: number) => void): void => {
  for (const s of SIDES) make(`shin${s}`, sideOf(s), -shinLen(f));
};
const star = (s: number): ReturnType<typeof raised> => raised(Array.from({ length: 10 }, (_, i): [number, number] => {
  const t = (i / 10) * PI * 2 + PI / 2;
  const q = i % 2 ? s * 0.45 : s;
  return [Math.cos(t) * q, Math.sin(t) * q];
}), 0.012, s * 0.2);

/** A toe that runs out to a point and curls up; gives the tip (y, z) for its bell or pompom. */
const curl = (f: F, bone: 'shinL' | 'shinR', c: PaletteName, y: number, z: number, len: number, w: number, kind: 'matte' | 'metal' = 'matte', bend = -1.9, splay = 0, x = 0): [number, number] => {
  // laid forward its own front looks DOWN, so it bends the other way: up
  const lay = PI / 2 + 0.08;
  f.add(bone, feather(len, w, 0.036, bend, [1, 0.95, 0.75, 0.5, 0.25], true), c, x, y + 0.05, z - 0.03, { rx: lay, rz: splay, kind });
  let [ty, tz] = [y + 0.05, z - 0.03];
  for (let i = 1; i <= 4; i++) {
    const a = bend * (i / 4) ** 2 + lay;
    ty += (Math.cos(a) * len) / 4;
    tz += (Math.sin(a) * len) / 4;
  }
  return [ty, tz];
};

/** How far the golden toes turn out. */
const SPLAY = 0.29;
export const SHOES: Record<string, Piece> = {
  // common: carved wooden clogs with a raised round toe, a strap
  clogs: (f, a, b) => {
    const k = f.P.legW / 2;
    boots(f, a, { shaft: 0.1, wide: 0.022, toe: 0.06, sole: 'walnut', soleH: 0.03, high: 0.06 });
    each(f, (bone, _sx, y) => {
      f.ball(bone, 0.075, a, 0, y + 0.068, k + 0.1, 1.15, 0.72, 0.8, 1);
      shell(f, bone, [{ y: y + 0.118, rx: k + 0.022, rz: k + 0.03 }, { y: y + 0.085, rx: k + 0.036, rz: k + 0.046, sh: 0.86 }], b, { cols: 8, turn: 0.5 });
    });
  },
  // common: soft felt shoes with a long point curling up to a pompom, a folded cuff
  pointed_shoes: (f, a, b) => {
    boots(f, a, { shaft: 0.105, sole: 'outline', cuff: b, cuffOut: 0.02, cuffH: 0.03, wide: 0.012 });
    each(f, (bone, sx, y) => {
      const z = f.P.legW / 2 + 0.05;
      const [ty, tz] = curl(f, bone, a, y, z, 0.27, 0.165, 'matte', -2.0, -sx * 0.22);
      f.ball(bone, 0.042, b, sx * 0.04, ty, tz, 1, 1, 1, 1);
    });
  },
  // common: good leather boots with a wide turned-down cuff
  leather_boots: (f, a, b) => {
    const r = boots(f, a, { shaft: 0.175, wide: 0.006, toe: 0.02, cuff: b, cuffOut: 0.034, cuffH: 0.06 });
    each(f, (bone, _sx, y) => sew(f, bone, r.slice(3), patch(0.12, 0.018, 0.01), b, 0, y + 0.092));
  },
  // Sheet 01. Two rope arches and a sling behind the heel, all anchored in the oak footbed.
  rope_sandals: (f, a, b) => {
    const k = f.P.legW / 2;
    const skin = [...f.skin][1];
    f.bootTop = 0.105;
    each(f, (bone, sx, y) => {
      const x = sx * Math.max(0, k + 0.029 - f.P.legX);
      const bed = (h: number, inset: number, sh = 1): Ring => ({
        y: y + h, x, z: 0.069, rx: k + 0.022 - inset, rz: k + 0.096 - inset, sh, e: 0.55,
      });
      shell(f, bone, [
        { ...bed(0.041, 0), rx: 0, rz: 0 }, bed(0.041, 0.009), bed(0.032, 0),
        bed(0.007, 0, 0.8), bed(0, 0.007), { ...bed(0, 0), rx: 0, rz: 0 },
      ], [b, b, 'walnut', 'walnut', 'walnut'], { cols: 10 });
      // The standalone charm has no skin palette. Its straps stay open without the foot.
      if (skin) f.bare(() => f.box(bone, 2 * k - 0.005, 0.062, 2 * k + 0.123, skin, x, y + 0.065, 0.069, { r: 0.029 }));
      const rope = (z: number, rise: number, tilt: number): void => {
        const band = (depth: number, thickness: number, sh: number): Ring => ({
          y: depth, rx: k - 0.008 + thickness, rz: rise + thickness, sh, e: 0.57,
        });
        shell(f, bone, [
          band(0.021, 0, 0.65), band(0.016, 0.019, 1), band(-0.016, 0.019, 1),
          band(-0.021, 0, 0.7), band(0.021, 0, 0.65),
        ], a, {
          at: [x, y + 0.031, z], o: { rx: -PI / 2 + tilt },
          cols: 8, arc: () => [-PI / 2, PI / 2], cell: i => i % 2 ? 0.86 : 1,
        });
      };
      rope(k + 0.094, 0.064, 0);
      rope(k - 0.008, 0.078, 0.32);
      rope(-k + 0.052, 0.088, -0.78);
    });
  },
  // rare, SHEEN: oxblood riding boots to the knee, a flaring cuff, a gold buckled strap, a spur behind
  riding_boots: (f, _a, b) => {
    const k = f.P.legW / 2;
    f.bootTop = 0.17;
    boots(f, 'walnut', { shaft: 0.13, wide: 0.008, toe: 0.02 });
    each(f, (bone, sx, y) => {
      const r: Ring[] = [
        { y: 0.035, rx: k + 0.02, rz: k + 0.02, sh: 0.5 },
        { y: 0.05, rx: k + 0.056, rz: k + 0.046 },
        { y: 0.036, rx: k + 0.058, rz: k + 0.048 },
        { y: -0.055, rx: k + 0.028, rz: k + 0.03, sh: 0.86 },
        { y: y + 0.1, rx: k + 0.012, rz: k + 0.018 },
      ];
      const out = r.map((q) => ({ ...q, x: sx * Math.max(0, q.rx - f.P.legX + 0.006) }));
      shell(f, bone, out, ['outline', [b, 'metal'], 'crimson', 'walnut'], { cols: 10, turn: 0.5 });
      shell(f, bone, [{ y: y + 0.112, rx: k + 0.02, rz: k + 0.028 }, { y: y + 0.084, rx: k + 0.026, rz: k + 0.034, sh: 0.86 }], 'outline', { cols: 8, turn: 0.5 });
      f.add(bone, patch(0.06, 0.05, 0.02), b, 0, y + 0.1, k + 0.03, { kind: 'sheen' });
      if (!f.heelCloth) f.add(bone, blade(0.06, 0.18, 0.022), b, sx * k * 0.75, y + 0.06, -k * 0.75, { rx: -PI / 2 + 0.2, rz: -sx * 0.95, kind: 'metal' });
    });
  },
  // ultra rare, TWINKLE: magenta velvet slippers with a long golden toe that curls up to a bell
  gilded_slippers: (f, a, b) => {
    boots(f, b, { shaft: 0.1, sole: 'gold', soleH: 0.02, rim: 0.008, cuff: a, cuffOut: 0.014, cuffH: 0.024 });
    each(f, (bone, sx, y) => {
      const z = f.P.legW / 2 + 0.045;
      const [ty, tz] = curl(f, bone, a, y, z, 0.57, 0.15, 'metal', -1.5, -sx * SPLAY);
      f.ball(bone, 0.04, 'butter', sx * Math.sin(SPLAY) * (tz - z + 0.03), ty, z - 0.03 + (tz - z + 0.03) * Math.cos(SPLAY), 1, 1, 1, 1, { kind: 'metal' });
      f.add(bone, glintGeo(0.045, 40 + (sx > 0 ? 1 : 0)), 'white', sx * 0.1, y + 0.2, z + 0.3, { kind: 'spark' });
    });
  },
  // common: soft clay felt boots with a fat rolled cream cuff and stitches over the toe
  felt_boots: (f, a, b) => {
    const r = boots(f, a, { shaft: 0.185, wide: 0.014, toe: 0.016, cuff: b, cuffOut: 0.024, cuffH: 0.062, sole: 'walnut' });
    each(f, (bone, _sx, y) => {
      for (const x of [-0.04, 0, 0.04]) sew(f, bone, r.slice(3), patch(0.012, 0.034, 0.008), b, x, y + 0.088);
    });
  },
  // common: walnut work boots, a steel toe cap, a studded sole, laces
  hobnail_boots: (f, a, b) => {
    const k = f.P.legW / 2;
    const r = boots(f, a, { shaft: 0.165, wide: 0.01, toe: 0.045, soleH: 0.034, rim: 0.012 });
    each(f, (bone, sx, y) => {
      f.ball(bone, 0.09, b, 0, y + 0.066, k + 0.055, 1.02, 0.6, 0.72, 1, { kind: 'metal' });
      for (const dz of [-0.05, 0.03, 0.1]) f.add(bone, button(0.015, 0.012, 5), b, sx * (k + 0.034), y + 0.018, dz, { ry: (sx * PI) / 2, kind: 'metal' });
      for (const yy of [0.115, 0.142]) sew(f, bone, r, patch(0.07, 0.014, 0.01), 'tan', 0, y + yy);
    });
  },
  // rare, SHEEN: plate shoes: overlapping lames down the instep to a long pointed toe, a flared ankle plate with a gold rivet
  steel_sabatons: (f, a, b) => {
    const k = f.P.legW / 2;
    boots(f, a, { shaft: 0.15, kind: 'metal', wide: 0.004, cuff: 'silver', cuffOut: 0.026, cuffH: 0.03 });
    each(f, (bone, sx, y) => {
      f.add(bone, feather(0.21, 0.175, 0.045, 0, [1, 0.92, 0.65, 0], true), a, 0, y + 0.046, k + 0.02, { rx: PI / 2, kind: 'metal' });
      for (const [i, dz] of [[0, 0.0], [1, 0.045], [2, 0.09]] as const) shell(f, bone, [{ y: y + 0.112 - i * 0.02, rx: k + 0.006 - i * 0.008, rz: 0.045, z: k + dz - 0.03, e: 0.7 }, { y: y + 0.06 - i * 0.012, rx: k + 0.018 - i * 0.01, rz: 0.075, z: k + dz - 0.01, e: 0.7, sh: 0.8 }], ['silver', 'metal'], { cols: 4, arc: () => [-1.5, 1.5] });
      // a winged plate at the outer ankle
      f.add(bone, blade(0.12, 0.225, 0.03, 1, 0.45), 'silver', sx * (k - 0.005), y + 0.1, -0.01, { rz: -sx * 0.95, ry: sx * 0.3, kind: 'metal' });
      f.add(bone, button(0.03, 0.02, 8), b, 0, y + 0.128, k + 0.034, { kind: 'sheen' });
    });
  },
  // Sheet 19. Night-blue leather, an ivory cuff and two folded fins beside the heel (out, not far back: a seated doll must not poke its neighbour).
  starstep_boots: (f, a) => {
    const k = f.P.legW / 2;
    boots(f, a, { shaft: 0.211, wide: 0.01, toe: 0.042, round: true, high: 0.084, cuff: 'cream', cuffOut: 0.02, cuffH: 0.048, sole: 'dusk', soleH: 0.037 });
    each(f, (bone, sx, y) => {
      const near = k > 0.09 ? 0.94 : 1; // on stouter legs the fins stand out less, so two on a bench keep clear of each other
      const fin = (h: number, out: number, z: number, width: number, sh = 1): Ring => ({
        x: sx * (k + out * near), y: y + h, z, rx: Math.min(width, 0.019), rz: width, e: 1, sh,
      });
      shell(f, bone, [
        ...(k > 0.09 ? [fin(0.24, 0.312, -0.097, 0)] : [fin(0.225, 0.28, -0.14, 0)]), fin(0.179, 0.185, -0.11, 0.064),
        fin(0.144, 0.066, -0.07, 0.082), fin(0.1, 0.025, -0.016, 0.054, 0.78),
        fin(0.061, 0.012, 0.026, 0, 0.65),
      ], a, { cols: 6 });
      shell(f, bone, [
        fin(0.114, 0.225, -0.11, 0), fin(0.118, 0.132, -0.08, 0.075),
        fin(0.082, 0.049, -0.026, 0.071), fin(0.056, 0.02, 0.037, 0, 0.7),
      ], [['sky', 'glow'], 'sky', 'sky'], { cols: 6 });
      f.add(bone, glintGeo(0.034, 74 + (sx > 0 ? 1 : 0)), 'white', sx * (k + 0.2 * near), y + 0.179, -0.11, { kind: 'spark' });
    });
  },
  // rare, SHEEN: tall work boots on a thick dark sole with iron cleats out to the side, a copper buckle
  surefoot_boots: (f, a, b) => {
    const k = f.P.legW / 2;
    boots(f, a, { shaft: 0.2, wide: 0.01, toe: 0.03, sole: b, soleH: 0.042, rim: 0.022, cuff: 'tan', cuffOut: 0.02, cuffH: 0.03 });
    each(f, (bone, sx, y) => {
      for (const dz of [-0.05, 0.04, 0.13]) f.add(bone, blade(0.05, 0.1, 0.022, 1, 0.3), 'steel', sx * (k + 0.03), y + 0.022, dz, { rz: -sx * 1.5, kind: 'metal' });
      shell(f, bone, [{ y: y + 0.148, rx: k + 0.022, rz: k + 0.026 }, { y: y + 0.12, rx: k + 0.024, rz: k + 0.032, sh: 0.86 }], b, { cols: 8, turn: 0.5 });
      f.add(bone, patch(0.062, 0.052, 0.02), 'orange', 0, y + 0.134, k + 0.03, { kind: 'sheen' });
    });
  },
  // common (level 30, sheet haardset): stout brown boots, a broad dark turned-over cuff and a warm cream lining that peeps out of it
  hearthkeeper_boots: (f, a, b) => {
    const k = f.P.legW / 2;
    const from = f.pieces.length;
    boots(f, a, { shaft: 0.19, wide: 0.012, toe: 0.02, high: 0.085, soleH: 0.026, sole: 'outline', cuff: b, cuffOut: 0.034, cuffH: 0.082, round: true });
    each(f, (bone, sx, y) => {
      const x = sx * Math.max(0, k + 0.034 - f.P.legX + 0.007);
      shell(f, bone, [{ y: y + 0.2, rx: k - 0.004, rz: k, x, sh: 0.7 }, { y: y + 0.21, rx: k + 0.012, rz: k + 0.014, x }, { y: y + 0.192, rx: k + 0.03, rz: k + 0.034, x, sh: 0.9 }], 'cream', { cols: 8, turn: 0.5 });
    });
    f.dye(from, { oak: '#8a5338', walnut: '#5b3a2b', outline: '#3a2620', cream: '#f0dcb8' });
  },
  // silver, SHEEN: great rubber waders to the thigh, the top rolled down, a gold buckle
  wader_boots: (f, a, b) => {
    const k = f.P.legW / 2;
    f.bootTop = 0.18;
    boots(f, a, { shaft: 0.13, wide: 0.034, toe: 0.08, soleH: 0.03, rim: 0.016 });
    for (const s of SIDES) {
      const sx = sideOf(s);
      const q = (y: number, g: number, sh = 1, w = 0): Ring => ({ y, rx: k + g, rz: k + g + 0.01, x: sx * Math.max(0, k + g - 0.1), sh, w });
      shell(f, `thigh${s}`, [q(-0.034, -0.004, 0.5), q(-0.044, 0.046), q(-0.1, 0.06, 0.85, 0.2), q(-0.104, 0.012, 0.7, 0.3), q(-0.18 - Math.max(0, f.P.hipY - 0.355), 0.016, 0.9, 1)], [b, b, a, a], { cols: 6, turn: 0.5, bone2: `shin${s}` });
      f.add(`thigh${s}`, flatPoly([[-0.03, -0.022], [0.03, -0.022], [0.03, 0.022], [-0.03, 0.022]]), 'gold', sx * 0.012, -0.074, k + 0.072, { kind: 'sheen' });
    }
  },
  // rare, the fishmonger's, SHEEN: waders of eel skin to the thigh, a pale belly down the front, a fin standing out behind each calf
  eelskin_waders: (f, a, b) => {
    const k = f.P.legW / 2;
    f.bootTop = 0.18;
    boots(f, a, { shaft: 0.2, wide: 0.026, toe: 0.07, soleH: 0.028, rim: 0.014, sole: 'night' });
    for (const s of SIDES) {
      const sx = sideOf(s);
      const q = (y: number, g: number, sh = 1, w = 0): Ring => ({ y, rx: k + g, rz: k + g + 0.01, x: sx * Math.max(0, k + g - 0.1), sh, w });
      shell(f, `thigh${s}`, [q(-0.03, -0.004, 0.5), q(-0.04, 0.03), q(-0.07, 0.034, 0.9, 0.1), q(-0.074, 0.014, 0.8, 0.2), q(-0.18 - Math.max(0, f.P.hipY - 0.355), 0.014, 0.95, 1)], [b, b, a, a], { cols: 6, turn: 0.5, bone2: `shin${s}` });
      // the fin down the outside of the calf: three rays one under the other, the top one longest, all leaning the same way
      const y = -shinLen(f) + 0.06;
      for (const [up, len] of [[0.125, 0.25], [0.07, 0.18], [0.02, 0.11]] as const) f.add(`shin${s}`, blade(0.1, len, 0.016, 1, 0.4), b, sx * (k + 0.012), y + up, -k * 0.4, { rz: -sx * 1.05, ry: sx * 0.35, kind: up === 0.125 ? 'sheen' : 'matte' });
    }
  },
  // silver, SHEEN: grey cloth wound round foot and shin, a big bow at the outer ankle, a gold pin
  ashcloth_wraps: (f, a, b) => {
    const k = f.P.legW / 2;
    boots(f, a, { shaft: 0.21, sole: b, shaftC: b });
    each(f, (bone, sx, y) => {
      const x = sx * (k + 0.01);
      for (const [rz, len] of [[0.95, 0.17], [1.75, 0.16]] as const) f.add(bone, blade(0.1, len, 0.024, 1, 0.65), a, x, y + 0.12, k * 0.6, { rz: -sx * rz });
      f.add(bone, blade(0.05, 0.12, 0.014, 1, 0.7), b, x, y + 0.12, k * 0.75, { rz: -sx * 2.7 });
      f.add(bone, raised([[0, -0.036], [0.034, 0], [0, 0.036], [-0.034, 0]], 0.02, 0.01), 'gold', x, y + 0.12, k * 0.75, { ry: sx * 0.5, kind: 'sheen' });
    });
  },
};
