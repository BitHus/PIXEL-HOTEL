// PEBBLE MITE (mine), rebuilt 24 Dec 2026 from the owner's sheet (Desktop/Bladen/pebble-mite.png): a brown boulder with a shy cream face under
// its rim, four stub legs and one violet crystal. All sizes are SHEET PIXELS (the figure is 385 px tall = 1 unit) and were fitted to the front,
// side and top outlines (art-src/mobs/sheetCompare.mjs). On purpose NOT as the sheet (design critique 24 Dec): a larger, smooth face, longer feet, the
// crystal in a broken hollow of the rock instead of on a flat top.
import type * as THREE from 'three';
import { mirrored, solidFaces, type Cut, type P3 } from './facets.ts';
import { anticipate, ease, fling, HULL, span, type MobBuilder, type Tint } from './mobKit.ts';

const PX = 1 / 385;
const SHELL: Tint = ['green', 'orchid', 0.5];
/** The upper faces: lighter, so the stone it hides as stays apart from a dark floor. */
const SHELL_TOP: Tint = [[SHELL, 'sand', 0.14], 'white', 0.05];
const LEG: Tint = ['walnut', 'white', 0.24];
/** Face and crystal carry their own soft light (glow layer): the player's lantern is mostly behind them, and they went grey.
 * Dimmed: the mine's own picture grading lifts bright things, at full strength they went white. */
const FACE: Tint = ['white', 'skin', 0.8];
const FACE_DIM = 0.58;
const INK: Tint = ['outline', 'ink', 0.6];
const MID: Tint = 'violet';
const LIGHT: Tint = [MID, 'white', 0.2];
const DARK: Tint = [MID, 'plum', 0.5];
/** The hollow the crystal grows out of: rock with violet light on it. */
const HOLLOW: Tint = [SHELL, MID, 0.4];

const px = (cuts: readonly Cut[], grow = 0): Cut[] => mirrored(cuts).map(([a, e, d]) => [a, e, d * PX + grow] as const);

/** The boulder: first the top (it becomes the hollow), last the slanted opening the face looks out of (it leans over the face like a hood). */
const SHELL_CUTS: readonly Cut[] = [
  [0, 90, 234], [0, -90, -36], [180, 7, 158], [180, -35, 73], [166, 45, 212], [90, 10, 165], [90, -30, 87], [90, 38, 206], [130, 10, 161], [130, 42, 202], [138, -30, 88],
  [52, 14, 170], [48, -30, 92], [36, 50, 217], [0, 48, 213], [90, -56, 32], [180, -56, 27], [134, -56, 31], [50, -56, 33], [0, -34.4, 0],
];
/** The boulder's faces with the top opened: a chipped rim, then a hollow that slopes down to the crystal's foot. */
function boulder(): { sides: P3[][]; hollow: P3[][] } {
  const [top, ...rest] = solidFaces(px(SHELL_CUTS));
  const chip = (p: P3): P3 => {
    const i = top!.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 1e-5);
    return i < 0 ? p : [p[0], p[1] + (i % 2 ? 4 : -4) * PX, p[2]];
  };
  const rim = top!.map(chip);
  const foot = top!.map(([x, , z]): P3 => [x * 0.74, 206 * PX, z * 0.74]);
  const next = (i: number): number => (i + 1) % rim.length;
  return { sides: rest.map((f) => f.map(chip)), hollow: [...rim.map((p, i) => [p, rim[next(i)]!, foot[next(i)]!, foot[i]!]), foot] };
}
const facesUp = ([a, b, c]: readonly P3[]): boolean => {
  const [u, v] = [[b![0] - a![0], b![1] - a![1], b![2] - a![2]], [c![0] - a![0], c![1] - a![1], c![2] - a![2]]] as const;
  const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!] as const;
  return n[1] > 0.45 * Math.hypot(...n);
};

/** The face: one smooth lump (a superellipsoid, lumpGeo). */
const HEAD = { w: 212, h: 146, d: 172, y: 109, z: 62, n: 2.7 } as const;
/** The depth of the face's skin at (x, y), and the way it looks there (radians to the side). */
function skin(x: number, y: number): { z: number; turn: number } {
  const [u, v] = [Math.abs((2 * x) / HEAD.w), Math.abs((2 * (y - HEAD.y)) / HEAD.h)];
  const w = (1 - u ** HEAD.n - v ** HEAD.n) ** (1 / HEAD.n);
  return { z: HEAD.z + (w * HEAD.d) / 2, turn: Math.sign(x) * Math.atan2(u ** (HEAD.n - 1) / HEAD.w, w ** (HEAD.n - 1) / HEAD.d) };
}

/** Where the crystal's edges stand: left, front, right, back. At its foot (deep in the hollow) and at its shoulder. */
const CRYSTAL_Y = 195;
const FOOT: readonly P3[] = [[-49, 0, 0], [-4, 0, 45], [52, 0, 2], [0, 0, -46]];
const SHOULDER: readonly P3[] = [[-67, 100, 6], [-4, 91, 76], [68, 125, 8], [-2, 114, -47]];
const TIP: P3 = [0, 184, 49];

const EYE_X = 48;
const EYE_Y = 104;
/** The feet: 8 px longer than on the sheet, or they do not show from the game's camera. */
const LEG_H = 52;
const LIFT = 8;
/** The boulder's foot above the floor when it stands; hiding it lies a little into the floor. */
const STAND = (36 + LIFT) * PX;
const BURY = 30 * PX;

export const pebbleMite: MobBuilder = (k) => {
  const s = (p: P3): P3 => [p[0] * PX, p[1] * PX, p[2] * PX];
  const shadow = k.shade(0.44, 0.5);
  const body = k.joint(k.pose, 'body', 0, LEG_H * PX, 0);
  const inBody = (LIFT - LEG_H) * PX;
  const rock = boulder();
  k.facets(body, rock.sides.filter((f) => !facesUp(f)), SHELL, 0, inBody, 0, k.elite ? { hull: solidFaces(px(SHELL_CUTS, HULL)) } : {});
  k.facets(body, rock.sides.filter(facesUp), SHELL_TOP, 0, inBody, 0);
  k.facets(body, rock.hollow, HOLLOW, 0, inBody, 0, { layer: 'glow', dim: 0.4 });

  const head = k.joint(body, 'head', 0, inBody, 0);
  k.lump(head, HEAD.w * PX, HEAD.h * PX, HEAD.d * PX, FACE, 0, HEAD.y * PX, HEAD.z * PX, { n: HEAD.n, seg: [16, 10], layer: 'glow', dim: FACE_DIM });
  const eyes = k.joint(head, 'eyes', 0, EYE_Y * PX, 0);
  for (const x of [-EYE_X, EYE_X]) {
    const at = skin(x, EYE_Y);
    k.lump(eyes, 25 * PX, 40 * PX, 12 * PX, INK, x * PX, 0, at.z * PX, { n: 3, seg: [8, 6], rot: [0, at.turn, 0], layer: 'glow', lid: 0 });
  }
  k.tube(head, [-19, -10, 0, 10, 19].map((x) => {
    const y = 82 + (x * x) / 34;
    return [x * PX, y * PX, skin(x, y).z * PX] as const;
  }), [3.6, 3.6, 3.6, 3.6, 3.6].map((r) => r * PX), INK, { sides: 5, layer: 'glow' });

  const crystal = k.joint(body, 'crystal', 0, CRYSTAL_Y * PX + inBody, 0);
  const wall = (i: number): P3[] => [FOOT[i]!, FOOT[(i + 1) % 4]!, SHOULDER[(i + 1) % 4]!, SHOULDER[i]!].map(s);
  const lit = { layer: 'glow', dim: 0.9 } as const;
  k.facets(crystal, [wall(0), wall(3)], MID, 0, 0, 0, lit);
  k.facets(crystal, [wall(1), wall(2)], DARK, 0, 0, 0, lit);
  k.facets(crystal, [0, 1, 2, 3].map((i) => [SHOULDER[i]!, SHOULDER[(i + 1) % 4]!, TIP].map(s)), LIGHT, 0, 0, 0, lit);
  const halo = k.halo(crystal, 0.36, MID, 0.12, 0, 100 * PX, 10 * PX);

  const legs: THREE.Group[] = [];
  for (const z of [62, -65])
    for (const x of z > 0 ? [-80, 80] : [-72, 72]) {
      const leg = k.joint(k.pose, `leg${x}${z}`, x * PX, LEG_H * PX, z * PX);
      // Narrow at the floor, wide where it goes into the rock.
      k.box(leg, 42 * PX, LEG_H * PX, 42 * PX, LEG, 0, (-LEG_H / 2) * PX, 0, { r: 9 * PX, taper: 1.42 });
      legs.push(leg);
    }
  return {
    height: 1, radius: 0.42, tell: 'orange',
    animate(p) {
      // A dead mite is a stone again: legs and face go in, only its crystal jumps off.
      const hide = p.death > 0 ? ease(p.death / 0.3) : p.hidden;
      const out = 1 - hide;
      const w = anticipate(p.windup) * out;
      const run = p.t * 18;
      const step = p.move * ease(out);
      // Waking: the feet push the rock up first, a little too far, and settle; the face comes out last.
      const reach = span(out, 0, 0.6) + 0.4 * Math.sin(Math.PI * span(out, 0.25, 1));
      const face = span(out, 0.35, 0.85);
      const bob = Math.abs(Math.sin(run)) * 0.035 * step;
      const drop = STAND * (reach - 1);
      // Short legs, quick trot: the diagonal pairs swing together.
      legs.forEach((leg, i) => {
        const beat = run + (i === 0 || i === 3 ? 0 : Math.PI);
        leg.rotation.x = Math.sin(beat) * 0.6 * step;
        leg.position.y += drop + bob * 0.8 + Math.max(0, Math.cos(beat)) * 0.03 * step;
        leg.scale.y = Math.max(0.001, 1 + drop / (LEG_H * PX));
        leg.visible = hide < 0.99;
      });
      body.scale.y = 1 + Math.sin(p.t * 2.6) * 0.014 * out;
      body.position.y += drop + bob - (p.death > 0 ? 0 : BURY * (1 - span(out, 0, 0.4))) + 0.02 * w;
      body.rotation.z = Math.sin(run) * 0.075 * step + Math.sin(p.t * 47) * 0.06 * span(p.windup, 0, 0.35);
      body.rotation.x = 0.07 * step - 0.24 * w;
      // At rest it looks about, slowly.
      head.rotation.y = Math.sin(p.t * 0.9) * 0.07 * (1 - p.move) * face;
      head.position.z -= 0.3 * (1 - face);
      head.visible = hide < 0.99;
      // A blink now and then; wide eyes while it runs.
      const b = (p.t * 0.31) % 1;
      eyes.scale.y = b < 0.045 ? Math.max(0.12, Math.abs(b / 0.0225 - 1)) : 1 + 0.12 * p.move;
      // As a stone only the tip of the crystal shows: the glint.
      crystal.position.y -= 0.2 * (p.death > 0 ? 0 : 1 - span(out, 0, 0.7));
      crystal.rotation.z = -Math.sin(run - 0.7) * 0.05 * step;
      halo.scale.setScalar((1 + 0.06 * Math.sin(p.t * 2.2)) * (p.death > 0 ? 1 : 0.55 + 0.45 * out));
      shadow.scale.setScalar(1 - 1.5 * bob);
      fling(crystal, p.death, 0.45, { x: 1.5, y: 1.5, z: 0.5 }, 0.12, { z: -5 });
    },
  };
};
