// Blocky hair, r2 (DOLL POLISH 2 Dec): every style is a few CHUNKY rounded blocks that hug the head, so the silhouette reads
// as a cute doll at 24 to 40 px. The base is a SHELL (one rounded block round the back and both sides, its front edge
// behind the cheeks, so it never sticks out like a flap or a headphone), a CAP over the crown and one chunky fringe; each
// style adds one or two big shapes (a bell, a fall, a tail, a bun, puffs, spikes). Under a hat (`capped`) the cap and the
// tall pieces are left out and the shell stops under the hat's band. Ids are clothing.json's (plus the role-only tonsure).
// Coordinates come from the head box: hw/hd = half width/depth, t = the top of the head, y(q) = a share q of the head height.
import type { Ramp4 } from '../look3d.ts';
import type { BlockyBuilder } from './builder.ts';
import { HEAD_BOTTOM } from './proportions.ts';

type F = BlockyBuilder;
type HairPart = (f: F, H: Ramp4, capped: boolean) => void;

function dims(f: F): { hw: number; hd: number; t: number; r: number; y: (q: number) => number; s: number } {
  const P = f.P;
  return { hw: P.headW / 2, hd: P.headD / 2, t: HEAD_BOTTOM + P.headH, r: P.headR, y: (q) => HEAD_BOTTOM + q * P.headH, s: P.headW / 0.66 };
}

/** The cap over the crown: round on top, a crisp lower edge on the forehead (down = share of the head height). */
function cap(f: F, H: Ramp4, down = 0.2, grow = 0.034, lift = 0.045, tone = 1): void {
  const { hw, hd, t, r, y } = dims(f);
  f.span('head', hw * 2 + grow * 2, y(1 - down), t + lift, hd * 2 + grow * 2, H[tone]!, 0, 0, { r: r + grow * 0.6, top: r * 0.85 + grow * 0.4, bot: 0.03, s: 2 });
}
/** The shell: ONE rounded block round the back and both sides, from y(low) up to the cap (or under a hat's band).
 *  `front` = where its front face stands, as a share of hd (0 = the head's middle; the face stays clear). */
function shell(f: F, H: Ramp4, capped: boolean, low: number, front = 0.25, grow = 0.032, tone = 1, flare = 1, seg = 2): void {
  const { hw, hd, t, r, y } = dims(f);
  const z0 = -hd - grow;
  const z1 = hd * front;
  const top = capped ? y(0.78) : t - 0.03;
  f.span('head', hw * 2 + grow * 2, y(low), top, z1 - z0, H[tone]!, 0, (z0 + z1) / 2, { r: Math.min(r + grow * 0.5, (z1 - z0) / 2 - 0.005), top: 0.04, bot: 0.05, s: seg, taperBot: flare });
}
/** One chunky fringe block across the forehead, tipped to a side (`side` 1 = swept to the viewer's left). */
function fringe(f: F, H: Ramp4, drop = 0.22, side = 1, w = 1.5): void {
  const { hw, hd, y, s } = dims(f);
  f.box('head', hw * w, 0.11 * s, 0.09, H[1], -side * hw * 0.18, y(1 - drop), hd + 0.012, { r: 0.045, s: 1, rz: side * 0.14 });
  f.box('head', hw * 0.55, 0.075 * s, 0.075, H[0], side * hw * 0.55, y(1 - drop + 0.03), hd + 0.004, { r: 0.034, flat: true, rz: -side * 0.32 });
}

export const HAIR: Record<string, HairPart> = {
  short: (f, H, capped) => {
    const { hw, t } = dims(f);
    shell(f, H, capped, 0.42);
    if (capped) return;
    cap(f, H);
    fringe(f, H);
    f.box('head', 0.13, 0.08, 0.14, H[0], hw * 0.2, t + 0.05, -0.03, { r: 0.04, s: 1, rz: -0.3 });
  },
  buzz: (f, H, capped) => {
    const dark: Ramp4 = [H[2], H[2], H[3], H[3]];
    shell(f, dark, capped, 0.5, 0.1, 0.012, 1, 1, 1);
    if (!capped) cap(f, dark, 0.16, 0.012, 0.016);
  },
  long: (f, H, capped) => {
    const { hw, hd, y } = dims(f);
    // One shell round the head down to the jaw that reaches forward to the cheeks, and a long chunky fall down the back.
    shell(f, H, capped, 0.02, 0.5, 0.04);
    f.span('head', hw * 2 + 0.06, y(0) - 0.24, y(0.5), 0.16, H[1], 0, -hd - 0.03, { r: 0.07, top: 0.05, bot: 0.07, s: 1, taperBot: 0.9 });
    if (capped) return;
    cap(f, H, 0.2, 0.04);
    fringe(f, H);
  },
  ponytail: (f, H, capped) => {
    const { hd, y } = dims(f);
    shell(f, H, capped, 0.4);
    // A red tie and one fat tail that swings down the back.
    f.ball('head', 0.07, 'crimson', 0, y(0.68), -hd - 0.05, 1, 1, 0.85, 1);
    f.box('head', 0.19, 0.3, 0.16, H[1], 0, y(0.42), -hd - 0.12, { r: 0.075, s: 1, rx: 0.42, taperBot: 0.7 });
    if (capped) return;
    cap(f, H);
    fringe(f, H, 0.21);
  },
  braids: (f, H, capped) => {
    const { hw, hd, t, y } = dims(f);
    shell(f, H, capped, 0.4, 0.15);
    for (const sx of [-1, 1]) {
      // Two fat plaits per side, then a red tie.
      for (let i = 0; i < 2; i++) f.box('head', 0.13 - i * 0.015, 0.13, 0.13 - i * 0.015, H[i ? 2 : 1], sx * (hw + 0.035 - i * 0.012), y(0.3 - i * 0.24), hd * 0.15, { r: 0.05, flat: true, rz: i ? 0.2 * sx : -0.2 * sx });
      f.ball('head', 0.05, 'crimson', sx * (hw + 0.022), y(0.3 - 0.24) - 0.085, hd * 0.15, 1, 0.6, 1, 1);
    }
    if (capped) return;
    cap(f, H);
    // A middle parting: two chunky halves.
    for (const sx of [-1, 1]) f.box('head', hw * 0.95, 0.1, 0.08, H[1], sx * hw * 0.47, t - 0.2 * f.P.headH, hd + 0.01, { r: 0.04, s: 1, rz: -sx * 0.22 });
  },
  bob: (f, H, capped) => {
    const { hw, hd, y } = dims(f);
    // A round bell flaring out at the jaw and a straight thick fringe.
    shell(f, H, capped, 0.1, 0.55, 0.05, 1, 1.06);
    if (capped) return;
    cap(f, H, 0.24, 0.05, 0.05);
    f.box('head', hw * 1.86, 0.12, 0.09, H[1], 0, y(0.79), hd + 0.02, { r: 0.045, s: 1 });
    f.box('head', hw * 0.5, 0.03, 0.02, H[0], -hw * 0.45, y(0.86), hd + 0.07, { s: 0, rz: 0.1 });
  },
  curly: (f, H, capped) => {
    const { hw, hd, t, y } = dims(f);
    shell(f, H, capped, 0.32, 0.25, 0.045);
    // Two big puffs low at the sides (hugging the shell).
    for (const sx of [-1, 1]) f.ball('head', 0.1, H[2], sx * (hw + 0.03), y(0.42), -hd * 0.25, 0.8, 1, 1.2, 2);
    if (capped) return;
    cap(f, H, 0.18, 0.04, 0.04);
    // A cloud of five fat puffs on the crown. [x (of hw), y above the top, z (of hd), radius, tone]
    const puffs: [number, number, number, number, number][] = [
      [-0.58, 0, 0.62, 0.12, 1], [0.32, 0.01, 0.7, 0.115, 0], [-0.25, 0.06, -0.2, 0.14, 1], [0.6, 0.03, -0.1, 0.13, 1], [0, 0.0, -0.8, 0.12, 2],
    ];
    for (const [x, dy, z, r, tone] of puffs) f.ball('head', r * f.P.headW / 0.66, H[tone]!, x * hw, t + dy - 0.01, z * hd, 1, 0.86, 1, 2);
  },
  mohawk: (f, H, capped) => {
    const { hd, t } = dims(f);
    const shaved: Ramp4 = [H[3], H[3], H[3], H[3]];
    shell(f, shaved, capped, 0.55, 0.05, 0.008);
    if (capped) return;
    cap(f, shaved, 0.14, 0.008, 0.01);
    // Three fat blades from the forehead to the nape: [z, base lift, height, tilt]
    const crest: [number, number, number, number][] = [[hd * 0.55, -0.01, 0.17, 0.4], [0, 0.02, 0.23, -0.05], [-hd * 0.6, 0, 0.19, -0.5]];
    crest.forEach(([z, y, h, rx], i) => f.box('head', 0.12, h, 0.2, H[i % 2 ? 0 : 1], 0, t + y + h * 0.25, z, { r: 0.05, s: 1, rx, taperTop: 0.55 }));
  },
  spiky: (f, H, capped) => {
    const { hw, hd, t } = dims(f);
    shell(f, H, capped, 0.42);
    if (capped) return;
    cap(f, H, 0.2);
    // Five fat spikes on the crown, leaning out; one spike over the brow. [x (of hw), z (of hd), tilt x, tilt z, tone]
    const top: [number, number, number, number, number][] = [
      [0, 0.1, -0.1, 0, 0], [-0.62, 0.2, 0.05, 0.6, 1], [0.62, 0.15, 0.05, -0.6, 1], [-0.3, -0.6, -0.65, 0.3, 1], [0.32, -0.62, -0.65, -0.3, 0],
    ];
    const k = f.P.headW / 0.66;
    for (const [x, z, rx, rz, tone] of top) f.spike('head', 0.24 * k, 0.21 * k, 0.22 * k, H[tone]!, x * hw, t - 0.005, z * hd, { rx, rz });
    f.spike('head', 0.2 * k, 0.14 * k, 0.08, H[1], -hw * 0.25, t - 0.03, hd * 0.78, { rx: 0.95, rz: 0.25 });
  },
  top_knot: (f, H, capped) => {
    const { t } = dims(f);
    shell(f, H, capped, 0.45, 0.15, 0.025);
    if (capped) return;
    cap(f, H, 0.17, 0.026, 0.03);
    // A big round bun on a red band.
    f.box('head', 0.15, 0.04, 0.15, 'crimson', 0, t + 0.05, -0.04, { r: 0.018, s: 1 });
    f.ball('head', 0.13 * f.P.headW / 0.66, H[1], 0, t + 0.15, -0.04, 1, 0.88, 1, 2);
  },
  crown_braid: (f, H, capped) => {
    const { hw, hd, t } = dims(f);
    shell(f, H, capped, 0.36, 0.2, 0.034);
    if (capped) return;
    cap(f, H, 0.19, 0.034, 0.04);
    for (const sx of [-1, 1]) f.box('head', hw * 0.9, 0.08, 0.07, H[1], sx * hw * 0.46, t - 0.19 * f.P.headH, hd + 0.008, { r: 0.03, flat: true, rz: -sx * 0.25 });
    // The braid: six fat plaited beads round the crown, and a little white flower.
    const n = 6;
    const sq = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / n;
      f.box('head', 0.22, 0.1, 0.1, H[i % 2 ? 0 : 1], sq(Math.sin(a)) * (hw - 0.01), t - 0.01, sq(Math.cos(a)) * (hd - 0.01), { r: 0.045, flat: true, ry: a });
    }
    f.ball('head', 0.065, 'white', hw * 0.7, t + 0.04, hd * 0.82, 1, 1, 0.8, 1);
    f.ball('head', 0.028, 'gold', hw * 0.72, t + 0.045, hd * 0.82 + 0.05, 1, 1, 1, 1);
  },
  // 3D role-only (roles3d.ts): a thick ring of hair round a bare crown.
  tonsure: (f, H) => {
    const { hw, hd, y } = dims(f);
    shell(f, H, true, 0.3, 0.3, 0.04);
    f.box('head', hw * 1.5, 0.07, 0.06, H[1], 0, y(0.74), hd + 0.01, { r: 0.028, s: 1 });
  },
};
