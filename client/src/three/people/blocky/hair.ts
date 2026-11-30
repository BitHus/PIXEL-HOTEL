// Blocky hair: a few chunky rounded pieces per clothing id (plus the role-only tonsure). A style is a base (cap, back,
// sides) plus its own tufts. Under a hat (`capped`) the cap and tall pieces are left out; what hangs below stays.
// Coordinates come from the head box: hw/hd = half width/depth, t = the top of the head, k = height scale.
import type { Ramp4 } from '../look3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { HEAD_BOTTOM } from './proportions.ts';

type F = BlockyBuilder;
type HairPart = (f: F, H: Ramp4, capped: boolean) => void;

function dims(f: F): { hw: number; hd: number; t: number; r: number; k: number } {
  const P = f.P;
  return { hw: P.headW / 2, hd: P.headD / 2, t: HEAD_BOTTOM + P.headH, r: P.headR, k: P.headH / 0.5 };
}

/** The cap over the crown: round on top, a crisp lower edge above the brows. `down` = how far it reaches from the top. */
function cap(f: F, H: Ramp4, down = 0.115, grow = 0.032, lift = 0.045): void {
  const { hw, hd, t, r, k } = dims(f);
  f.span('head', hw * 2 + grow * 2, t - down * k, t + lift, hd * 2 + grow * 2, H[1], 0, 0, { r: r + grow * 0.6, top: r * 0.82, bot: 0.028, s: 2 });
}
/** The hair over the back of the head, from `low` (head bone y) up into the cap. */
function back(f: F, H: Ramp4, low: number, grow = 0.028, tone = 1): void {
  const { hw, hd, t, r, k } = dims(f);
  f.span('head', hw * 2 + grow * 2 - 0.006, low * k, t - 0.075 * k, hd + 0.02, H[tone]!, 0, -hd / 2 - grow + 0.008, { r: Math.min(r, 0.13), top: 0.05, bot: 0.09, s: 1 });
}
/** Two flat side pieces in front of the ears, down to `low`. */
function sides(f: F, H: Ramp4, low: number, thick = 0.055, depth = 0.17, z = 0.03): void {
  const { hw, t, k } = dims(f);
  for (const sx of [-1, 1]) f.span('head', thick, low * k, t - 0.09 * k, depth, H[1], sx * (hw + 0.006), z, { r: 0.022, flat: true });
}
/** A swept fringe: a big lock to one side and a small one to the other, in two tones. */
function fringe(f: F, H: Ramp4, drop = 0): void {
  const { hw, hd, t, k } = dims(f);
  f.box('head', hw * 1.25, 0.095, 0.075, H[1], -hw * 0.34, t - (0.095 + drop) * k, hd + 0.002, { r: 0.037, s: 1, rz: 0.2, ry: -0.08 });
  f.box('head', hw * 0.66, 0.08, 0.07, H[0], hw * 0.52, t - (0.075 + drop) * k, hd - 0.002, { r: 0.034, s: 1, rz: -0.3, ry: 0.14 });
}

export const HAIR: Record<string, HairPart> = {
  short: (f, H, capped) => {
    const { hw, t } = dims(f);
    back(f, H, 0.15);
    sides(f, H, 0.24);
    if (capped) return;
    cap(f, H);
    fringe(f, H);
    f.box('head', 0.1, 0.07, 0.12, H[0], hw * 0.2, t + 0.045, -0.02, { r: 0.034, s: 1, rz: -0.3 });
  },
  buzz: (f, H, capped) => {
    back(f, H, 0.22, 0.011, 2);
    if (!capped) cap(f, [H[2], H[2], H[3], H[3]], 0.11, 0.011, 0.015);
  },
  long: (f, H, capped) => {
    const { hw, hd } = dims(f);
    // A long fall down the back to the shoulder blades, standing off the shoulders, and two locks framing the face.
    f.span('head', hw * 2 + 0.1, -0.19, 0.34, 0.14, H[1], 0, -hd - 0.012, { r: 0.068, top: 0.06, bot: 0.065, s: 1, taperBot: 0.88 });
    f.span('head', hw * 2 + 0.03, -0.225, -0.12, 0.09, H[2], 0, -hd - 0.025, { r: 0.045, s: 1 });
    back(f, H, 0.2, 0.034);
    for (const sx of [-1, 1]) f.span('head', 0.085, -0.045, 0.37, 0.2, H[1], sx * (hw + 0.014), 0.02, { r: 0.036, flat: true, taperBot: 0.8 });
    if (capped) return;
    cap(f, H, 0.12);
    fringe(f, H);
  },
  ponytail: (f, H, capped) => {
    const { hd, t, k } = dims(f);
    back(f, H, 0.2);
    sides(f, H, 0.26, 0.045, 0.13);
    f.ball('head', 0.062, 'crimson', 0, t - 0.14 * k, -hd - 0.045, 1, 1, 0.85, 1);
    f.box('head', 0.17, 0.25, 0.14, H[1], 0, t - 0.23 * k, -hd - 0.12, { r: 0.062, s: 1, rx: 0.5 });
    f.box('head', 0.12, 0.18, 0.1, H[2], 0, t - 0.42 * k, -hd - 0.14, { r: 0.048, s: 1, rx: -0.2 });
    if (capped) return;
    cap(f, H);
    fringe(f, H, 0.005);
  },
  braids: (f, H, capped) => {
    const { hw, hd, t, k } = dims(f);
    back(f, H, 0.17);
    for (const sx of [-1, 1]) {
      if (!capped) f.span('head', 0.06, 0.2 * k, t - 0.09 * k, 0.15, H[1], sx * (hw + 0.004), 0.02, { r: 0.022, flat: true });
      for (let i = 0; i < 3; i++) f.box('head', 0.12 - i * 0.016, 0.108, 0.12 - i * 0.016, H[i % 2 ? 2 : 1], sx * (hw + 0.028 - i * 0.01), (0.15 - i * 0.092) * k, 0.06 + i * 0.016, { r: 0.045, flat: true, rz: i % 2 ? 0.24 : -0.24 });
      f.box('head', 0.075, 0.036, 0.075, 'crimson', sx * (hw + 0.004), -0.108 * k, 0.096, { r: 0.02, flat: true });
    }
    if (capped) return;
    cap(f, H);
    // A middle parting.
    for (const sx of [-1, 1]) f.box('head', hw * 0.95, 0.085, 0.07, H[1], sx * hw * 0.48, t - 0.1 * k, hd + 0.004, { r: 0.034, s: 1, rz: -sx * 0.3 });
  },
  bob: (f, H, capped) => {
    const { hw, hd, t, k } = dims(f);
    // A bell: thick sides and back that flare out toward the jaw, and a straight fringe.
    f.span('head', hw * 2 + 0.085, 0.045 * k, t - 0.08, hd + 0.06, H[1], 0, -hd / 2 - 0.028, { r: 0.12, top: 0.05, bot: 0.05, s: 2, taperTop: 0.93, taperBot: 1.06 });
    for (const sx of [-1, 1]) f.span('head', 0.105, 0.05 * k, t - 0.07, 0.26, H[1], sx * (hw + 0.012), 0.035, { r: 0.048, top: 0.03, bot: 0.045, s: 1, taperBot: 1.1 });
    if (capped) return;
    cap(f, H, 0.12, 0.045, 0.055);
    f.box('head', hw * 1.72, 0.09, 0.075, H[1], 0, t - 0.1 * k, hd + 0.006, { r: 0.03, s: 1 });
    f.box('head', 0.15, 0.022, 0.02, H[0], -hw * 0.4, t - 0.045, hd + 0.046, { s: 0, rz: 0.15 });
  },
  curly: (f, H, capped) => {
    const { hw, hd, t, k } = dims(f);
    back(f, H, 0.16, 0.03);
    // Round puffs: a few along the sides and back, then a cluster on top. [x (of hw), y, z, radius, tone]
    const low: [number, number, number, number, number][] = [
      [-1, 0.25, 0.08, 0.075, 1], [1, 0.25, 0.08, 0.075, 1], [-0.96, 0.17, -0.12, 0.08, 2], [0.96, 0.17, -0.12, 0.08, 2],
      [-0.42, 0.15, -hd - 0.015, 0.085, 2], [0.42, 0.17, -hd - 0.015, 0.085, 1],
    ];
    // (The low ones are half hidden: eight faces are enough.)
    for (const [x, y, z, r, tone] of low) f.ball('head', r * 1.08, H[tone]!, x * (hw + 0.012), y * k, z, 1, 1, 1, 1);
    if (capped) return;
    cap(f, H, 0.1, 0.028, 0.035);
    // [x (of hw), y above the top, z (of hd), radius, tone]
    const high: [number, number, number, number, number][] = [
      [-0.72, 0, 0.62, 0.09, 1], [-0.12, 0.022, 0.86, 0.087, 0], [0.5, -0.004, 0.76, 0.092, 1], [-0.9, 0.005, -0.1, 0.095, 1],
      [0.92, -0.006, -0.02, 0.092, 1], [-0.34, 0.066, -0.08, 0.108, 1], [0.4, 0.06, -0.28, 0.102, 0], [0, 0.02, -0.85, 0.095, 1],
    ];
    for (const [x, y, z, r, tone] of high) f.ball('head', r, H[tone]!, x * hw, t + y - 0.015, z * hd, 1, 0.88, 1, 2);
  },
  mohawk: (f, H, capped) => {
    const { hd, t } = dims(f);
    const shaved: Ramp4 = [H[3], H[3], H[3], H[3]];
    back(f, shaved, 0.26, 0.007);
    if (capped) return;
    cap(f, shaved, 0.09, 0.007, 0.008);
    // A crest of chunky blades from the forehead to the nape: [z, base lift, height, tilt]
    const crest: [number, number, number, number][] = [
      [hd * 0.74, -0.015, 0.14, 0.45], [hd * 0.36, 0.016, 0.2, 0.18], [-hd * 0.06, 0.024, 0.2, -0.08], [-hd * 0.5, 0.012, 0.17, -0.4], [-hd * 0.92, -0.07, 0.13, -0.85],
    ];
    crest.forEach(([z, y, h, rx], i) => f.box('head', 0.1, h, 0.13, H[i % 2 ? 0 : 1], 0, t + y + h * 0.25, z, { r: 0.045, s: 1, rx, taperTop: 0.55 }));
  },
  spiky: (f, H, capped) => {
    const { hw, hd, t, k } = dims(f);
    back(f, H, 0.17);
    sides(f, H, 0.26, 0.05, 0.14);
    for (const [x, y, rx, rz] of [[-0.45, 0.2, -2.35, -0.3], [0.45, 0.2, -2.35, 0.3], [0, 0.31, -2.05, 0]] as const) f.spike('head', 0.17, 0.18, 0.13, H[2], x * hw, y * k, -hd - 0.02, { rx, rz });
    if (capped) return;
    cap(f, H, 0.11);
    // [x (of hw), y above the top, z (of hd), tilt x, tilt z, tone]
    const top: [number, number, number, number, number, number][] = [
      [0, 0.03, 0.2, -0.05, 0, 0], [-0.55, 0.0, 0.5, 0.05, 0.62, 1], [0.55, 0.0, 0.46, 0.05, -0.62, 1], [-0.25, 0.025, -0.35, -0.55, 0.28, 1],
      [0.3, 0.02, -0.45, -0.6, -0.34, 0], [0, -0.01, -0.95, -1.15, 0, 1], [-0.34, -0.005, 0.86, 0.9, 0.38, 1], [0.24, 0.0, 0.88, 0.85, -0.26, 0],
    ];
    for (const [x, y, z, rx, rz, tone] of top) f.spike('head', 0.2, 0.19, 0.17, H[tone]!, x * hw, t + y, z * hd, { rx, rz });
    for (const [x, rz] of [[-0.62, 2.65], [0.05, 2.95], [0.58, -2.75]] as const) f.spike('head', 0.14, 0.11, 0.06, H[1], x * hw, t - 0.085 * k, hd + 0.008, { rz });
  },
  top_knot: (f, H, capped) => {
    const { t } = dims(f);
    back(f, H, 0.22, 0.02);
    sides(f, H, 0.25, 0.04, 0.1, -0.02);
    if (capped) return;
    cap(f, H, 0.1, 0.022, 0.028);
    f.box('head', 0.13, 0.034, 0.13, 'crimson', 0, t + 0.036, -0.045, { r: 0.016, s: 1 });
    f.ball('head', 0.105, H[1], 0, t + 0.12, -0.05, 1, 0.9, 1, 3);
    f.box('head', 0.05, 0.11, 0.04, H[0], 0.03, t + 0.19, -0.06, { r: 0.018, s: 1, rz: -0.6 });
  },
  crown_braid: (f, H, capped) => {
    const { hw, hd, t, k } = dims(f);
    f.span('head', hw * 1.8, -0.09, 0.22, 0.11, H[2], 0, -hd - 0.002, { r: 0.045, flat: true, taperBot: 0.78 });
    back(f, H, 0.2, 0.03);
    if (capped) return sides(f, H, 0.12, 0.06, 0.15);
    cap(f, H, 0.115, 0.03, 0.042);
    for (const sx of [-1, 1]) f.box('head', hw * 0.9, 0.065, 0.06, H[1], sx * hw * 0.46, t - 0.108 * k, hd + 0.004, { r: 0.024, flat: true, rz: -sx * 0.3 });
    // The braid: plaited beads all round, and a little white flower.
    const n = 9;
    const sq = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / n;
      f.box('head', 0.145, 0.08, 0.1, H[i % 2 ? 0 : 1], sq(Math.sin(a)) * (hw + 0.002), t - 0.01, sq(Math.cos(a)) * (hd + 0.002), { r: 0.036, flat: true, ry: a, rz: i % 2 ? 0.28 : -0.28 });
    }
    f.ball('head', 0.052, 'white', hw * 0.72, t + 0.025, hd * 0.84, 1, 1, 0.8, 1);
    f.ball('head', 0.022, 'gold', hw * 0.74, t + 0.03, hd * 0.84 + 0.042, 1, 1, 1, 1);
  },
  // 3D role-only (roles3d.ts): a ring of hair round a bare crown.
  tonsure: (f, H) => {
    const { hw, hd, t, k } = dims(f);
    f.span('head', hw * 2 + 0.045, 0.17 * k, t - 0.12 * k, hd + 0.04, H[1], 0, -hd / 2 - 0.018, { r: 0.12, top: 0.035, bot: 0.07, s: 2 });
    for (const sx of [-1, 1]) f.span('head', 0.07, 0.22 * k, t - 0.115 * k, 0.24, H[1], sx * (hw + 0.004), 0.06, { r: 0.03, s: 1 });
    f.box('head', hw * 1.4, 0.052, 0.045, H[1], 0, t - 0.1 * k, hd - 0.004, { r: 0.022, s: 1 });
  },
};
