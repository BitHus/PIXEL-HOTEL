// PEBBLE MITE (mine), rebuilt 24 Dec 2026 from the owner's sheet (Desktop/Bladen/pebble-mite.png): a brown boulder with a shy cream face under
// its rim, four stub legs and one violet crystal. All sizes are SHEET PIXELS (the figure is 385 px tall = 1 unit) and were fitted to the front,
// side and top outlines; compare again with art-src/mobs/sheetCompare.mjs after any change.
import type * as THREE from 'three';
import { cutNormal, mirrored, solidFaces, type Cut, type P3 } from './facets.ts';
import { anticipate, ease, fling, HULL, span, type MobBuilder, type Tint } from './mobKit.ts';

const PX = 1 / 385;
const SHELL: Tint = ['green', 'orchid', 0.5];
const LEG: Tint = ['walnut', 'white', 0.17];
/** Face and crystal carry their own soft light (glow layer): the player's lantern is mostly behind them, and they went grey.
 * Dimmed: the mine's own picture grading lifts bright things, at full strength they went white. */
const FACE: Tint = ['cream', 'white', 0.2];
const INK: Tint = ['oak', 'ink', 0.8];
const MID: Tint = [['sky', 'magenta', 0.2], 'orchid', 0.5];
const LIGHT: Tint = [MID, 'white', 0.24];
const DARK: Tint = ['plum', MID, 0.4];

const px = (cuts: readonly Cut[], grow = 0): Cut[] => mirrored(cuts).map(([a, e, d]) => [a, e, d * PX + grow] as const);

/** The boulder. The last cut is the slanted opening the face looks out of (it leans over the face like a hood). */
const SHELL_CUTS: readonly Cut[] = [
  [0, 90, 238], [0, -90, -36], [180, 7, 158], [180, -35, 73], [166, 45, 212], [90, 10, 165], [90, -30, 87], [90, 38, 206], [130, 10, 161], [130, 42, 202], [138, -30, 88],
  [52, 14, 170], [48, -30, 92], [36, 50, 217], [0, 48, 213], [0, -34.4, 15.4],
];
const FACE_CUTS: readonly Cut[] = [
  [0, 90, 160], [0, -90, -36], [180, 0, 10], [0, 0, 144], [35, 0, 137], [75, 0, 111], [0, 24, 178], [40, 30, 178], [80, 35, 165], [0, -30, 87], [45, -30, 84], [90, -20, 76],
];
/** Where the crystal's edges stand: left, front, right, back. At its foot (hidden in the shell) and at its shoulder. */
const CRYSTAL_Y = 195;
const FOOT: readonly P3[] = [[-60, 0, 0], [-4, 0, 54], [64, 0, 2], [0, 0, -55]];
const SHOULDER: readonly P3[] = [[-67, 104, 6], [-4, 95, 76], [68, 129, 8], [-2, 118, -47]];
const TIP: P3 = [0, 190, 49];

const EYE_X = 47;
const EYE_Y = 94;
const BODY_Y = 44;
/** How far the boulder comes down when the legs go in: onto the floor, or (hiding) a little into it. */
const DROP = 36 * PX;
const BURY = 66 * PX;

export const pebbleMite: MobBuilder = (k) => {
  const s = (p: P3): P3 => [p[0] * PX, p[1] * PX, p[2] * PX];
  const body = k.joint(k.pose, 'body', 0, BODY_Y * PX, 0);
  k.facets(body, solidFaces(px(SHELL_CUTS)), SHELL, 0, -BODY_Y * PX, 0, k.elite ? { hull: solidFaces(px(SHELL_CUTS, HULL)) } : {});

  const head = k.joint(body, 'head', 0, -BODY_Y * PX, 0);
  k.facets(head, solidFaces(px(FACE_CUTS)), FACE, 0, 0, 0, { layer: 'glow', dim: 0.6 });
  const eyes = k.joint(head, 'eyes', 0, EYE_Y * PX, 0);
  // Each eye lies on the cheek it sits on.
  const cheek = FACE_CUTS[4]!;
  const n = cutNormal(cheek);
  for (const side of [-1, 1]) k.lump(eyes, 21 * PX, 34 * PX, 10 * PX, INK, side * EYE_X * PX, 0, ((cheek[2] - EYE_X * n[0]) / n[2]) * PX, { n: 3.4, seg: [8, 6], rot: [0, (side * cheek[0] * Math.PI) / 180, 0], lid: 0 });
  k.tube(head, [-17, -9, 0, 9, 17].map((x) => [x * PX, (76 + (x * x) / 32) * PX, 144 * PX] as const), [3, 3, 3, 3, 3].map((r) => r * PX), INK, { sides: 5 });

  const crystal = k.joint(body, 'crystal', 0, (CRYSTAL_Y - BODY_Y) * PX, 0);
  const wall = (i: number): P3[] => [FOOT[i]!, FOOT[(i + 1) % 4]!, SHOULDER[(i + 1) % 4]!, SHOULDER[i]!].map(s);
  k.facets(crystal, [wall(0), wall(3)], MID, 0, 0, 0, { layer: 'glow', dim: 0.85 });
  k.facets(crystal, [wall(1), wall(2)], DARK, 0, 0, 0, { layer: 'glow', dim: 0.85 });
  k.facets(crystal, [0, 1, 2, 3].map((i) => [SHOULDER[i]!, SHOULDER[(i + 1) % 4]!, TIP].map(s)), LIGHT, 0, 0, 0, { layer: 'glow', dim: 0.85 });

  const legs: THREE.Group[] = [];
  for (const z of [65, -65])
    for (const x of z > 0 ? [-78, 78] : [-70, 70]) {
      const leg = k.joint(k.pose, `leg${x}${z}`, x * PX, BODY_Y * PX, z * PX);
      k.box(leg, 50 * PX, 41 * PX, 50 * PX, LEG, 0, -23.5 * PX, 0, { r: 8 * PX, taper: 1.22 });
      legs.push(leg);
    }
  return {
    height: 1, radius: 0.42, tell: 'orange',
    animate(p) {
      // A dead mite is a stone again: legs and face go in, only its crystal jumps off.
      const hide = p.death > 0 ? ease(p.death / 0.3) : ease(p.hidden);
      const out = 1 - hide;
      const w = anticipate(p.windup) * out;
      const run = p.t * 18;
      const step = p.move * out;
      // Short legs, quick trot: the diagonal pairs swing together.
      const bob = Math.abs(Math.sin(run)) * 0.035 * step;
      legs.forEach((leg, i) => {
        const beat = run + (i === 0 || i === 3 ? 0 : Math.PI);
        leg.rotation.x = Math.sin(beat) * 0.6 * step;
        leg.position.y += bob * 0.8 + Math.max(0, Math.cos(beat)) * 0.03 * step;
        leg.scale.setScalar(Math.max(0.001, out));
        leg.visible = hide < 0.99;
      });
      const breath = Math.sin(p.t * 2.6);
      body.scale.y = 1 + breath * 0.014 * out;
      body.position.y += bob - (p.death > 0 ? DROP : BURY) * hide + 0.02 * w + Math.sin(hide * Math.PI) * 0.06;
      body.rotation.z = Math.sin(run) * 0.075 * step + Math.sin(p.t * 47) * 0.06 * span(p.windup, 0, 0.35);
      body.rotation.x = 0.07 * step - 0.14 * w;
      // At rest it looks about, slowly.
      head.rotation.y = Math.sin(p.t * 0.9) * 0.07 * (1 - p.move) * out;
      head.position.z -= 0.29 * hide;
      head.visible = hide < 0.99;
      // A blink now and then; wide eyes while it runs.
      const b = (p.t * 0.31) % 1;
      eyes.scale.y = b < 0.045 ? Math.max(0.12, Math.abs(b / 0.0225 - 1)) : 1 + 0.12 * p.move;
      // As a stone only the tip of the crystal shows: the glint.
      crystal.position.y -= 0.2 * (p.death > 0 ? 0 : hide);
      crystal.rotation.z = -Math.sin(run - 0.7) * 0.05 * step;
      fling(crystal, p.death, 0.45, { x: 1.5, y: 1.5, z: 0.5 }, 0.12, { z: -5 });
    },
  };
};
