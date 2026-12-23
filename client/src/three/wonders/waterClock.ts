// THE WATER CLOCK (wonder of the valley; design sheet 'Ontwerpblad Wonder 3'): a tower built round the leaning stone, where a spring comes
// out. The spring falls on a great wheel, a train of bronze gears climbs the wall to the clock in the open belfry. The gears really mesh:
// one module, speeds by their teeth (wonders.test.ts). Local space: the landmark's origin (shared wonders.ts), 1 = one block.
import { CLOCK_BASIN, CLOCK_FOOT } from '@pixel-hotel/shared';
import { blend, meshPhase, type Parts, type Rgb, rnd, smooth, tint, type V3 } from './wonderKit.ts';

const K = Math.SQRT1_2;
const { x: CX, z: CZ } = CLOCK_FOOT;
/** The gears stand in a plane before the wall that faces the arrival: l to the right, y up. */
const PLANE = 4.1;
export const GEAR_MOD = 0.16;
/** The train: teeth, place. Each gear meshes with the one before it; the last one carries the dial. */
export const GEAR_TRAIN = [
  { teeth: 14, l: -1.15, y: 3.0 },
  { teeth: 22, l: 0.75, y: 5.164 },
  { teeth: 12, l: -0.9, y: 7.326 },
  { teeth: 24, l: 0, y: 10.062 },
] as const;
export const GEAR_RATE = 0.5;
/** Speed and phase of every gear of the train, worked out from the first. */
export function trainMotion(): { rate: number; phase: number }[] {
  const out = [{ rate: GEAR_RATE, phase: 0 }];
  for (let i = 1; i < GEAR_TRAIN.length; i++) {
    const a = GEAR_TRAIN[i - 1]!;
    const b = GEAR_TRAIN[i]!;
    out.push({ rate: (-out[i - 1]!.rate * a.teeth) / b.teeth, phase: meshPhase(a.teeth, out[i - 1]!.phase, b.teeth, Math.atan2(b.y - a.y, b.l - a.l)) });
  }
  return out;
}

const STONE = [tint('steel', 'silver', 0.35), tint('steel'), tint('steel', 'slate', 0.4), tint('steel', 'tan', 0.35), tint('silver', 'cream', 0.4)] as const;
const MORTAR = tint('slate', 'dusk', 0.4);
const BEAM = tint('walnut', 'outline', 0.15);
const BEAM2 = tint('walnut', 'oak', 0.45);
const PLASTER = tint('cream', 'white', 0.25);
const WOOD = tint('oak');
const WOOD2 = tint('oak', 'walnut', 0.55);
const BRASS = tint('gold', 'butter', 0.2);
const BRONZE = tint('clay', 'gold', 0.35);
const COPPER = tint('rust', 'clay', 0.5);
const SLATE = [tint('navy', 'forest', 0.45, 1.5), tint('navy', 'slate', 0.4, 1.3), tint('pine', 'sky', 0.35, 1.2), tint('forest', 'sky', 0.35, 1.3)] as const;
const MOSS = tint('green');
const LEAF = [tint('green', 'lime', 0.3), tint('green'), tint('forest', 'green', 0.4)] as const;
const WATER = tint('sky', 'cyan', 0.35);
const FOAM = tint('white', 'cyan', 0.12);
const LIT = tint('butter', 'gold', 0.35);
const IRON = tint('dusk', 'slate', 0.4);

export function buildWaterClock(d: Parts): void {
  const pick = (a: readonly Rgb[], ...k: [number, number?, number?]): Rgb => a[Math.floor(rnd(...k) * a.length)]!;
  /** Runs f at angle a (0 = +x, turning to +z), r out from the tower's middle, facing out along +z of the local frame. */
  const round = (a: number, r: number, y: number, f: () => void): void => d.at([CX + Math.cos(a) * r, y, CZ + Math.sin(a) * r], [0, Math.PI / 2 - a, 0], f);
  // the whole tower leans its head a little to one side, like an old man listening
  d.warp = (p) => {
    const k = smooth(p.y, 11.8, 17.5);
    p.x += k * k * 0.55;
    p.z -= k * k * 0.35;
  };

  // ---------- the foot: loose stones in courses round a dark core ----------
  const R = (y: number): number => 3.0 - 0.07 * y + 0.35 * Math.pow(Math.max(0, 1 - (y + 0.4) / 1.6), 2);
  d.at([CX, 0, CZ], [0, 0, 0], () =>
    d.lathe([[0, -2.2], [R(0) - 0.1, -2.2], [R(0) - 0.12, 0], [R(1.5) - 0.12, 1.5], [R(5) - 0.12, 5.2], [0, 5.2]], d.n(24, 16), MORTAR));
  {
    // the lowest courses reach a step below the landmark's ground, where the way comes in
    const h = d.n(0.47, 0.94);
    for (let row = d.n(-4, -2); row < 5.17 / h; row++) {
      const y = row * h + h / 2;
      const n = d.n(17, 11);
      for (let i = 0; i < n; i++) {
        const a = ((i + (row & 1) * 0.5 + 0.24 * (rnd(i, row) - 0.5)) / n) * Math.PI * 2;
        if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.29 && y < 2.4) continue; // the door
        const w = ((Math.PI * 2 * R(y)) / n) * (0.86 + 0.12 * rnd(row, i, 3));
        round(a, R(y) - 0.12 + 0.07 * rnd(i, row, 5), y, () => d.box(w, h * 0.9, 0.4, [0, 0, 0], row * h < 0.4 && rnd(i, row, 9) < 0.45 ? blend(pick(STONE, i, row), MOSS, 0.55) : pick(STONE, i, row, 7), { bevel: row < -1 ? 0 : 0.07 }));
      }
    }
  }
  // the door on the +x side: arch of wedge stones, planks, iron, a step and a lantern
  round(0, 2.98, 0, () => {
    d.box(1.15, 2.0, 0.24, [0, 1.0, -0.02], BEAM);
    for (let i = 0; i < 5; i++) d.box(0.2, 1.7 + 0.16 * Math.cos((i - 2) * 0.7), 0.1, [(i - 2) * 0.215, 0.9, 0.13], i & 1 ? WOOD : WOOD2, { bevel: 0.03 });
    for (const y of [0.45, 1.35]) d.box(1.0, 0.1, 0.05, [0, y, 0.2], IRON);
    d.ball(0.07, [0.32, 0.92, 0.23], BRASS, { metal: 1, seg: 6 });
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      d.box(0.3, 0.27, 0.42, [Math.cos(a) * 0.76, 1.5 + Math.sin(a) * 0.76, 0.06], pick(STONE, i, 77), { rot: [0, 0, a], bevel: 0.05 });
    }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) d.box(0.32, 0.46, 0.42, [s * 0.76, 0.24 + i * 0.48, 0.06], pick(STONE, i, s, 78), { bevel: 0.06 });
    d.box(1.5, 0.2, 0.7, [0, -0.02, 0.42], STONE[1], { bevel: 0.05 });
    d.stick([-1.05, 1.95, 0], [-1.05, 2.0, 0.5], 0.035, 0.035, 5, IRON);
    d.at([-1.05, 1.98, 0.46], [0, 0, 0], () => d.lantern(0.8, IRON, LIT));
  });

  // ---------- the overhang: timber, plaster, lit windows ----------
  const J = 3.6;
  const SIDES = 16;
  d.at([CX, 0, CZ], [0, Math.PI / SIDES, 0], () => {
    d.lathe([[0, 5.0], [R(5), 5.0], [J + 0.08, 5.2], [J + 0.08, 5.42], [J - 0.06, 5.42], [J - 0.06, 8.2], [J + 0.24, 8.28], [J + 0.32, 8.58], [0, 8.6]], SIDES, (_x, y) => (y > 5.45 && y < 8.25 ? PLASTER : BEAM));
  });
  for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * Math.PI * 2;
    const half = Math.PI / SIDES;
    round(a + half, J + 0.0, 6.8, () => d.box(0.2, 2.9, 0.2, [0, 0, 0], i & 1 ? BEAM : BEAM2, { bevel: 0.04 }));
    if (d.hi) round(a + half, 3.15, 4.75, () => d.box(0.18, 0.95, 0.2, [0, 0, 0], BEAM2, { rot: [0.75, 0, 0], bevel: 0.03 }));
    const w = 2 * J * Math.tan(half);
    round(a, J * Math.cos(half) + 0.02, 6.8, () => {
      d.box(w, 0.16, 0.14, [0, -1.28, 0.02], BEAM2);
      d.box(w, 0.16, 0.14, [0, 1.26, 0.02], BEAM2);
      if (i % 2 === 0) {
        // a window: glowing panes, bars, shutters and a flower box
        d.box(0.66, 0.95, 0.06, [0, 0.12, 0.02], LIT, { glow: 1 });
        d.box(0.8, 0.12, 0.16, [0, 0.64, 0.05], BEAM);
        d.box(0.8, 0.12, 0.2, [0, -0.4, 0.07], BEAM);
        d.box(0.05, 0.95, 0.09, [0, 0.12, 0.04], BEAM);
        d.box(0.66, 0.05, 0.09, [0, 0.16, 0.04], BEAM);
        if (d.hi) {
          for (const s of [-1, 1]) d.box(0.3, 0.98, 0.06, [s * 0.5, 0.12, 0.13], tint('forest', 'sky', 0.4), { rot: [0, s * -0.35, 0], bevel: 0.02 });
          d.box(0.76, 0.2, 0.24, [0, -0.55, 0.2], WOOD, { bevel: 0.03 });
          for (let k = 0; k < 5; k++) {
            d.ball([0.11, 0.09, 0.1], [-0.3 + k * 0.15, -0.43, 0.2], pick(LEAF, i, k), { seg: 5 });
            d.ball(0.06, [-0.3 + k * 0.15, -0.33 + 0.05 * rnd(k, i), 0.24], [tint('rose'), tint('butter'), tint('white'), tint('red')][(k + i) % 4]!, { seg: 5 });
          }
        }
      } else {
        for (const s of [-1, 1]) d.box(0.13, 2.5, 0.1, [0, 0, 0.02], BEAM2, { rot: [0, 0, s * 0.48] });
      }
    });
  }

  // ---------- the open belfry: posts, a rail, the inner works, a bell ----------
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    round(a, 2.75, 8.6, () => {
      d.box(0.34, 3.4, 0.34, [0, 1.7, 0], BEAM2, { bevel: 0.06 });
      d.box(0.46, 0.22, 0.46, [0, 0.1, 0], BEAM, { bevel: 0.05 });
      for (const s of [-1, 1]) d.box(0.16, 0.95, 0.16, [s * 0.36, 2.85, 0], BEAM, { rot: [0, 0, s * -0.8] });
    });
    if (d.hi) round(((i + 1) / 8) * Math.PI * 2, 3.55, 8.6, () => {
      d.box(2.75, 0.12, 0.14, [0, 0.72, 0], WOOD2, { bevel: 0.03 });
      for (let k = 0; k < 6; k++) d.box(0.09, 0.66, 0.09, [-1.2 + k * 0.48, 0.34, 0], WOOD);
    });
  }
  // the stone's mossy head sticks through the floor: a case for the works sits over it
  d.box(2.12, 0.6, 2.12, [2, 8.8, 0], WOOD2, { bevel: 0.05 });
  for (const s of [-1, 1]) d.box(0.16, 0.64, 2.2, [2 + s * 0.8, 8.8, 0], IRON, { metal: 0.6 });
  d.stick([CX, 8.6, CZ], [CX, 12.4, CZ], 0.2, 0.2, d.n(10, 6), BEAM);
  const flat = Math.PI / 2;
  d.at([CX, 9.25, CZ], [flat, 0, 0], () => d.moves({ spin: { at: [0, 0, 0], axis: [0, 0, 1], rate: 0.22 } }, () => d.gear(30, 0.14, 0.2, 0, BRASS, BRONZE, 7)));
  d.at([CX, 11.5, CZ], [flat, 0, 0], () => d.moves({ spin: { at: [0, 0, 0], axis: [0, 0, 1], rate: -0.33 } }, () => d.gear(20, 0.14, 0.18, 0, COPPER, BRASS, 5)));
  d.at([CX - 0.9, 11.7, CZ - 0.9], [0, 0, 0], () => d.lathe([[0.62, -1.3], [0.5, -1.1], [0.36, -0.6], [0.3, -0.25], [0.1, -0.05], [0, 0]].map(([r, y]) => [r!, y!] as const), d.n(14, 8), BRASS, { metal: 1 }));

  // ---------- the gear train and the dial, facing the arrival ----------
  const u: V3 = [CX + PLANE * K, 0, CZ + PLANE * K];
  d.at(u, [0, Math.PI / 4, 0], () => {
    const run = trainMotion();
    const paints = [COPPER, BRASS, COPPER, BRASS];
    GEAR_TRAIN.forEach((g, i) => {
      const { rate, phase } = run[i]!;
      d.moves({ spin: { at: [g.l, g.y, 0], axis: [0, 0, 1], rate } }, () => d.at([g.l, g.y, 0], [0, 0, 0], () => d.gear(g.teeth, GEAR_MOD, 0.24, phase, paints[i]!, i & 1 ? BRONZE : BRASS, i === 1 ? 6 : 5)));
      d.stick([g.l, g.y, 0], [g.l, g.y, -1.5], 0.13, 0.13, d.n(8, 5), IRON, { metal: 1 });
      if (i < 3) d.at([g.l, g.y, i ? -0.35 : -1.05], [0, 0, 0], () => d.box(0.62, 0.62, 0.3, [0, 0, 0], BEAM, { bevel: 0.08 }));
    });
    // the dial: a still enamel face before the turning ring
    const top = GEAR_TRAIN[3]!;
    d.at([0, top.y, 0.2], [Math.PI / 2, 0, 0], () => d.lathe([[0, -0.05], [1.42, -0.05], [1.5, 0], [1.42, 0.07], [1.3, 0.05], [0, 0.05]], d.n(32, 16), (x, _y, z) => (Math.hypot(x, z) > 1.35 ? BRASS : PLASTER)));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      d.box(i % 3 ? 0.08 : 0.15, i % 3 ? 0.2 : 0.32, 0.05, [Math.sin(a) * 1.1, top.y + Math.cos(a) * 1.1, 0.27], i % 3 ? BEAM : tint('crimson'), { rot: [0, 0, -a] });
    }
    for (const [len, w, rate, a0, z, c] of [[0.98, 0.1, -0.24, -0.6, 0.36, tint('navy')], [0.64, 0.14, -0.02, 1.1, 0.31, tint('crimson')]] as const)
      d.moves({ spin: { at: [0, top.y, 0], axis: [0, 0, 1], rate } }, () =>
        d.at([0, top.y, z], [0, 0, a0], () => d.slab([[-w * 0.5, -0.2], [w * 0.5, -0.2], [w * 0.7, len * 0.6], [0, len], [-w * 0.7, len * 0.6]], 0.04, c)));
    d.ball([0.13, 0.13, 0.09], [0, top.y, 0.38], BRASS, { metal: 1 });
  });

  // ---------- the roof: rows of slates on a crooked cone, a dormer, the mug vane ----------
  const eave = 3.95;
  const rr = (y: number): number => {
    const k = (y - 11.7) / 5.2;
    return Math.max(0.05, eave * (1 - k) * (1 - 0.42 * k * (1 - k) * 2.2));
  };
  d.at([CX, 0, CZ], [0, 0, 0], () => d.lathe([[0, 12.1], [3.5, 11.95], [eave - 0.08, 11.65], [rr(12.4) - 0.09, 12.4], [rr(13.4) - 0.09, 13.4], [rr(14.6) - 0.08, 14.6], [rr(15.8) - 0.05, 15.8], [0.04, 16.9]], d.n(24, 14), (_x, y) => (y < 12.05 && y > 11.9 ? BEAM : SLATE[1])));
  {
    const rows = d.n(15, 8);
    const lay = 4.95 / rows;
    for (let row = 0; row < rows; row++) {
      const y = 11.72 + row * lay;
      const r0 = rr(y);
      const slope = Math.atan2(rr(y) - rr(y + 0.4), 0.4);
      const n = Math.max(d.n(6, 4), Math.round((r0 * Math.PI * 2) / d.n(0.62, 1.3)));
      for (let i = 0; i < n; i++) {
        const w = ((Math.PI * 2 * r0) / n) * 0.96;
        const c = pick(SLATE, i, row, 21);
        round(((i + (row & 1) * 0.5) / n) * Math.PI * 2, r0, y, () => d.box(w, lay * 1.58, 0.07, [0, lay * 0.6, 0.0], rnd(i, row, 4) < 0.07 ? tint('forest', 'green', 0.6) : c, { rot: [-slope + 0.1, 0, (rnd(i, row, 6) - 0.5) * 0.07] }));
      }
    }
  }
  round(-Math.PI / 4, 2.2, 12.75, () => {
    d.box(0.95, 1.0, 1.3, [0, 0.35, -0.1], PLASTER, { bevel: 0.03 });
    d.box(0.5, 0.6, 0.06, [0, 0.35, 0.56], LIT, { glow: 1 });
    d.box(0.05, 0.6, 0.09, [0, 0.35, 0.57], BEAM);
    for (const s of [-1, 1]) d.box(0.85, 0.09, 1.65, [s * 0.32, 1.02, 0], SLATE[1], { rot: [0, 0, s * -0.7], bevel: 0.02 });
  });
  d.stick([CX, 16.7, CZ], [CX, 17.9, CZ], 0.05, 0.03, 6, IRON);
  d.ball(0.17, [CX, 16.95, CZ], BRASS, { metal: 1 });
  d.at([CX, 17.6, CZ], [0, 0.4, 0], () => {
    d.moves({ sway: 0.35 }, () => {
      d.stick([-0.75, 0, 0], [0.75, 0, 0], 0.03, 0.03, 5, BRASS, { metal: 1 });
      d.slab([[0.75, 0.16], [1.1, 0], [0.75, -0.16]], 0.05, BRASS, { metal: 1 });
      d.at([-0.62, 0.04, 0], [0, 0, 0], () => {
        d.lathe([[0, 0], [0.17, 0], [0.19, 0.36], [0, 0.36]], 8, BRASS, { metal: 1 });
        d.ball([0.2, 0.1, 0.2], [0, 0.4, 0], tint('white', 'cream', 0.3), { seg: 7 });
        d.at([-0.2, 0.18, 0], [0, 0, 0], () => d.ring(0.1, 0.03, BRASS, { seg: 8 }));
      });
    });
  });

  // ---------- the spring, the wheel, the basin ----------
  const B = CLOCK_BASIN;
  const WX = -0.5;
  const WY = 2.5;
  const WZ = 4.15;
  // the spout: a stone mouth, a wooden trough
  d.box(1.2, 0.6, 0.6, [WX + 0.2, 5.1, 3.0], STONE[2], { bevel: 0.1 });
  for (const s of [-1, 1]) d.box(0.12, 0.34, 1.5, [WX + 0.2 + s * 0.36, 5.2, 3.75], WOOD, { bevel: 0.03 });
  d.box(0.8, 0.1, 1.5, [WX + 0.2, 5.03, 3.75], WOOD2, { bevel: 0.03 });
  d.box(0.62, 0.1, 1.5, [WX + 0.2, 5.18, 3.76], WATER);
  // the wheel turns with the water: its top goes to -x
  const r = 2.35;
  d.moves({ spin: { at: [WX, WY, WZ], axis: [0, 0, 1], rate: 0.32 } }, () =>
    d.at([WX, WY, WZ], [0, 0, 0], () => {
      const n = 14;
      for (const s of [-1, 1]) {
        for (let i = 0; i < n; i++) {
          const a = ((i + 0.5) / n) * Math.PI * 2;
          d.box((Math.PI * 2 * (r - 0.14)) / n + 0.05, 0.3, 0.12, [Math.cos(a) * (r - 0.14), Math.sin(a) * (r - 0.14), s * 0.5], i & 1 ? WOOD : WOOD2, { rot: [0, 0, a + Math.PI / 2], bevel: 0.03 });
        }
        for (let i = 0; i < 7; i++) d.box(r * 2 - 0.3, 0.14, 0.09, [0, 0, s * 0.42], BEAM2, { rot: [0, 0, (i / 7) * Math.PI] });
        d.at([0, 0, s * 0.56], [0, 0, 0], () => d.ring(r - 0.13, 0.045, BRASS, { seg: d.n(36, 16), metal: 1 }));
      }
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        d.box(0.56, 0.08, 0.98, [Math.cos(a) * (r - 0.2), Math.sin(a) * (r - 0.2), 0], i & 1 ? WOOD : BEAM2, { rot: [0, 0, a - 0.45], bevel: 0.02 });
      }
      d.at([0, 0, 0], [Math.PI / 2, 0, 0], () => {
        d.lathe([[0, -0.95], [0.2, -0.95], [0.2, -0.6], [0.4, -0.58], [0.4, 0.58], [0.2, 0.6], [0.2, 0.95], [0, 0.95]], d.n(12, 8), WOOD2);
        for (const s of [-1, 1]) d.at([0, s * 0.5, 0], [Math.PI / 2, 0, 0], () => d.ring(0.42, 0.05, BRASS, { seg: 14, metal: 1 }));
      });
    }));
  // its trestle on the outside
  for (const s of [-1, 1]) d.stick([WX + s * 1.1, -0.4, 5.13], [WX, WY + 0.1, 5.02], 0.13, 0.1, 6, BEAM);
  d.box(0.5, 0.36, 0.3, [WX, WY, 5.02], BEAM2, { bevel: 0.06 });
  // the basin: a ring of stones round the water, its foot reaches lower ground
  const wall = (x: number, z: number, w: number, dep: number, i: number): void => {
    d.box(w, 2.7, dep, [x, -0.95, z], MORTAR);
    d.box(w * 1.02, 0.24, dep * 1.25, [x, 0.46, z], pick(STONE, i, 41), { bevel: 0.06 });
    for (let k = 0; k < d.n(4, 0); k++) d.box(w * 0.9, 0.36, dep * 1.12, [x, 0.12 - k * 0.42, z], pick(STONE, i, 42 + k), { bevel: 0.06 });
  };
  const nx = 7;
  for (let i = 0; i < nx; i++) wall(B.x0 + ((i + 0.5) / nx) * (B.x1 - B.x0), B.z1 - 0.18, (B.x1 - B.x0) / nx - 0.02, 0.36, i);
  for (const x of [B.x0 + 0.18, B.x1 - 0.18]) for (let i = 0; i < 3; i++) wall(x, 3.0 + i * 0.68 + 0.3, 0.36, 0.66, i + Math.round(x * 9));
  d.box(B.x1 - B.x0 - 0.5, 0.1, 2.4, [(B.x0 + B.x1) / 2, 0.26, 4.0], WATER);
  // falling water: a sheet from the trough, then drops off the paddles, foam in the basin
  d.box(0.56, 0.32, 0.12, [WX + 0.2, 5.02, 4.52], FOAM);
  const drops = d.n(26, 8);
  for (let i = 0; i < drops; i++) {
    const z = 3.75 + rnd(i, 1) * 0.8;
    const sheet = i % 3 === 0;
    const from: V3 = sheet ? [WX - 0.1 + rnd(i, 2) * 0.6, 5.05, 4.5] : [WX - 2.25 + rnd(i, 3) * 0.25, 2.9 - rnd(i, 4) * 1.4, z];
    const to: V3 = sheet ? [-0.25, -0.5, 0.05] : [-0.12, 0.3 - from[1], 0];
    d.moves({ flow: { at: from, to, rate: sheet ? 1.6 : 1.0 + rnd(i, 5) * 0.5, phase: rnd(i, 6) } }, () => d.ball([0.07, 0.13, 0.07], from, FOAM, { seg: 5 }));
  }
  for (let i = 0; i < d.n(9, 4); i++) d.moves({ sway: 0.12 + rnd(i, 8) * 0.1 }, () => d.ball([0.22, 0.07, 0.18], [WX - 2.2 + rnd(i, 7) * 0.9, 0.32, 3.7 + rnd(i, 9) * 0.9], FOAM, { seg: 6 }));

  // ---------- ivy up one side, flowers and stones at the foot, lanterns under the overhang ----------
  if (d.hi) {
    for (let i = 0; i < 46; i++) {
      const y = 0.1 + (i / 46) * 4.6;
      const a = 1.0 + 1.15 + 0.35 * Math.sin(y * 1.7) + (rnd(i, 31) - 0.5) * (0.9 - y * 0.12) + Math.PI * 0.62;
      round(a, R(y) + 0.12, y, () => d.ball([0.2 + 0.12 * rnd(i, 32), 0.17, 0.1], [0, 0, 0], pick(LEAF, i, 33), { seg: 5 }));
    }
    for (let i = 0; i < 16; i++) {
      const a = 0.5 + i * 0.36;
      if (a > 1.0 && a < 2.7) continue; // the wheel's side
      round(a, 3.42 + 0.18 * rnd(i, 51), 0, () => {
        if (i % 3 === 0) d.ball([0.26, 0.2, 0.22], [0, 0.08, 0], pick(STONE, i, 52), { seg: 7 });
        else {
          d.ball([0.24, 0.2, 0.18], [0, 0.12, 0], pick(LEAF, i, 53), { seg: 6 });
          for (let k = 0; k < 3; k++) d.ball(0.06, [-0.13 + k * 0.13, 0.3 + 0.05 * rnd(i, k), 0.06], [tint('rose'), tint('butter'), tint('white')][(i + k) % 3]!, { seg: 5 });
        }
      });
    }
    for (const [a, y] of [[Math.PI * 0.25, 5.0], [-Math.PI * 0.28, 5.0], [Math.PI * 1.05, 5.0]] as const) round(a, 3.45, y, () => d.lantern(0.95, IRON, LIT));
  }
}
