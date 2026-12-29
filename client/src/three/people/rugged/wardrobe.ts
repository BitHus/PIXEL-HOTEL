// THE RUGGED WARDROBE (29 Dec, owner chose 'poppetje B'): five outfits cut for doll E (Proportions.detail), each of separate pieces: top, bottoms, hat,
// outer and shoes, so they swap and dye like every other piece. Real items since SAVE 85 (clothing.json); the two faces (laugh_lines, old_scar)
// are for townsfolk only (roles3d.ts ROLE_ONLY). figure.ts calls register(). Main colours come from the Look (topColor, legsColor, outerDye,
// hatDye); leather, linen and iron have shades of their own.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import type { BlockyBuilder } from '../blocky/builder.ts';
import { ramp4, type Dye, type Look } from '../look3d.ts';
import { blade, button, feather, place, raised, ringAt, ringPoint, sew, shell, type Paint, type Ring } from '../blocky/clothKit.ts';
import { bodyRings, boots, legs, seat, shinLen, SIDES, sideOf } from '../blocky/garments.ts';
import { BOTTOMS, OUTER, TOPS } from '../blocky/clothes.ts';
import { HATS } from '../blocky/hats.ts';
import { FACE, HAND, SHOES } from '../blocky/slots.ts';
import * as batch1 from './batch1.ts';
import { HEAD_BOTTOM, headFrontZ } from '../blocky/proportions.ts';
import { curve } from '../blocky/shapes.ts';
import type { DetailName } from './detail.ts';
import { PI, TAU, M, HIDE, HIDE_DARK, ROPE, IRON, BRASS, SOOT, tint, rnd, folds, mend, foldMend, buckle, type Point, cordGeo, rope, girdle, sleeves, openBody, front, skirts, rolls, rivets, backCloth, shoulders, armCloth, pauldron, bracers, tintRings, ruff, pouch, coil, knot } from './kit.ts';

type F = BlockyBuilder;

// ---------- tops ----------
const tops: Record<string, (f: F, L: Look) => void> = {
  // the adventurer: a leather jerkin (dye) laced over a linen shirt, a belt with a pouch and a coil of rope
  roadworn_jerkin: (f, L) => {
    const h = f.P.torsoH;
    const T = L.topColor;
    const r = sleeves(f, 'cream', { tex: 'linen', skin: L.skin[1], end: 0.84, puff: 0.03, gather: true });
    bracers(f, r, HIDE, -f.P.upper - f.P.fore * 0.53, -f.P.upper - f.P.fore * 0.82, false);
    const s = front(f, 'cream', 'linen', 0.05, 1.05);
    const o = openBody(f, T[1], { tex: 'leather', hem: 'strap', grow: 0.016, low: -0.01, gaps: [0.95, 0.8, 0.52, 0.2, 0.03, 0.03], lining: HIDE_DARK });
    // laces over the open throat
    for (let i = 0; i < 3; i++) for (const d of [-1, 1]) {
      const y = h * (0.86 - i * 0.13);
      const w = 0.075 - i * 0.012;
      const z = (yy: number, x: number): number => ringPoint({ ...ringAt(s, yy), y: yy }, x * 3).z + 0.012;
      rope(f, 'chest', [[-w * d, y + 0.022, z(y, -w)], [0, y, z(y, 0) + 0.006], [w * d, y - 0.022, z(y, w)]], 0.007, ROPE, false, 4);
    }
    mend(f, 'chest', o, '#b98a58', -0.135, h * 0.42, 0.1, 0.095, 0.12);
    skirts(f, T[1], { up: 0.24, out: 0.035, tex: 'leather', hem: 'strap', grow: 0.014, gap: 0.05, wave: 0.02, waves: 5, tear: 0.012 });
    const g = girdle(f, 0.03, 0.062, 0.03, HIDE_DARK);
    pouch(f, g, -0.155, -0.035);
    coil(f, 0.17, -0.055, f.P.torsoD / 2 + 0.05);
  },
  // the old fisher: a long wool coat (dye) hanging open over a brown waistcoat, torn at the hem, a rope for a belt with a bone hook
  tidewatch_coat: (f, L) => {
    const T = L.topColor;
    const r = sleeves(f, T[1], { tex: 'wool', skin: L.skin[1], end: 0.72, puff: 0.022, wide: 0.012, tear: 0.012 });
    const s = tintRings(f, '#6d5443', () => front(f, 'walnut', 'wool', -0.05, 0.9));
    tint(f, BRASS, () => { for (const y of [0.3, 0.2, 0.1]) sew(f, 'chest', s, button(0.017), 'gold', 0, y, { kind: M, out: 0.004 }); });
    tint(f, '#6d5443', () => skirts(f, 'walnut', { up: 0.26, out: 0.02, tex: 'wool', grow: 0.0, arc: [-0.8, 0.8], cols: 10, tear: 0.03, seed: 9 }));
    openBody(f, T[1], { tex: 'wool', grow: 0.02, low: -0.01, gaps: [0.7, 0.62, 0.42, 0.33, 0.32, 0.32], lining: SOOT });
    skirts(f, T[1], { up: 0.17, out: 0.075, tex: 'wool', gap: 0.32, grow: 0.02, tear: 0.035, seed: 4, wave: 0.04 });
    f.belted = true;
    const W = f.P.torsoW / 2 + 0.034;
    const D = f.P.torsoD / 2 + 0.034;
    for (const dy of [0.012, -0.014]) rope(f, 'chest', Array.from({ length: 12 }, (_, i) => {
      const p = ringPoint({ y: 0.02 + dy, rx: W, rz: D }, (i / 12) * TAU);
      return [p.x, p.y + 0.006 * Math.sin(i * 2), p.z] as const;
    }), 0.015, ROPE, true, 20);
    knot(f, 0.02, 0.02, D + 0.012);
    hook(f, 0.115, -0.1, D + 0.03);
    // a patch on the outside of his left sleeve
    const p = ringPoint({ ...r.R[2]! }, PI / 2 - 0.35);
    f.as('patch', () => tint(f, '#96503f', () => place(f, 'armR', raised([[-0.052, -0.05], [0.05, -0.054], [0.054, 0.05], [-0.05, 0.052]], 0.008, 0.002, 0.9), 'tan', new THREE.Vector3(p.x + 0.004, p.y, p.z + 0.002), new THREE.Vector3(0.94, 0, 0.34))));
    rolls(f, 'steel', 'knit', { n: 3, out: 0.034, y: -0.004, dip: 0.035 });
  },
  // the sellsword: a quilted gambeson (dye) to the thigh, studded bracers
  sellsword_gambeson: (f, L) => {
    const T = L.topColor;
    const r = sleeves(f, T[1], { tex: 'quilt', hem: null, skin: L.skin[1], end: 0.84, puff: 0.026, wide: 0.012 });
    bracers(f, r, HIDE, -f.P.upper - f.P.fore * 0.08, -f.P.upper - f.P.fore * 0.8, true);
    f.as('quilt', () => shell(f, 'chest', bodyRings(f, { grow: 0.01, low: -0.02 }), T[1], { cols: 18, turn: 0.5, keep: true }));
    skirts(f, T[1], { up: 0.2, out: 0.06, tex: 'quilt', hem: 'seam', grow: 0.01, wave: 0.012, waves: 6 });
  },
  // the feast coat: rich cloth (dye) with a woven pattern and gold braid, slashed puffed shoulders, gold buttons, a lace cuff
  feast_doublet: (f, L) => {
    const h = f.P.torsoH;
    const T = L.topColor;
    const a = f.P.armW / 2;
    const r = sleeves(f, T[1], { tex: 'brocade', hem: 'seam', skin: L.skin[1], end: 0.82, puff: 0.006 });
    for (const s of SIDES) {
      const sx = sideOf(s);
      const R = (y: number, g: number, sh = 1): Ring => ({ y, rx: a + g, rz: a + g + 0.006, x: -sx * 0.004, sh, e: 0.85 });
      const puff = [{ ...R(0.095, -0.055), x: -sx * 0.03 }, R(0.075, 0.012), R(0.02, 0.048), R(-0.045, 0.042), R(-0.084, -0.004, 0.5)];
      // slashes: the gold lining shows between the bands
      shell(f, `arm${s}`, puff, (i) => (i % 3 === 0 ? 'gold' : T[1]), { cols: 15, keep: true, tex: () => 'twill' });
      f.as('linen', () => tint(f, '#f4efe2', () => shell(f, `arm${s}`, [
        { ...r[s][5]!, y: r[s][5]!.y - 0.004, rx: a + 0.026, rz: a + 0.028, at: folds(8, 0.1) }, { ...r[s][5]!, y: r[s][5]!.y - 0.03, rx: a + 0.03, rz: a + 0.032, at: folds(8, 0.14), sh: 0.95 }, { ...r[s][5]!, y: r[s][5]!.y - 0.02, rx: a - 0.01, rz: a - 0.01, sh: 0.5 },
      ], 'cream', { cols: 16, keep: true, bone2: `fore${s}` })));
    }
    const b = bodyRings(f, { grow: 0.012, low: -0.02 });
    f.as('brocade', () => shell(f, 'chest', b, T[1], { cols: 18, turn: 0.5, keep: true }));
    // the button strip and two rows of braid
    const BRAID: Ring[] = [b[1]!, b[2]!, b[3]!, { ...ringAt(b, 0.05), y: 0.05 }];
    f.as('seam', () => {
      for (const x of [-0.1, 0, 0.1]) shell(f, 'chest', BRAID.map((q) => ({ ...q, rx: q.rx + 0.008, rz: q.rz + 0.008 })), 'gold', { cols: 1, keep: true, arc: (j) => { const w = (x === 0 ? 0.024 : 0.012) / BRAID[j]!.rx; const m = Math.sign(x) * (Math.abs(x) / BRAID[j]!.rx) ** (1 / 0.62); return [m - w * (x ? 1 : 0.12) - (x ? 0 : 0.0), m + w * (x ? 1 : 0.12)]; }, tex: () => 'twill' });
    });
    tint(f, '#f0c052', () => { for (let i = 0; i < 5; i++) sew(f, 'chest', b, button(0.02, 0.018, 9), 'gold', 0, h * (0.84 - i * 0.155), { kind: M, out: 0.012 }); });
    skirts(f, T[1], { up: 0.27, out: 0.05, tex: 'brocade', hem: 'seam', grow: 0.012, wave: 0.03, waves: 8 });
    girdle(f, 0.03, 0.046, 0.026, '#3b2a24', BRASS);
    ruff(f);
  },
  // the market dress: a fine bright dress (dye), laced bodice, white puffed sleeves and collar, a full skirt to the ankle
  marketday_dress: (f, L) => {
    const h = f.P.torsoH;
    const T = L.topColor;
    tint(f, '#f1ebdc', () => sleeves(f, 'cream', { tex: 'linen', skin: L.skin[1], end: 0.66, puff: 0.05, wide: 0.004, hem: 'seam', gather: true }));
    tint(f, '#f1ebdc', () => front(f, 'cream', 'linen', -0.02, 0.9));
    const o = openBody(f, T[1], { tex: 'twill', hem: 'seam', grow: 0.012, low: 0.0, gaps: [0.9, 0.8, 0.5, 0.17, 0.06, 0.06], lining: SOOT });
    for (let i = 0; i < 4; i++) {
      const y = h * (0.72 - i * 0.14);
      const w = [0.17, 0.135, 0.11, 0.095][i]!;
      const z = ringPoint({ ...ringAt(o, y), y }, 0).z + 0.012;
      rope(f, 'chest', [[-w, y, z - 0.012], [0, y - 0.012, z + 0.006], [w, y, z - 0.012]], 0.008, '#8a3b2e', false, 4);
    }
    skirts(f, T[1], { up: 0.075, out: 0.17, tex: 'twill', hem: 'seam', grow: 0.012, wave: 0.055, waves: 9, cols: 36 });
    f.as('linen', () => tint(f, '#f1ebdc', () => {
      // a wide white collar over the shoulders
      const W = f.P.torsoW / 2;
      const D = f.P.torsoD / 2;
      const e = folds(12, 0.03);
      shell(f, 'chest', [{ y: h + 0.02, rx: 0.17, rz: 0.13, sh: 0.8 }, { y: h + 0.008, rx: W * 0.86, rz: D * 0.86 }, { y: h - 0.05, rx: W + 0.04, rz: D + 0.028, at: e }, { y: h - 0.085, rx: W + 0.055, rz: D + 0.045, at: e, sh: 0.95 }, { y: h - 0.08, rx: W + 0.03, rz: D + 0.02, sh: 0.5 }], 'cream', { cols: 24, keep: true, arc: () => [0.5, TAU - 0.5], lip: [0.94, 0.01], tex: (j) => (j === 2 ? 'seam' : null) });
    }));
  },
};
/** A bone fish hook on a loop. */
function hook(f: F, x: number, y: number, z: number): void {
  rope(f, 'skirt', [[x, y + 0.13, z - 0.02], [x + 0.006, y + 0.09, z], [x, y + 0.062, z + 0.002]], 0.007, ROPE, false, 4);
  const g = cordGeo([[0, 0.065, 0], [0.004, 0.02, 0], [0, -0.03, 0], [-0.025, -0.052, 0], [-0.05, -0.032, 0], [-0.05, 0, 0]], 0.011, { seg: 10, sides: 4 });
  f.as('skin', () => tint(f, '#ece3cc', () => {
    f.add('skirt', g, 'cream', x, y, z + 0.004);
    f.spike('skirt', 0.026, 0.045, 0.02, 'cream', x - 0.045, y - 0.006, z + 0.004, { rz: -0.25 });
    f.ball('skirt', 0.017, 'cream', x, y + 0.066, z + 0.004, 1, 1, 1, 2);
  }));
}

// ---------- bottoms ----------
const trousers = (f: F, c: Paint, tex: DetailName, o: { thigh: number; knee: number; hem: number }): void => {
  f.as(tex, () => {
    seat(f, c, -0.02);
    legs(f, c, { ...o, cols: 10 });
  });
};
const bottoms: Record<string, (f: F, L: Look) => void> = {
  // stout wool, full at the knee, stuffed into the boots
  roadworn_trousers: (f, L) => {
    trousers(f, L.legsColor[1], 'wool', { thigh: 0.008, knee: 0.018, hem: 0.018 });
  },
  // fine hose with a garter and a bow under the knee
  feast_hose: (f, L) => {
    trousers(f, L.legsColor[1], 'twill', { thigh: 0.0, knee: -0.01, hem: -0.01 });
  },
};

// ---------- shoes ----------
const shoes: Record<string, (f: F, a: PaletteName, b: PaletteName) => void> = {
  // heavy worn boots, mud on them, a buckled strap over the trouser leg
  roadworn_boots: (f) => {
    const k = f.P.legW / 2;
    f.as('boot', () => tint(f, '#6a4e3a', () => {
      const from = f.pieces.length;
      boots(f, 'walnut', { shaft: 0.165, wide: 0.004, toe: 0.05, high: 0.09, soleH: 0.034, rim: 0.012, round: true, sole: 'outline' });
      for (const p of f.pieces.slice(from)) if (p.color === 'outline') p.hex = '#33251d';
    }));
    for (const s of SIDES) {
      const sx = sideOf(s);
      const y = -shinLen(f) + 0.178;
      const x = sx * 0.018;
      const R = (yy: number, g: number, sh = 1): Ring => ({ y: yy, rx: k + g, rz: k + g + 0.006, x, sh });
      f.as('leather', () => tint(f, HIDE, () => shell(f, `shin${s}`, [R(y + 0.03, 0.0, 0.6), R(y + 0.03, 0.034), R(y - 0.026, 0.036), R(y - 0.026, 0.0, 0.45)], 'walnut', { cols: 12, turn: 0.5, keep: true, tex: (j) => (j === 1 ? 'strap' : null) })));
      const p = ringPoint(R(y, 0.036), sx * 0.9);
      buckle(f, `shin${s}`, p, new THREE.Vector3(Math.sin(sx * 0.9), 0, Math.cos(sx * 0.9)), 0.058, 0.058, 0.012);
      // the trouser leg bulges over the strap
    }
  },
  // polished boots with a turned-down cuff
  feast_boots: (f) => {
    f.as('leather', () => {
      const from = f.pieces.length;
      boots(f, 'walnut', { shaft: 0.205, wide: 0.002, toe: 0.035, high: 0.085, soleH: 0.024, round: true, sole: 'outline', cuff: 'tan', cuffOut: 0.024, cuffH: 0.055 });
      for (const p of f.pieces.slice(from)) p.hex = p.color === 'tan' ? '#94643a' : p.color === 'outline' ? '#2b1d18' : '#5a3322';
    });
  },
};

// ---------- outers ----------
type Outer = (f: F, a: PaletteName, b: PaletteName) => void;
const outers: Record<string, Outer> = {
  // a worn wool cloak (dye): thrown over the shoulders, torn and mended, a leather plate over the right shoulder
  roadworn_cloak: (f, a) => {
    const deep = ramp4(a)[2];
    const m = shoulders(f, a, { low: f.P.torsoH * 0.55, out: 0.145, gap: 0.62, tex: 'wool', tear: 0.022, seed: 2 });
    armCloth(f, a);
    rolls(f, a, 'wool', { n: 1, out: 0.05, y: -0.015, dip: 0.05 });
    const c = backCloth(f, a, { up: 0.17, out: 0.09, tex: 'wool', tear: 0.07, seed: 21, lining: deep });
    foldMend(f, 'cape', c, '#a8794a', PI - 0.32, 0.17, -0.36, -0.47, folds(13, 0.07));
    for (let i = 0; i < 3; i++) rope(f, 'cape', [[-0.17 + i * 0.03, -0.4, 0], [-0.165 + i * 0.03, -0.36, 0]].map(([x, y]) => {
      const q = ringAt(c, y!);
      return [x!, y!, (q.z ?? 0) - ringPoint({ ...q, z: 0 }, 0.2).z - 0.02] as const;
    }), 0.006, ROPE, false, 2);
    pauldron(f, 'R', HIDE, 'leather', false, 2);
    // two studs hold it at the collar
    for (const sx of [-1, 1]) {
      const p = ringPoint(m[1]!, sx * 0.72);
      tint(f, IRON, () => f.add('chest', button(0.022, 0.016, 9), 'silver', p.x, p.y - 0.01, p.z + 0.012, { ry: sx * 0.5, rx: -0.3, kind: M }));
    }
  },
  // a fishing net over the right shoulder
  tidewatch_net: (f) => net(f),
  // the surcoat (dye): a torn cloth front and back, belted, an iron shoulder, a dagger
  sellsword_surcoat: (f, a) => {
    const r0 = bodyRings(f, { grow: 0.026, low: 0.0 });
    for (const d of [0, PI]) {
      f.as('wool', () => shell(f, 'chest', r0.slice(0, 5), a, { cols: 10, keep: true, arc: (j) => [d - [1.2, 1.15, 0.92, 0.88, 0.88][j]!, d + [1.2, 1.15, 0.92, 0.88, 0.88][j]!] }));
      skirts(f, a, { up: 0.13, out: 0.085, tex: 'wool', grow: 0.026, arc: [d - 0.88, d + 0.88], cols: 14, tear: 0.06, seed: 7 + d, wave: 0.03 });
    }
    rolls(f, a, 'wool', { n: 3, out: 0.036, dip: 0.045 });
    // two old cuts, sewn up
    for (const [x, y, rz] of [[-0.06, 0.29, 0.75], [0.07, 0.17, 0.85]] as const) {
      f.as('skin', () => tint(f, '#3a1a1c', () => sew(f, 'chest', r0, raised([[-0.07, 0], [0, -0.012], [0.07, 0], [0.01, 0.014]], 0.003, 0.002, 1), 'outline', x, y, { rz, out: 0.003 })));
      for (const k of [-0.035, 0.03]) f.as('rope', () => tint(f, ROPE, () => sew(f, 'chest', r0, raised([[-0.004, -0.018], [0.004, -0.018], [0.004, 0.018], [-0.004, 0.018]], 0.006, 0.001, 0.9), 'tan', x + Math.cos(rz) * k, y + Math.sin(rz) * k, { rz, out: 0.005 })));
    }
    girdle(f, 0.03, 0.06, 0.046, HIDE);
    pauldron(f, 'R', '#aab2c0', 'metal', true, 3);
    dagger(f);
  },
  // the feast mantle: heavy cloth (dye) with gold braid, a fur collar with dark tips, a gold clasp
  feast_mantle: (f, a, b) => {
    backCloth(f, a, { up: 0.1, out: 0.11, tex: 'twill', hem: 'brocade', lining: b, liningTex: 'twill', wave: 0.085 });
    const h = f.P.torsoH;
    f.as('fur', () => tint(f, '#f3ead9', () => {
      const W = f.P.torsoW / 2;
      const D = f.P.torsoD / 2;
      const e = folds(9, 0.03);
      const g = 0.5;
      shell(f, 'chest', [{ y: h + 0.034, rx: W * 0.85, rz: D * 0.9, at: e }, { y: h - 0.02, rx: W + 0.113, rz: D + 0.062, at: e }, { y: h - 0.08, rx: W + 0.137, rz: D + 0.088, at: e }, { y: h - 0.13, rx: W + 0.125, rz: D + 0.085, sh: 0.9, at: e }, { y: h - 0.14, rx: W + 0.07, rz: D + 0.04, sh: 0.5 }], 'cream', { cols: 32, keep: true, arc: () => [g, TAU - g], lip: [0.9, 0.03] });
    }));
    f.as('fur', () => tint(f, '#4b3630', () => {
      for (let i = 0; i < 9; i++) {
        const th = 0.8 + (i / 8) * (TAU - 1.6);
        const p = ringPoint({ y: h - 0.07 - (i % 2) * 0.025, rx: f.P.torsoW / 2 + 0.14, rz: f.P.torsoD / 2 + 0.09 }, th);
        place(f, 'chest', raised([[0, -0.03], [0.013, 0.005], [0, 0.016], [-0.013, 0.005]], 0.008, 0.003, 0.9), 'walnut', p, new THREE.Vector3(Math.sin(th), 0.25, Math.cos(th)).normalize());
      }
    }));
    tint(f, '#f0c052', () => {
      const p = ringPoint({ y: h - 0.05, rx: f.P.torsoW / 2 + 0.12, rz: f.P.torsoD / 2 + 0.08 }, 0.52);
      for (const s of [-1, 1]) f.add('chest', button(0.032, 0.022, 12), 'gold', s * p.x, p.y, p.z + 0.006, { ry: s * 0.25, kind: M });
      f.add('chest', cordGeo([[-p.x, 0, p.z + 0.012], [0, -0.035, p.z + 0.05], [p.x, 0, p.z + 0.012]], 0.008, { seg: 8, sides: 4 }), 'gold', 0, p.y, 0, { kind: M });
    });
  },
  // a clean apron (dye) with a pocket, tied behind
  marketday_apron: (f, a) => {
    const g = 0.03;
    f.as('linen', () => {
      const s = skirts(f, a, { up: 0.13, out: 0.185, tex: 'linen', hem: 'hem', grow: g, arc: [-0.85, 0.85], cols: 20, wave: 0.045, waves: 10 });
      sew(f, 'skirt', s, raised([[-0.08, -0.055], [-0.06, -0.07], [0.06, -0.07], [0.08, -0.055], [0.08, 0.055], [-0.08, 0.055]], 0.012, 0.004, 0.8), a, 0, -0.12, { out: 0.02 });
      const W = f.P.torsoW / 2 + g + 0.008;
      const D = f.P.torsoD / 2 + g + 0.008;
      shell(f, 'chest', [{ y: 0.055, rx: W - 0.02, rz: D - 0.02, sh: 0.6 }, { y: 0.055, rx: W, rz: D }, { y: 0.01, rx: W, rz: D }, { y: 0.01, rx: W - 0.02, rz: D - 0.02, sh: 0.5 }], a, { cols: 20, keep: true, tex: (j) => (j === 1 ? 'seam' : null) });
      for (const [x, y, w, l, rz] of [[-0.05, 0.05, 0.075, 0.1, 1.25], [0.05, 0.05, 0.075, 0.1, -1.25], [-0.02, 0.03, 0.05, -0.17, -0.15], [0.03, 0.03, 0.05, -0.15, 0.2]] as const) f.add('chest', blade(w, Math.abs(l), 0.014, Math.sign(l), 0.7 * Math.sign(l)), a, x * 0.2, y, -D - 0.012, { rz });
    });
  },
};
function net(f: F): void {
  const h = f.P.torsoH;
  const D = f.P.torsoD / 2;
  // from the front of the belt over the shoulder and the arm's top to the back: a = along, b = from the neck outward
  const at = (a: number, b: number): [number, number, number] => {
    const t = a * PI;
    const side = 1 - Math.abs(2 * a - 1);
    const drop = 0.34 * Math.max(0, Math.abs(2 * a - 1) - 0.42) / 0.58;
    const x = -(0.1 + 0.245 * b + 0.035 * side * b);
    const y = h - 0.012 + 0.057 * Math.min(1, b * 2.5) - 0.05 * b * b * (1 + side) - 0.05 * (1 - side) - drop * (1.02 - 0.2 * b);
    return [x, y, Math.cos(t) * (D + 0.062 - 0.04 * b * b)];
  };
  // off the body at (a, b): it lies on it, so only the outside of every cord is drawn
  const off = (a: number, b: number): Point => {
    const p = at(a, b);
    const d = (q: Point): THREE.Vector3 => new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const n = d(at(a + 0.02, b)).cross(d(at(a, b + 0.04))).normalize();
    return [n.x, n.y, n.z];
  };
  const [na, nb] = [14, 5];
  for (let i = 0; i <= nb; i++) for (const d of [1, -1]) {
    // the two rows that start on an edge run there both ways
    if (d < 0 && i % nb === 0) continue;
    // diagonals that bounce between the two edges, like knotted mesh
    const across = (j: number): number => {
      const p = (((i + d * j) % (2 * nb)) + 2 * nb) % (2 * nb);
      return (p > nb ? 2 * nb - p : p) / nb;
    };
    rope(f, 'chest', Array.from({ length: na + 1 }, (_, j) => at(j / na, across(j))), 0.0095, i % 2 ? '#a98f69' : '#bda37a', false, na, (t) => off(t, across(Math.round(t * na))));
  }
  for (const b of [0, 1]) rope(f, 'chest', Array.from({ length: 9 }, (_, j) => at(j / 8, b)), 0.014, ROPE, false, 12, (t) => off(t, b));
  for (const a of [0, 1]) rope(f, 'chest', [0, 0.33, 0.66, 1].map((b) => at(a, b)), 0.014, ROPE, false, 5, (t) => off(a, t));
}
function dagger(f: F): void {
  const o = { rz: 0.22, rx: -0.06 };
  const [x, y, z] = [0.235, -0.02, f.P.torsoD / 2 - 0.02];
  const at = (d: number): [number, number, number] => [x + Math.sin(o.rz) * d, y - Math.cos(o.rz) * d, z + 0.055];
  f.as('leather', () => tint(f, HIDE_DARK, () => f.box('skirt', 0.058, 0.23, 0.036, 'walnut', ...at(0.13), { ...o, r: 0.014, s: 2, taperBot: 0.7, tex: 'strap' })));
  tint(f, IRON, () => {
    f.box('skirt', 0.068, 0.034, 0.046, 'silver', ...at(0.03), { ...o, r: 0.01, s: 1, kind: M });
    f.box('skirt', 0.05, 0.034, 0.042, 'silver', ...at(0.24), { ...o, r: 0.012, s: 1, kind: M });
    f.box('skirt', 0.125, 0.026, 0.036, 'silver', ...at(-0.004), { ...o, r: 0.01, s: 1, kind: M });
    f.ball('skirt', 0.023, 'silver', ...at(-0.105), 1, 1, 1, 2, { kind: M });
  });
  f.as('rope', () => tint(f, '#6b4a33', () => f.box('skirt', 0.03, 0.08, 0.03, 'walnut', ...at(-0.055), { ...o, r: 0.012, s: 2 })));
}

// ---------- hats ----------
const dims = (f: F): { hw: number; hd: number; t: number } => ({ hw: f.P.headW / 2, hd: f.P.headD / 2, t: HEAD_BOTTOM + f.P.headH });
type HatFn = (f: F, a: PaletteName, b: PaletteName, c?: PaletteName) => void;
const hats: Record<string, HatFn> = {
  // a sou'wester of soft old felt (dye): a dented crown, a wide wavy torn brim, a patch
  tidewatch_hat: (f, a) => {
    const { hw, hd, t } = dims(f);
    const e = 0.72;
    const wavy = (amp: number) => (th: number): { dy: number; k: number; sh: number } => ({ dy: amp * (0.55 * Math.sin(th * 3 + 0.8) + 0.4 * Math.sin(th * 5 + 2) + 0.35 * Math.cos(th)) + (amp > 0.03 ? -0.012 * rnd(Math.round(th * 7), 3) : 0), k: 1 + 0.03 * Math.sin(th * 4), sh: 0.92 + 0.08 * Math.sin(th * 3 + 0.8) });
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e, z: -0.01, ...o });
    const dent = (th: number): { dy: number; k: number } => ({ dy: 0.014 * Math.sin(th * 2 + 1), k: 1 + 0.025 * Math.sin(th * 3) });
    const crown = [R(t + 0.105, -hw + 0.01, { rx: 0, rz: 0 }), R(t + 0.115, -0.15, { at: dent }), R(t + 0.085, -0.055, { at: dent }), R(t + 0.0, -0.005, { at: dent }), R(t - 0.12, 0.034, { sh: 0.72 })];
    f.as('wool', () => shell(f, 'head', crown, a, { cols: 20, keep: true }));
    const brim = [R(t - 0.112, 0.03, { sh: 0.75 }), R(t - 0.158, 0.165, { at: wavy(0.045) }), R(t - 0.178, 0.205, { at: wavy(0.055) }), R(t - 0.188, 0.2, { at: wavy(0.055), sh: 0.8 }), R(t - 0.135, 0.0, { sh: 0.4 })];
    f.as('wool', () => shell(f, 'head', brim, a, { cols: 30, keep: true, tex: (j) => (j === 1 ? 'hem' : null) }));
    mend(f, 'head', crown, '#9c7a55', -0.13, t - 0.02, 0.12, 0.115, 0.2);
  },
  // an iron skullcap with a riveted band over a leather hood that buckles under the chin
  sellsword_helm: (f) => {
    const { hw, hd, t } = dims(f);
    const e = 0.6;
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e, z: -0.006, ...o });
    const gap = [0.95, 0.98, 0.92, 0.72, 0.42, 0.3];
    f.as('leather', () => tint(f, HIDE, () => shell(f, 'head', [R(t - 0.13, 0.014), R(t - 0.22, 0.026), R(t - 0.32, 0.024), R(0.075, 0.018), R(0.012, -0.03), R(-0.028, -0.09, { sh: 0.7 })], 'walnut', {
      ts: [0, 0.03, 0.09, 0.19, 0.3, 0.4, 0.5, 0.6, 0.7, 0.81, 0.91, 0.97, 1],
      arc: (j) => [gap[j]!, TAU - gap[j]!],
      lip: [0.93, 0.03],
    })));
    const dome = [R(t + 0.105, 0, { rx: 0, rz: 0 }), R(t + 0.1, -0.17), R(t + 0.065, -0.07), R(t - 0.005, 0.008), R(t - 0.09, 0.036), R(t - 0.12, 0.038)];
    tint(f, '#8d95a4', () => shell(f, 'head', dome, ['steel', M], { cols: 20, keep: true }));
    const band = [R(t - 0.096, 0.03, { sh: 0.6 }), R(t - 0.096, 0.056), R(t - 0.152, 0.058), R(t - 0.152, 0.01, { sh: 0.4 })];
    tint(f, '#a7afbd', () => shell(f, 'head', band, ['steel', M], { cols: 20, keep: true }));
    rivets(f, 'head', R(t - 0.124, 0.058), Array.from({ length: 12 }, (_, i) => ((i + 0.5) / 12) * TAU), 0.017, '#c9ced8');
  },
  // a wide velvet cap (dye) with a gold band and a white plume
  feast_beret: (f, a, b) => {
    const { hw, hd, t } = dims(f);
    const e = 0.85;
    const slouch = (k: number) => (th: number): { dy: number; k: number; sh: number } => ({ dy: 0.035 * k * Math.sin(th - 0.5), k: 1 + 0.02 * k * Math.cos(th * 8), sh: 0.9 + 0.1 * Math.cos(th * 8) });
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e, z: -0.015, ...o });
    f.as('wool', () => shell(f, 'head', [R(t + 0.1, 0, { rx: 0, rz: 0, at: slouch(1) }), R(t + 0.105, -0.13, { at: slouch(1) }), R(t + 0.075, 0.02, { at: slouch(1) }), R(t + 0.02, 0.085, { at: slouch(1) }), R(t - 0.03, 0.08, { at: slouch(0.6), sh: 0.85 }), R(t - 0.06, 0.02, { sh: 0.6, e: 0.7 })], a, { cols: 24, keep: true }));
    const band = [R(t - 0.05, 0.0, { e: 0.62, sh: 0.6 }), R(t - 0.05, 0.022, { e: 0.62 }), R(t - 0.105, 0.026, { e: 0.62 }), R(t - 0.105, 0.0, { e: 0.62, sh: 0.5 })];
    shell(f, 'head', band, b, { cols: 20, keep: true, tex: (j) => (j === 1 ? 'seam' : 'twill') });
    const p = ringPoint(band[1]!, 0.95);
    f.as('fur', () => {
      for (const [len, w, lean, c] of [[0.42, 0.14, 0.85, '#f6f1e6'], [0.3, 0.12, 1.25, '#e3dccb']] as const) tint(f, c, () => f.add('head', feather(len, w, 0.03, 1.1, [0.3, 0.9, 1, 0.95, 0.7, 0]), 'white', p.x, p.y, p.z + 0.012, { ry: 0.5, rz: -lean + 0.3 }));
    });
    tint(f, '#f0c052', () => f.add('head', button(0.036, 0.024, 12), 'gold', p.x + 0.006, p.y - 0.012, p.z + 0.01, { ry: 0.95, kind: M }));
  },
  // a tied headscarf (dye) with a sewn edge
  marketday_kerchief: (f, a) => {
    const { hw, hd, t } = dims(f);
    const e = 0.62;
    // low behind, high over the brow
    const tilt = (k: number) => (th: number): { dy: number; k: number; sh: number } => ({ dy: 0.075 * k * Math.cos(th), k: 1 + 0.012 * Math.cos(th * 7), sh: 0.88 + 0.12 * Math.cos(th * 7) });
    const R = (y: number, g: number, o: Partial<Ring> = {}): Ring => ({ y, rx: hw + g, rz: hd + g, e, ...o });
    f.as('linen', () => {
      shell(f, 'head', [R(t + 0.032, 0, { rx: 0, rz: 0 }), R(t + 0.03, -0.12), R(t - 0.005, -0.028), R(t - 0.07, 0.018, { at: tilt(0.4) }), R(t - 0.16, 0.026, { at: tilt(1) }), R(t - 0.205, 0.032, { at: tilt(1) }), R(t - 0.2, 0.0, { at: tilt(1), sh: 0.5 })], a, { cols: 24, keep: true, tex: (j) => (j === 4 ? 'hem' : null) });
      // tied over the brow
      f.ball('head', 0.036, a, 0, t - 0.085, hd + 0.045, 1.2, 1, 0.8, 2);
      for (const s of [-1, 1]) f.add('head', blade(0.09, 0.15, 0.026, 1, 0.6), a, s * 0.02, t - 0.08, hd + 0.045, { rz: -s * 1.05 });
      f.ball('head', 0.045, a, 0, t - 0.27, -hd - 0.04, 1.2, 0.9, 0.8, 2);
      for (const s of [-1, 1]) f.add('head', blade(0.12, 0.2, 0.02, -1, -0.65), a, s * 0.02, t - 0.27, -hd - 0.045, { rz: s * 0.45, rx: 0.15 });
    });
  },
};

// ---------- faces ----------
const line = (f: F, x: number, y: number, w: number, bend: number, t: number, hex: string, rz: number): void =>
  f.as('skin', () => tint(f, hex, () => f.add('head', curve(w, bend, t, 5), 'rust', x, y, headFrontZ(f.P, x, y) + 0.004, { rz })));
const faces: Record<string, (f: F) => void> = {
  // two laugh lines under each eye
  laugh_lines: (f) => {
    const y = 0.37 * f.P.headH;
    for (const s of [-1, 1]) for (const [d, w] of [[0.058, 0.05], [0.075, 0.036]] as const) line(f, s * (0.215 * f.P.headW + 0.022), y - d, w, 0.012, 0.006, '#b9775a', s * 0.35);
  },
  // an old scar over the left cheek
  old_scar: (f) => {
    const y = 0.25 * f.P.headH;
    line(f, 0.315 * f.P.headW, y, 0.11, 0.006, 0.009, '#c0665c', 0.75);
    line(f, 0.315 * f.P.headW + 0.012, y + 0.004, 0.032, 0, 0.007, '#c0665c', -0.75);
  },
};

/** Belted coats and dresses that go without the keeper's waist apron: it would hide the piece you put on. */
export const NO_APRON: ReadonlySet<string> = new Set(Object.keys(tops));

let done = false;
/** Puts the pieces in the doll's part tables (blocky/figure.ts, once). */
export function register(): void {
  if (done) return;
  done = true;
  Object.assign(TOPS, tops);
  Object.assign(BOTTOMS, bottoms);
  Object.assign(OUTER, outers);
  Object.assign(SHOES, shoes);
  Object.assign(FACE, faces);
  // the old clothes remade, batch by batch: their own rank effects, hat data and waist apron stay as they were
  for (const b of [batch1]) {
    Object.assign(TOPS, b.tops);
    Object.assign(OUTER, b.outers);
    Object.assign(HAND, b.hands);
    Object.assign(FACE, b.faces);
    Object.assign(SHOES, b.shoes);
    for (const [id, build] of Object.entries(b.hats)) HATS[id] = { ...HATS[id]!, build, covers: true };
  }
  for (const [id, build] of Object.entries(hats)) HATS[id] = { build, covers: true, hides: 'all', fallback: ['steel', 'gold'] };
}

const outfit = (skin: PaletteName, o: { top: string; topC: PaletteName; bottoms: string; legsC: PaletteName; shoes: string; outer?: string; outerDye?: Dye; hat?: string; hatDye?: Dye; face?: string }): Look => ({
  skin: ramp4(skin), hair: ramp4('walnut'), hairStyle: 'short', top: o.top, topColor: ramp4(o.topC), bottoms: o.bottoms, legsColor: ramp4(o.legsC), shoes: ramp4('walnut'),
  shoesStyle: o.shoes, outer: o.outer, outerDye: o.outerDye, hat: o.hat, hatDye: o.hatDye, face: o.face,
});
/** The five outfits as on the owner's sheet, and the first one's pieces in other dyes and mixes. */
export const OUTFITS: Readonly<Record<string, Look>> = {
  adventurer: outfit('skin', { top: 'roadworn_jerkin', topC: 'oak', bottoms: 'roadworn_trousers', legsC: 'slate', shoes: 'roadworn_boots', outer: 'roadworn_cloak', outerDye: ['crimson', 'gold'] }),
  fisher: outfit('skin', { top: 'tidewatch_coat', topC: 'gold', bottoms: 'roadworn_trousers', legsC: 'dusk', shoes: 'roadworn_boots', outer: 'tidewatch_net', hat: 'tidewatch_hat', hatDye: ['navy', 'sky'], face: 'laugh_lines' }),
  sellsword: outfit('skin', { top: 'sellsword_gambeson', topC: 'steel', bottoms: 'roadworn_trousers', legsC: 'slate', shoes: 'roadworn_boots', outer: 'sellsword_surcoat', outerDye: ['crimson', 'gold'], hat: 'sellsword_helm', face: 'old_scar' }),
  feast: outfit('skin', { top: 'feast_doublet', topC: 'crimson', bottoms: 'feast_hose', legsC: 'cream', shoes: 'feast_boots', outer: 'feast_mantle', outerDye: ['crimson', 'gold'], hat: 'feast_beret', hatDye: ['crimson', 'gold'] }),
  market: outfit('skin', { top: 'marketday_dress', topC: 'sky', bottoms: 'feast_hose', legsC: 'cream', shoes: 'feast_boots', outer: 'marketday_apron', outerDye: ['green', 'lime'], hat: 'marketday_kerchief', hatDye: ['cream', 'gold'] }),
  // the same pieces, other dyes and mixes
  mixGreen: outfit('tan', { top: 'roadworn_jerkin', topC: 'forest', bottoms: 'feast_hose', legsC: 'tan', shoes: 'feast_boots', outer: 'roadworn_cloak', outerDye: ['sky', 'gold'], hat: 'feast_beret', hatDye: ['green', 'gold'] }),
  mixPlum: outfit('oak', { top: 'tidewatch_coat', topC: 'plum', bottoms: 'roadworn_trousers', legsC: 'forest', shoes: 'roadworn_boots', outer: 'feast_mantle', outerDye: ['navy', 'gold'], hat: 'marketday_kerchief', hatDye: ['orange', 'gold'] }),
};
/** Drawn, but not in the game: looks the owner still has to choose between (shots/dollSheet.ts shows them under these names). */
export const CHOICES = { face: { hollow_mask_b: batch1.hollowMaskFlat } };
