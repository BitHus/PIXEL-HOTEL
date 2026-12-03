// RETIRED (owner 3 Dec late, ROADMAP L11, FIXLIST O22 option C: NO HAIR): the game never calls these builders any more
// (figure.ts draws no hair). Kept only for the dev sheets / art-src/blocky/tris.ts and in case the owner brings hair back.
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
/** How far the hair shell may stand out of the head's sides under a hat (just clear of the skin, no flap). */
export const HAT_SHELL_SIDE = 0.008;
/** The shell: ONE rounded block round the back and both sides, from y(low) up to the cap (or under a hat's band).
 *  `front` = where its front face stands, as a share of hd (0 = the head's middle; the face stays clear). */
function shell(f: F, H: Ramp4, capped: boolean, low: number, front = 0.25, grow = 0.032, tone = 1, flare = 1, seg = 2): void {
  const { hw, hd, t, r, y } = dims(f);
  const band = f.hatBand;
  // r3: under a real hat the shell reaches up into the hat band and forward to the cheeks (sideburns), so the doll is
  // never bald under a brim; shaved styles (front <= 0.1) keep their short sides.
  if (capped && band !== null && front > 0.1) front = Math.max(front, 0.5);
  const z0 = -hd - grow;
  const z1 = hd * front;
  const top = capped ? (band !== null ? Math.min(t - 0.03, band + 0.03) : y(0.78)) : t - 0.03;
  // EAR FIX (owner 3 Dec): under a hat the shell's SIDES lie flush on the head (no side grow, no flare). A shell wider than
  // the head stuck out under the hat band as a flap beside the cheek; turned even a little (turntable, game camera, idle
  // head turn) the near flap showed big and rim-lit and the far one hid behind the head: one big "ear". The back keeps grow.
  const tucked = capped && band !== null;
  const side = tucked ? Math.min(grow, HAT_SHELL_SIDE) : grow;
  // Clothing r1: under a hat the shell is mostly hidden: one corner segment (48 triangles less, room for clothing detail).
  f.span('head', hw * 2 + side * 2, y(low), top, z1 - z0, H[tone]!, 0, (z0 + z1) / 2, { r: Math.min(r + side * 0.5, (z1 - z0) / 2 - 0.005), top: 0.04, bot: 0.05, s: capped ? 1 : seg, taperBot: tucked ? 1 : flare });
}
/** One chunky fringe block across the forehead, tipped to a side (`side` 1 = swept to the viewer's left). */
function fringe(f: F, H: Ramp4, drop = 0.22, side = 1, w = 1.5): void {
  const { hw, hd, y, s } = dims(f);
  f.box('head', hw * w, 0.11 * s, 0.09, H[1], -side * hw * 0.18, y(1 - drop), hd + 0.012, { r: 0.045, s: 1, rz: side * 0.14 });
  // r3: the small light tab tipped the other way is gone: on the face it read as a strange slanted eyebrow (owner 2 Dec).
}

/** Styles that show no fringe under a hat (shaved sides). */
const NO_HAT_FRINGE = new Set(['buzz', 'mohawk', 'tonsure']);
/** r3 UNDER A HAT: a chunky fringe peeking out under the hat's lower edge (f.hatBand) across the forehead, so a hat reads
 *  as a hat ON hair (Cubic Castles dolls), not a bald head. Long styles get a fuller, lower one. */
export function underHat(f: F, H: Ramp4, style: string): void {
  const band = f.hatBand;
  if (band === null || NO_HAT_FRINGE.has(style)) return;
  const { hw, hd, s, y } = dims(f);
  const full = style === 'long' || style === 'bob' || style === 'curly';
  const h = (full ? 0.15 : 0.125) * s;
  // Never higher than a normal fringe (crowns sit high: there the fringe stays on the brow, the shell fills up to the band).
  const top = Math.min(band + 0.025, y(0.86));
  f.box('head', hw * (full ? 1.94 : 1.8), h, 0.08, H[1], 0, top - h / 2, hd, { r: 0.045, s: 1, rx: 0.06 });
  // Critic r3: two darker locks below the band give it an uneven edge, so pale hair reads as hair, not a headband.
  for (const x of [-0.42, 0.3]) f.box('head', 0.1 * s, 0.07 * s, 0.07, H[2], x * hw, top - h - 0.02 * s, hd + 0.005, { r: 0.02, s: 0, taperBot: 0.6 });
}

/** r3 UNDER A CROWN (onHair hats: flower crown, circlet): the plain cap and fringe of the hair, without its crown extras
 *  (puffs, beads, spikes, buns would fight the ring and cost triangles). The style's side pieces are drawn by the style. */
export function hairUnderCrown(f: F, H: Ramp4, style: string): void {
  if (NO_HAT_FRINGE.has(style)) return;
  cap(f, H);
  fringe(f, H);
}

export const HAIR: Record<string, HairPart> = {
  short: (f, H, capped) => {
    // Clothing r1: the light knob on top is gone (it read as a beret button on the default doll).
    shell(f, H, capped, 0.42);
    if (capped) return;
    cap(f, H);
    fringe(f, H);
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
    // CLOTHING r1: the fall is two thick locks with round tapering tips (one flat board read as a sign on the back).
    for (const sx of [-1, 1]) f.span('head', hw + 0.02, y(0) - 0.24 + (sx > 0 ? 0.03 : 0), y(0.5), 0.15, H[sx > 0 ? 1 : 2], sx * (hw / 2 + 0.008), -hd - 0.03, { r: 0.07, top: 0.05, bot: 0.09, s: 1, taperBot: 0.72 });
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
    for (const sx of [-1, 1]) f.box('head', hw * 0.95, 0.1, 0.08, H[1], sx * hw * 0.47, t - 0.2 * f.P.headH, hd + 0.01, { r: 0.04, flat: true, rz: -sx * 0.22 });
  },
  bob: (f, H, capped) => {
    const { hw, hd, y } = dims(f);
    // A round bell flaring out at the jaw and a straight thick fringe.
    shell(f, H, capped, 0.1, 0.55, 0.05, 1, 1.06);
    if (capped) return;
    cap(f, H, 0.24, 0.05, 0.05);
    f.box('head', hw * 1.86, 0.12, 0.09, H[1], 0, y(0.79), hd + 0.02, { r: 0.045, s: 1 });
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
    // CLOTHING r1 (ultra rare): two gold pins crossed through the bun, each with a glowing bead.
    for (const sx of [-1, 1]) {
      f.box('head', 0.36, 0.022, 0.022, 'gold', 0, t + 0.16, -0.04, { s: 0, rz: sx * 0.42, kind: 'metal' });
      f.ball('head', 0.028, 'cyan', sx * 0.165, t + 0.16 + sx * 0.074, -0.04, 1, 1, 1, 1, { kind: 'glow' });
    }
  },
  crown_braid: (f, H, capped) => {
    const { hw, hd, t } = dims(f);
    shell(f, H, capped, 0.36, 0.2, 0.034);
    if (capped) return;
    cap(f, H, 0.19, 0.034, 0.04);
    fringe(f, H, 0.2, 1, 1.7);
    // CLOTHING r1 (legendary): a plaited crown: one thick round band of hair laid round the top of the head with darker
    // diagonal plait strokes on it (separate lumps read as confetti), three glowing gold pins and a white flower.
    const k = f.P.headW / 0.66;
    const { r } = dims(f);
    const y0 = t - 0.075;
    f.span('head', hw * 2 + 0.07, y0 - 0.05, y0 + 0.05, hd * 2 + 0.07, H[0], 0, 0, { r: r + 0.035, top: 0.03, bot: 0.03, s: 2 });
    // Plait strokes: [x, z, face yaw] on the band's front, sides and back.
    const sides: [number, number, number][] = [];
    for (const u of [-0.6, 0, 0.6]) sides.push([u * hw, hd + 0.036, 0], [-u * hw, -hd - 0.036, Math.PI]);
    for (const u of [-0.35, 0.35]) sides.push([hw + 0.036, u * hd, Math.PI / 2], [-hw - 0.036, -u * hd, -Math.PI / 2]);
    for (const [x, z, ry] of sides) f.box('head', 0.12 * k, 0.045, 0.012, H[2], x, y0, z, { s: 0, ry, rz: 0.75 });
    for (const x of [0.3, -0.3]) f.ball('head', 0.03 * k, 'butter', x * hw, y0, hd + 0.045, 1, 1, 0.7, 1, { kind: 'glow' });
    f.ball('head', 0.03 * k, 'butter', 0, y0, -hd - 0.045, 1, 1, 0.7, 1, { kind: 'glow' });
    f.ball('head', 0.06 * k, 'white', -hw * 0.75, t + 0.02, hd * 0.85, 1, 1, 0.8, 1);
    f.ball('head', 0.026 * k, 'gold', -hw * 0.75, t + 0.03, hd * 0.85 + 0.045, 1, 1, 1, 1, { kind: 'metal' });
  },
  // ---- r3 new styles (free in clothing.json) ----
  pigtails: (f, H, capped) => {
    const { hw, y } = dims(f);
    shell(f, H, capped, 0.4, 0.2);
    // Two fat tails sticking out high at the sides, each on a red tie: the doll's happiest silhouette.
    for (const sx of [-1, 1]) {
      f.ball('head', 0.06, 'crimson', sx * (hw + 0.04), y(0.64), 0, 0.8, 1, 1, 1);
      f.box('head', 0.18, 0.3, 0.17, H[1], sx * (hw + 0.14), y(0.5), 0, { r: 0.08, s: 1, rz: sx * 0.85, taperBot: 0.7 });
    }
    if (capped) return;
    cap(f, H, 0.2);
    fringe(f, H, 0.22, -1);
  },
  bowl: (f, H, capped) => {
    const { hw, hd, y } = dims(f);
    // A round bowl cut: one helmet of hair level all round, a straight blunt fringe just over the eyes.
    shell(f, H, capped, 0.5, 0.45, 0.05);
    if (capped) return;
    cap(f, H, 0.3, 0.05, 0.05);
    f.box('head', hw * 2.02, 0.1, 0.1, H[1], 0, y(0.7), hd + 0.015, { r: 0.045, s: 1 });
    f.box('head', hw * 1.4, 0.03, 0.04, H[0], -hw * 0.1, y(0.93), hd * 0.6, { r: 0.015, s: 0, rx: -0.6 });
  },
  fluffy: (f, H, capped) => {
    const { hw, hd, t, y } = dims(f);
    // One big round cloud of hair round the whole head (bigger than the head), a soft fringe line under it.
    shell(f, H, capped, 0.3, 0.3, 0.06, 1, 1.04);
    if (capped) return;
    const k = f.P.headW / 0.66;
    f.ball('head', hw + 0.15 * k, H[1], 0, t - 0.04, -0.06, 1, 0.7, (hd + 0.12) / (hw + 0.15 * k), 3);
    f.box('head', hw * 1.7, 0.09, 0.08, H[1], 0, y(0.8), hd + 0.01, { r: 0.04, s: 1 });
    f.ball('head', 0.09 * k, H[0], -hw * 0.4, t + 0.1, hd * 0.2, 1, 0.7, 1, 1);
  },
  side_swept: (f, H, capped) => {
    const { hw, hd, t, y } = dims(f);
    shell(f, H, capped, 0.4, 0.3);
    if (capped) return;
    cap(f, H, 0.18, 0.04, 0.06);
    // One big swoop over the brow from the parting (viewer's right) down to the other temple, and a lifted wave on top.
    f.box('head', hw * 1.75, 0.15, 0.11, H[1], -hw * 0.16, y(0.8), hd + 0.015, { r: 0.055, s: 1, rz: 0.24 });
    f.box('head', 0.12, 0.1, hd * 1.4, H[1], hw * 0.42, t + 0.035, 0, { r: 0.045, s: 1, rz: -0.3 });
  },
  // 3D role-only (roles3d.ts): a thick ring of hair round a bare crown.
  tonsure: (f, H) => {
    const { hw, hd, y } = dims(f);
    shell(f, H, true, 0.3, 0.3, 0.04);
    f.box('head', hw * 1.5, 0.07, 0.06, H[1], 0, y(0.74), hd + 0.01, { r: 0.028, s: 1 });
  },
};
