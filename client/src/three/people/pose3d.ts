// 3D avatar poses (pure maths, no three.js): joint angles for idle, walk, sit, lie, carrying the tray and the gestures
// (wave, cheer, eat, drink), the one-shot ACTIONS (swing, chop, punch: they play once over ACTION_MS, or loop while held without
// a time) and the death slump, plus the face (blink, mood). Angles in radians; +rx tilts an up bone forward and swings a down
// bone (leg, arm) back. The figure faces +z. Character blends toward these every frame (fast for actions), so changes never jump.
// O20: 'chop' is the ONE tool strike (pickaxe, axe, shovel) and 'punch' the fist, both timed by people/strike.ts (wind-up, strike,
// impact, return fitted into the tool's cooldown); a held tool (PoseIn.tool) is carried upright at the side between strikes.
import { strikeEase, strikePhase, strikeTiming } from './strike.ts';
import { applyEmote, ARM_OUT, isEmoteGesture, type EmoteGesture } from './emotePoses.ts';
import { flatHip, hemPush, plantLegs, STRIDE_PX, strideLegs } from './stride.ts';

import { BLOCKY } from './blocky/proportions.ts';
import type { WeaponKind } from '@pixel-hotel/shared';

export { STRIDE_PX };

export type BodyState = 'idle' | 'walk' | 'sit' | 'lie';
/** TAVERN 10 DEC: 'talk' = hands that tell a story (table talk), 'toast' = the mug raised, clinked and lowered (tavern/tableLife.ts, TOAST_S). */
export type Gesture = FishGesture | 'wave' | 'cheer' | 'holdup' | 'eat' | 'drink' | ActionGesture | 'death' | 'talk' | 'toast' | 'floorsit' | GuestGesture | EmoteGesture;
/** D6 (owner 14 Dec) tavern guests: the waiting posture (shared waitPosture.ts: 'drum' = fingers tap the table and the eyes wander,
 *  'call' = head up and a wave now and then) and the odd guests' gags ('warm' = rubs and blows on cold hands, 'knit'). Loops.
 *  R22-KITCHEN-3 'stir': the player's own arm goes round over the pan (also scrubbing at the sink).
 *  24 DEC 'pour': at the tap (tavern/tavernLife3d.ts): one hand up at the lever, the other on the counter; PoseIn.pull 1 = the lever is pulled. */
export type GuestGesture = 'drum' | 'call' | 'warm' | 'knit' | 'stir' | 'pour';
/** 24 DEC the angler (game/lakePlay3d.ts): 'cast' once over CAST_POSE_MS, 'angle' = both hands on the rod, waiting, 'bite' = the start when
 *  the bobber goes, 'reel' = leaning back against the fish (PoseIn.pull 0 = giving line .. 1 = it pulls hard), 'land' = the last heave, 'showfish' =
 *  the catch held up by one hand. The hand on the reel follows the crank (Character.wind). */
export type FishGesture = 'cast' | 'angle' | 'bite' | 'reel' | 'land' | 'showfish';
/** The cast: rod back over the shoulder, whipped forward (the line leaves at CAST_LOOSE_MS), both hands on the rod. */
export const CAST_POSE_MS = 820;
export const CAST_LOOSE_MS = 430;
/** D6: the 'call' posture waves for this long (s) at the start of every WAIT_CALL_EVERY_S. */
export const WAIT_CALL_WAVE_S = 1.2;
export const WAIT_CALL_EVERY_S = 3;
/** TAVERN 10 DEC: one toast's length (s): up 0.3, the clink at about 0.6, down from 1.2. */
export const TOAST_POSE_S = 1.6;
/** 27 DEC 'hammer': blows on the anvil in front (chin high for a doll), one after the other until stopped; the head lands at strikeTiming(ACTION_MS.hammer).hitMs. */
export type ActionGesture = 'swing' | 'hammer' | 'chop' | 'punch' | 'slash1' | 'slash2' | 'slash3';

/** How long one action plays (ms): call character.gesture(g, ACTION_MS[g]) on every hit, dig or punch. */
export const ACTION_MS: Readonly<Record<ActionGesture, number>> = { swing: 260, hammer: 400, chop: 400, punch: 250, slash1: 300, slash2: 300, slash3: 440 };

/** Joint blend rate (1/s) toward the pose: actions snap (the arc must read in 1/4 s), the death slump falls, the rest eases. */
export function gestureBlend(g: Gesture | null): number {
  if (g === 'chop' || g === 'punch' || g === 'hammer') return 60; // the strike is timed to the ms: follow it (one frame at 60 fps = the pose itself)
  if (g === 'swing') return 45;
  if (g === 'slash1' || g === 'slash2' || g === 'slash3') return 55;
  if (g === 'death') return 9;
  if (g === 'cheer') return 40; // the crouch and the landing keep the boots on the floor
  if (g === 'cast') return 45;
  if (g === 'wave' || g === 'reel') return 18;
  if (g === 'bite' || g === 'land') return 24;
  if (isEmoteGesture(g)) return 28; // EMOTES 3D: the chuckle shake and the beats must not be smoothed away; loops ease in themselves
  return 12;
}
export type Mood = 'neutral' | 'happy' | 'sad' | 'surprised' | 'sleep' | 'angry';

export interface PoseIn {
  state: BodyState;
  gesture: Gesture | null;
  carry: boolean;
  /** Walk cycle phase (radians), advanced by the distance walked. */
  phase: number;
  /** Seconds (any clock). */
  t: number;
  /** Seconds since the gesture started (actions use it; 0 when unknown). */
  gt?: number;
  seed: number;
  /** 0..1: how much the walk is blended in (eases in and out). */
  walkMix: number;
  /** Cells per full walk cycle (people/stride.ts strideOf); unknown = the own avatar's. */
  stride?: number;
  /** The share of a full step (a long hem: blocky/figure.ts hemStep); default 1. */
  step?: number;
  /** Seconds since it sat down: the settle on the seat. Unknown = long ago. */
  st?: number;
  /** O20: a tool (pickaxe, axe, shovel) is in the right hand: carried upright at the side (TOOL_HOLD), the right arm hardly swings. */
  tool?: boolean;
  /** FIXLIST S-4: a sword is in the right hand: carried upright at the side (SWORD_HOLD), the blade never drags on the floor. */
  sword?: boolean;
  /** WEAPONS IN THE HAND: whose blows slash1 to 3 are (missing = the sword's). */
  kind?: WeaponKind;
  /** REST 27 DEC: 0..1 how far the tool or sword is lowered to its rest (held3d.ts lowRestOf). */
  low?: number;
  /** HAND 25 DEC: a thing carried up and out beside the body (HOLDS), so it is seen from the game's camera. */
  hold?: HoldId | undefined;
  /** The same in the left hand (the mug of the title's keeper), also while the right hand waves. */
  holdL?: HoldId | undefined;
  /** The hand piece worn in the left hand (WORN_HOLDS). */
  worn?: string | undefined;
  /** Wandering Bard hand piece, with the opposite hand free to play. */
  lute?: boolean;
  /** Seconds the gesture lasts (a strike fits the tool's cooldown); unknown = ACTION_MS. */
  gdur?: number;
  /** 0..1 how hard the fish pulls on the rod ('reel'), or how far the tap's lever is over ('pour'); default 0. */
  pull?: number;
  /** 'pour': the left hand has the lever (it stands on that side); default the right. */
  left?: boolean;
  /** 0..1 how big a strike plays (reduced motion = a small nudge); default 1. */
  amp?: number;
  /** WINGS 10 DEC: 0..1 how much the figure is in the air (a jump or a fall): worn wings beat fast. Unknown = 0. */
  air?: number;
  /** SWIM 26 DEC: 0..1 how much the figure is swimming, and how much of that is stroke (0 = treading water). */
  swim?: number;
  stroke?: number;
}

export interface Joint {
  x: number;
  y: number;
  z: number;
}
export const JOINTS = ['hips', 'chest', 'head', 'thighL', 'shinL', 'thighR', 'shinR', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'skirt', 'cape', 'wingL', 'wingL2', 'wingL3', 'wingR', 'wingR2', 'wingR3'] as const;
export type JointName = (typeof JOINTS)[number];

export interface Pose {
  rot: Record<JointName, Joint>;
  /** Hip offset from rest (units). */
  hip: Joint;
  /** Soft body: > 0 = pressed flat, < 0 = stretched (a share of the upper body's height; its width gives way). */
  squash: number;
  /** 0..1: the skirt lies over the lap (seated) instead of hanging as a bell. */
  lap: number;
  /** How much longer than wide the legs push a standing skirt (a share, 0 = not). */
  stretch: number;
}

const j = (x = 0, y = 0, z = 0): Joint => ({ x, y, z });
function blank(): Pose {
  const rot = {} as Record<JointName, Joint>;
  for (const n of JOINTS) rot[n] = j();
  return { rot, hip: j(), squash: 0, lap: 0, stretch: 0 };
}

/** 0..1 eased (smoothstep) over [a, b] of p. */
function seg(p: number, a: number, b: number): number {
  const k = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

/** Key poses: absolute joint angles for the joints it names, and where the body and the feet are. The LEGS are never named: people/stride.ts
 *  plantLegs works them out from the hips and the feet, so a standing boot stays flat on its spot however deep the knees bend. */
type Key = Partial<Record<JointName, readonly [number, number, number]>> & {
  /** Hips forward (their height follows: people/stride.ts flatHip of the front foot). */
  hipZ?: number;
  /** Hips up (+) or down (-) instead of what a flat front foot gives: 0 = tall on straight legs, the front boot on its heel. */
  hipY?: number;
  /** How far in front of its own place each foot stands. */
  footL?: number;
  footR?: number;
  squash?: number;
  /** On its way to this key the tool arm swings this much further out, round the head, and the wrist drags. */
  arc?: number;
};
type Keys = readonly (readonly [number, Key])[];
const BODY = ['hipZ', 'footL', 'footR', 'squash'] as const;

/** Blends key a into key b by f onto o (scaled by amp from `rest`). Joints neither names keep the pose underneath; while it walks (`walk`)
 *  the feet belong to the walk and only the upper body acts. */
function mixKeys(o: Pose, a: Key, b: Key, f: number, walk: number, amp = 1, rest: Key = {}): void {
  const base = { ...o.rot };
  const at = (k: Key, n: JointName): Joint => {
    const v = k[n];
    return v ? j(v[0], v[1], v[2]) : base[n];
  };
  for (const n of JOINTS) {
    if (!(n in a) && !(n in b)) continue;
    const [A, B, R] = [at(a, n), at(b, n), at(rest, n)];
    const part = (q: 'x' | 'y' | 'z'): number => R[q] + (A[q] + (B[q] - A[q]) * f - R[q]) * amp;
    o.rot[n] = j(part('x'), part('y'), part('z'));
  }
  if (b.arc) {
    const out = b.arc * Math.sin(Math.PI * f) * amp;
    o.rot.armR.z += out;
    o.rot.handR.x += out * 2.2;
  }
  const [hipZ, footL, footR, squash] = BODY.map((n) => ((a[n] ?? 0) + ((b[n] ?? 0) - (a[n] ?? 0)) * f) * amp) as [number, number, number, number];
  const own = (k: Key): number => k.hipY ?? flatHip((k.hipZ ?? 0) - Math.max(k.footL ?? 0, k.footR ?? 0));
  const hipY = a.hipY === undefined && b.hipY === undefined ? flatHip(hipZ - Math.max(footL, footR)) : (own(a) + (own(b) - own(a)) * f) * amp;
  o.squash += squash;
  const still = 1 - walk;
  o.hip.y += hipY * still;
  o.hip.z += hipZ * still;
  if (still <= 0) return;
  // The legs hang from the hips: a leaning pelvis leaves the boots where they are.
  const lean = 'hips' in a || 'hips' in b ? o.rot.hips.x : 0;
  // A foot on its way to a new spot comes off the floor a little.
  const lift = (n: 'footL' | 'footR'): number => Math.min(0.045, Math.abs((b[n] ?? 0) - (a[n] ?? 0)) * 0.35) * Math.sin(Math.PI * f) * amp;
  for (const [side, foot, up] of [['L', footL, lift('footL')], ['R', footR, lift('footR')]] as const) {
    const g = plantLegs(hipY, hipZ - foot, up);
    const [T, S] = [o.rot[`thigh${side}`], o.rot[`shin${side}`]];
    o.rot[`thigh${side}`] = j(T.x * walk + (g.thigh - lean) * still, T.y, T.z);
    o.rot[`shin${side}`] = j(S.x * walk + g.shin * still, S.y, S.z);
  }
}

/** An action as key poses at fractions of its time: rest -> wind-up (anticipation) -> strike (fast) -> follow-through -> rest. */
function playKeys(o: Pose, p: number, keys: Keys, walk: number): void {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1]![0]) i++;
  const [ta, ka] = keys[i]!;
  const [tb, kb] = keys[i + 1]!;
  mixKeys(o, ka, kb, seg(p, ta, tb), walk);
}

/** What a hanging hand turns back, so a mug, a lantern or a basket hangs as it did when the arms hung at 0.09. */
const ARM_LEVEL = ARM_OUT - 0.09;
// Sword and pickaxe are held pointing forward-down (held3d.ts); arm + fore + hand angles turn them through the arc.
// THE BIG HEAD (24 Dec): it is wider than the shoulders, so no arm or blade goes straight up past it. Every overhead wind-up goes up and OUT
// (arm z 0.8 or more) and comes down in front of the face. +chest.y turns the +x (tool) shoulder BACK: wind-up +, strike -.
const REST: Key = { armR: [0, 0, ARM_OUT], foreR: [-0.12, 0, 0], handR: [0, 0, -ARM_LEVEL], chest: [0, 0, 0], head: [0, 0, 0] };
const REST2: Key = { ...REST, armL: [0, 0, -ARM_OUT], foreL: [-0.12, 0, 0] };
/** Sword: a big diagonal slash from high on the sword side across the body (wind-up 30%, strike 25%, follow-through). */
const SWING: Keys = [
  [0, REST2],
  [0.3, { armR: [-2.3, 0, 0.95], foreR: [-0.3, 0, 0], handR: [0.1, 0, 0], chest: [-0.08, 0.4, 0], head: [0, -0.28, 0], armL: [-0.7, 0, -0.4], foreL: [-0.7, 0, 0], hipZ: -0.02, squash: -0.03 }],
  [0.55, { armR: [-1.1, -0.1, -0.12], foreR: [-0.05, 0, 0], handR: [0.05, 0, 0], chest: [0.16, -0.42, 0], head: [-0.05, 0.3, 0], armL: [0.5, 0, -0.5], foreL: [-0.3, 0, 0], footL: 0.08, hipZ: 0.01, squash: 0.03 }],
  [0.78, { armR: [-0.95, -0.1, -0.12], foreR: [-0.1, 0, 0], handR: [0.05, 0, 0], chest: [0.1, -0.32, 0], head: [-0.03, 0.22, 0], armL: [0.35, 0, -0.42], foreL: [-0.25, 0, 0], footL: 0.08, hipZ: 0.005 }],
  [1, REST2],
];

/** O20 TOOL HOLD (GRIP 27 DEC): the elbow bent beside the body, the forearm ahead, the tool upright beside the big head like a stick in
 * a hand, its working side turned to the front, so it reads from every side (it was held out sideways like a flag, the wrist twisted 1.9 rad).
 * Found by trying arms and hafts for every tier against the head and the body (grip.test.ts holds it). Also the start and end of every strike. */
export const TOOL_HOLD = { armR: [-0.7, 0, 0.9], foreR: [-0.7, 0, 0], handR: [-0.136, 0.946, -0.197] } as const satisfies Key;
/** HAND 25 DEC (sheet 'kleingoed'): where the fist is for everything else you carry. Hanging straight down it vanished under the big head on a
 * phone. The thing's own turn is people/held3d.ts HELD_REST: it stays upright whatever the arm does. */
export const HOLDS = {
  mug: { arm: [-0.5, 0, 0.72], fore: [-0.6, 0, 0] },
  plate: { arm: [-0.5, 0, 0.7], fore: [-0.75, 0, 0] },
  helmet: { arm: [-0.5, 0, 0.92], fore: [-0.75, 0, 0] },
  can: { arm: [-0.3, 0, 0.75], fore: [-0.4, 0, 0] },
  bucket: { arm: [-0.12, 0, 0.55], fore: [-0.2, 0, 0] },
  lantern: { arm: [-0.3, 0, 0.85], fore: [-0.35, 0, 0] },
  broom: { arm: [-1.0, 0, 0.75], fore: [-0.9, 0, 0] },
  ladle: { arm: [-0.55, 0, 0.65], fore: [-0.6, 0, 0] },
  lute: { arm: [-0.45, 0, 0.6], fore: [-0.7, 0, 0] },
  rod: { arm: [-0.5, 0, 0.75], fore: [-0.5, 0, 0] },
  hammer: { arm: [-0.2, 0, 0.6], fore: [-1.3, 0, 0] },
} as const satisfies Record<string, { arm: readonly [number, number, number]; fore: readonly [number, number, number] }>;
export type HoldId = keyof typeof HOLDS;
/** The hand pieces of the wardrobe (LEFT hand, baked into the doll: blocky/slots.ts HAND): the arm of a HOLDS line, mirrored, and how the piece stands
 *  beside the doll (x, y, z turn; its outer side is -x). The hand itself turns to keep it so (Character.levelHeld): a staff swung flat backwards with
 *  every step until 27 Dec. */
export const WORN_HOLDS: Readonly<Record<string, { readonly as: HoldId; readonly turn: readonly [number, number, number] }>> = {
  broom: { as: 'broom', turn: [-0.72, -0.4, -0.08] },
  wooden_ladle: { as: 'ladle', turn: [-1.17, -0.28, -0.35] },
  tankard: { as: 'mug', turn: [0, 0.9, 0] },
  hand_lantern: { as: 'lantern', turn: [0, -0.4, 0] },
  tallow_lantern: { as: 'lantern', turn: [0, 0.4, 0] },
  mooring_net: { as: 'bucket', turn: [0, 0.3, 0] },
  orb_staff: { as: 'rod', turn: [0.1, 0.5, 0] },
  starseam_lantern: { as: 'rod', turn: [0.05, 0.3, -0.12] },
  landing_net: { as: 'rod', turn: [0.1, 0.5, 0] },
  ember_torch: { as: 'rod', turn: [0.12, 0.5, -0.15] },
  toasting_fork: { as: 'rod', turn: [0.1, 0.6, 0] },
  hatchet: { as: 'rod', turn: [0.1, 0.7, 0] },
  mason_trowel: { as: 'rod', turn: [0.1, 0.6, 0] },
  bouquet: { as: 'plate', turn: [0.15, 0.4, 0] },
  lute: { as: 'lute', turn: [0, 0.3, 0] },
};
/** FIXLIST S-4 SWORD HOLD: a ready guard, the fist in front of the hip, the blade up, forward and a little out, an edge ahead; the slash starts and
 * ends here. */
export const SWORD_HOLD = { armR: [-0.5, 0, 0.8], foreR: [-0.9, 0, 0], handR: [-0.207, 0.926, 0.085] } as const satisfies Key;
/** The wrist rolled a quarter about the blade: a slash that goes flat across still cuts with the edge (the grip has it ready for a blow from above). */
const FLAT = [Math.PI / 4 - 0.0146, 0.7708, -Math.PI / 2] as const;
const SWING_HELD: Keys = [[0, { ...REST2, ...SWORD_HOLD }], ...SWING.slice(1, -1), [1, { ...REST2, ...SWORD_HOLD }]];
/** C2 THE COMBO (22 Dec, crypt fight2): the blow has already landed when these start, so the wind-up is only a blink and the follow-through
 * is HELD: that is the picture you see. 1 = flat across from the sword side, 2 = the way back, out wide, 3 = over the head with the whole
 * body behind it, down to the floor. Each starts and ends in the sword hold. */
const HOLD: Key = { ...REST2, ...SWORD_HOLD };
const SLASH1: Keys = [
  [0, HOLD],
  [0.1, { ...REST2, armR: [-1.45, 0.2, 1.3], foreR: [-0.35, 0, 0], handR: FLAT, chest: [-0.04, 0.45, 0], head: [0, -0.35, 0], armL: [-0.6, 0, -0.4], foreL: [-0.7, 0, 0], hipZ: -0.02 }],
  [0.32, { ...REST2, armR: [-1.4, -0.2, -0.35], foreR: [-0.05, 0, 0], handR: FLAT, chest: [0.14, -0.62, 0], head: [-0.04, 0.45, 0], armL: [0.6, 0, -0.6], footR: 0.14, hipZ: 0.03, squash: 0.03 }],
  [0.68, { ...REST2, armR: [-1.35, -0.2, -0.4], foreR: [-0.1, 0, 0], handR: FLAT, chest: [0.12, -0.68, 0], head: [-0.03, 0.48, 0], armL: [0.5, 0, -0.55], footR: 0.14, hipZ: 0.025 }],
  [1, HOLD],
];
const SLASH2: Keys = [
  [0, HOLD],
  [0.1, { ...REST2, armR: [-1.4, -0.3, -0.6], foreR: [-0.2, 0, 0], handR: FLAT, chest: [0.02, -0.5, 0], head: [0, 0.36, 0], armL: [0.3, 0, -0.45], hipZ: -0.02 }],
  [0.32, { ...REST2, armR: [-1.4, 0.25, 1.3], foreR: [-0.05, 0, 0], handR: FLAT, chest: [0.1, 0.6, 0], head: [-0.03, -0.42, 0], armL: [-0.8, 0, -0.45], foreL: [-0.6, 0, 0], footL: 0.14, hipZ: 0.03, squash: 0.03 }],
  [0.68, { ...REST2, armR: [-1.3, 0.25, 1.4], foreR: [-0.1, 0, 0], handR: FLAT, chest: [0.08, 0.66, 0], head: [-0.02, -0.46, 0], armL: [-0.7, 0, -0.42], foreL: [-0.6, 0, 0], footL: 0.14, hipZ: 0.025 }],
  [1, HOLD],
];
const SLASH3: Keys = [
  [0, HOLD],
  [0.13, { ...REST2, armR: [-2.35, 0, 0.95], foreR: [-0.3, 0, 0], handR: [0.1, 0, 0], armL: [-2.0, 0, -0.95], foreL: [-0.5, 0, 0], chest: [-0.2, 0.15, 0], head: [-0.05, -0.1, 0], hipZ: -0.02, squash: -0.06 }],
  [0.3, { ...REST2, armR: [-1.05, 0, -0.12], foreR: [0, 0, 0], handR: [0.2, 0, 0], armL: [0.5, 0, -0.6], foreL: [-0.3, 0, 0], chest: [0.42, -0.25, 0], head: [-0.28, 0.18, 0], footR: 0.17, hipZ: 0.055, squash: 0.08 }],
  [0.42, { ...REST2, armR: [-1.12, 0, -0.1], foreR: [-0.05, 0, 0], handR: [0.12, 0, 0], armL: [0.42, 0, -0.55], foreL: [-0.3, 0, 0], chest: [0.36, -0.22, 0], head: [-0.24, 0.16, 0], footR: 0.17, hipZ: 0.06, squash: -0.01 }],
  [0.72, { ...REST2, armR: [-1.06, 0, -0.1], foreR: [-0.05, 0, 0], handR: [0.16, 0, 0], armL: [0.4, 0, -0.5], foreL: [-0.3, 0, 0], chest: [0.36, -0.2, 0], head: [-0.24, 0.14, 0], footR: 0.17, hipZ: 0.06 }],
  [1, HOLD],
];
/** WEAPONS IN THE HAND (28 Dec): each kind its own three blows, in the same times and from the same guard, so the rule and the rhythm stay the sword's.
 *  Axe: a chop down across the body, the hook back up, then a wide round cleave with the whole body behind it. */
const AXE1: Keys = [
  [0, HOLD],
  [0.12, { ...REST2, armR: [-2.2, 0, 1.0], foreR: [-0.5, 0, 0], handR: [0.1, 0, 0], chest: [-0.1, 0.5, 0], head: [0, -0.35, 0], armL: [-0.7, 0, -0.45], foreL: [-0.6, 0, 0], hipZ: -0.02, squash: -0.03 }],
  [0.36, { ...REST2, armR: [-0.75, -0.2, -0.45], foreR: [-0.05, 0, 0], handR: [0.1, 0, 0], chest: [0.26, -0.6, 0], head: [-0.14, 0.42, 0], armL: [0.6, 0, -0.55], foreL: [-0.3, 0, 0], footR: 0.14, hipZ: 0.03, squash: 0.05 }],
  [0.7, { ...REST2, armR: [-0.7, -0.2, -0.5], foreR: [-0.1, 0, 0], handR: [0.1, 0, 0], chest: [0.24, -0.64, 0], head: [-0.12, 0.44, 0], armL: [0.5, 0, -0.5], foreL: [-0.3, 0, 0], footR: 0.14, hipZ: 0.025 }],
  [1, HOLD],
];
const AXE2: Keys = [
  [0, HOLD],
  [0.1, { ...REST2, armR: [-0.7, -0.3, -0.6], foreR: [-0.2, 0, 0], handR: FLAT, chest: [0.2, -0.6, 0], head: [-0.05, 0.4, 0], armL: [0.3, 0, -0.45], hipZ: -0.02, squash: 0.04 }],
  [0.34, { ...REST2, armR: [-1.95, 0.2, 1.25], foreR: [-0.05, 0, 0], handR: FLAT, chest: [-0.1, 0.62, 0], head: [0.05, -0.42, 0], armL: [-0.6, 0, -0.5], foreL: [-0.6, 0, 0], footL: 0.14, hipZ: 0.02, squash: -0.04 }],
  [0.68, { ...REST2, armR: [-1.9, 0.2, 1.3], foreR: [-0.1, 0, 0], handR: FLAT, chest: [-0.08, 0.66, 0], head: [0.05, -0.44, 0], armL: [-0.55, 0, -0.45], foreL: [-0.6, 0, 0], footL: 0.14, hipZ: 0.02 }],
  [1, HOLD],
];
const AXE3: Keys = [
  [0, HOLD],
  [0.14, { ...REST2, armR: [-1.5, 0.3, 1.5], foreR: [-0.2, 0, 0], handR: FLAT, armL: [-1.3, 0, 0.35], foreL: [-0.5, 0, 0], chest: [-0.05, 0.95, 0], head: [0, -0.7, 0], hipZ: -0.03, squash: 0.05 }],
  [0.36, { ...REST2, armR: [-1.35, -0.3, -0.5], foreR: [0, 0, 0], handR: FLAT, armL: [0.7, 0, -0.9], foreL: [-0.3, 0, 0], chest: [0.24, -1.0, 0], head: [-0.1, 0.72, 0], footR: 0.18, hipZ: 0.05, squash: 0.06 }],
  [0.72, { ...REST2, armR: [-1.3, -0.3, -0.58], foreR: [-0.05, 0, 0], handR: FLAT, armL: [0.62, 0, -0.85], foreL: [-0.3, 0, 0], chest: [0.22, -1.08, 0], head: [-0.09, 0.76, 0], footR: 0.18, hipZ: 0.05 }],
  [1, HOLD],
];
/** Mace: a straight knock on the head, a hook from the side, then both arms up and all the weight down. */
const MACE1: Keys = [
  [0, HOLD],
  [0.13, { ...REST2, armR: [-2.35, 0, 0.9], foreR: [-0.8, 0, 0], handR: [0.1, 0, 0], chest: [-0.14, 0.2, 0], head: [0.02, -0.1, 0], armL: [-0.5, 0, -0.4], foreL: [-0.8, 0, 0], hipZ: -0.02, squash: -0.05 }],
  [0.34, { ...REST2, armR: [-1.2, 0, 0.05], foreR: [0, 0, 0], handR: [0.1, 0, 0], chest: [0.28, -0.12, 0], head: [-0.16, 0.08, 0], armL: [0.4, 0, -0.45], foreL: [-0.4, 0, 0], footR: 0.1, hipZ: 0.035, squash: 0.07 }],
  [0.46, { ...REST2, armR: [-1.38, 0, 0.08], foreR: [-0.1, 0, 0], handR: [0.1, 0, 0], chest: [0.2, -0.1, 0], head: [-0.1, 0.06, 0], armL: [0.3, 0, -0.42], foreL: [-0.4, 0, 0], footR: 0.1, hipZ: 0.03 }],
  [0.72, { ...REST2, armR: [-1.25, 0, 0.06], foreR: [-0.05, 0, 0], handR: [0.1, 0, 0], chest: [0.24, -0.1, 0], head: [-0.13, 0.07, 0], armL: [0.3, 0, -0.42], foreL: [-0.4, 0, 0], footR: 0.1, hipZ: 0.03, squash: 0.02 }],
  [1, HOLD],
];
const MACE2: Keys = [
  [0, HOLD],
  [0.13, { ...REST2, armR: [-1.0, 0.3, 1.4], foreR: [-0.9, 0, 0], handR: FLAT, chest: [0, 0.6, 0], head: [0, -0.4, 0], armL: [-0.5, 0, -0.4], foreL: [-0.7, 0, 0], hipZ: -0.02, squash: 0.03 }],
  [0.36, { ...REST2, armR: [-1.5, -0.1, 0.0], foreR: [-0.35, 0, 0], handR: FLAT, chest: [0.1, -0.5, 0], head: [-0.03, 0.36, 0], armL: [0.6, 0, -0.55], foreL: [-0.4, 0, 0], footR: 0.12, hipZ: 0.03, squash: 0.04 }],
  [0.7, { ...REST2, armR: [-1.45, -0.1, -0.05], foreR: [-0.4, 0, 0], handR: FLAT, chest: [0.1, -0.54, 0], head: [-0.03, 0.38, 0], armL: [0.5, 0, -0.5], foreL: [-0.4, 0, 0], footR: 0.12, hipZ: 0.025 }],
  [1, HOLD],
];
const MACE3: Keys = [
  [0, HOLD],
  [0.16, { ...REST2, armR: [-2.5, 0, 0.85], foreR: [-0.7, 0, 0], handR: [0.1, 0, 0], armL: [-2.5, 0, -0.85], foreL: [-0.7, 0, 0], chest: [-0.28, 0, 0], head: [-0.04, 0, 0], hipZ: -0.03, squash: -0.1 }],
  [0.34, { ...REST2, armR: [-0.85, 0, -0.18], foreR: [0, 0, 0], handR: [0.2, 0, 0], armL: [-0.85, 0, 0.18], foreL: [0, 0, 0], chest: [0.5, 0, 0], head: [-0.36, 0, 0], footL: 0.1, footR: 0.1, hipZ: 0.06, squash: 0.14 }],
  [0.46, { ...REST2, armR: [-1.0, 0, -0.16], foreR: [-0.05, 0, 0], handR: [0.15, 0, 0], armL: [-1.0, 0, 0.16], foreL: [-0.05, 0, 0], chest: [0.42, 0, 0], head: [-0.3, 0, 0], footL: 0.1, footR: 0.1, hipZ: 0.05, squash: 0 }],
  [0.74, { ...REST2, armR: [-0.9, 0, -0.16], foreR: [-0.05, 0, 0], handR: [0.18, 0, 0], armL: [-0.9, 0, 0.16], foreL: [-0.05, 0, 0], chest: [0.45, 0, 0], head: [-0.32, 0, 0], footL: 0.1, footR: 0.1, hipZ: 0.05, squash: 0.05 }],
  [1, HOLD],
];
/** Spear: the point goes straight out ahead, twice (low from the hip, then over the shoulder), then the whole shaft sweeps round. The wrist lays the
 *  shaft along the forearm and gives back what the chest turns (its third number), so the point stays on the foe (weaponSwing.test.ts). */
const SPEAR1: Keys = [
  [0, HOLD],
  [0.13, { ...REST2, armR: [0.45, 0, 0.35], foreR: [-1.6, 0, 0], handR: [0.6, 0, -0.55], chest: [0, 0.4, 0], head: [0, -0.3, 0], armL: [-1.2, 0, -0.1], foreL: [-0.4, 0, 0], hipZ: -0.04 }],
  [0.32, { ...REST2, armR: [-1.5, 0, -0.05], foreR: [0, 0, 0], handR: [0.78, 0, 0.6], chest: [0.16, -0.42, 0], head: [-0.06, 0.34, 0], armL: [0.7, 0, -0.45], foreL: [-0.2, 0, 0], footR: 0.18, hipZ: 0.06, squash: 0.02 }],
  [0.62, { ...REST2, armR: [-1.46, 0, -0.05], foreR: [-0.05, 0, 0], handR: [0.8, 0, 0.62], chest: [0.14, -0.39, 0], head: [-0.05, 0.32, 0], armL: [0.6, 0, -0.42], foreL: [-0.2, 0, 0], footR: 0.18, hipZ: 0.05 }],
  [1, HOLD],
];
const SPEAR2: Keys = [
  [0, HOLD],
  [0.13, { ...REST2, armR: [-2.2, 0, 0.8], foreR: [-0.7, 0, 0], handR: [1.6, 0, -0.7], chest: [-0.1, 0.35, 0], head: [0, -0.28, 0], armL: [-1.3, 0, -0.15], foreL: [-0.3, 0, 0], hipZ: -0.03, squash: -0.03 }],
  [0.32, { ...REST2, armR: [-1.45, 0, -0.05], foreR: [0, 0, 0], handR: [0.75, 0, 0.58], chest: [0.24, -0.4, 0], head: [-0.13, 0.32, 0], armL: [0.6, 0, -0.6], foreL: [-0.3, 0, 0], footL: 0.18, hipZ: 0.06, squash: 0.05 }],
  [0.62, { ...REST2, armR: [-1.42, 0, -0.05], foreR: [-0.05, 0, 0], handR: [0.72, 0, 0.62], chest: [0.22, -0.37, 0], head: [-0.12, 0.3, 0], armL: [0.5, 0, -0.55], foreL: [-0.3, 0, 0], footL: 0.18, hipZ: 0.05 }],
  [1, HOLD],
];
const SPEAR3: Keys = [
  [0, HOLD],
  [0.14, { ...REST2, armR: [-1.4, 0.4, 1.55], foreR: [-0.1, 0, 0], handR: FLAT, armL: [-1.2, 0, 0.3], foreL: [-0.6, 0, 0], chest: [0, 0.9, 0], head: [0, -0.65, 0], hipZ: -0.02, squash: 0.06 }],
  [0.4, { ...REST2, armR: [-1.4, -0.2, -0.55], foreR: [0, 0, 0], handR: FLAT, armL: [0.5, 0, -1.2], foreL: [-0.2, 0, 0], chest: [0.12, -0.9, 0], head: [-0.05, 0.68, 0], footR: 0.18, hipZ: 0.04, squash: 0.04 }],
  [0.72, { ...REST2, armR: [-1.36, -0.2, -0.62], foreR: [-0.05, 0, 0], handR: FLAT, armL: [0.45, 0, -1.1], foreL: [-0.2, 0, 0], chest: [0.12, -0.98, 0], head: [-0.05, 0.72, 0], footR: 0.18, hipZ: 0.04 }],
  [1, HOLD],
];
const KIND_SLASHES: Readonly<Partial<Record<WeaponKind, Readonly<Record<'slash1' | 'slash2' | 'slash3', Keys>>>>> = {
  axe: { slash1: AXE1, slash2: AXE2, slash3: AXE3 },
  mace: { slash1: MACE1, slash2: MACE2, slash3: MACE3 },
  spear: { slash1: SPEAR1, slash2: SPEAR2, slash3: SPEAR3 },
};
const ACTIONS: Readonly<Record<Exclude<ActionGesture, 'chop' | 'punch' | 'hammer'>, Keys>> = { swing: SWING, slash1: SLASH1, slash2: SLASH2, slash3: SLASH3 };
/** The same pose with left and right changed over. */
function mirrorKey(k: Key): Key {
  const flip = (v: readonly [number, number, number]): readonly [number, number, number] => [v[0], -v[1], -v[2]];
  const out: Record<string, unknown> = { ...k, footL: k.footR, footR: k.footL };
  for (const n of ['chest', 'head'] as const) if (k[n]) out[n] = flip(k[n]);
  for (const n of ['arm', 'fore', 'hand'] as const) {
    const [l, r] = [k[`${n}L`], k[`${n}R`]];
    if (r) out[`${n}L`] = flip(r);
    if (l) out[`${n}R`] = flip(l);
    else delete out[`${n}R`];
  }
  return out as Key;
}
interface StrikeKeys {
  rest: Key;
  wind: Key;
  hit: Key;
  recoil: Key;
}
/** One-hand overhead strike: the tool goes up and out over the shoulder (the body leans back and turns, the free arm forward for balance),
 * comes down hard in front (the body leans into it, the knees give, the free arm swings back), a small recoil, back to the hold. */
const TOOL_STRIKE: StrikeKeys = {
  rest: { ...REST2, ...TOOL_HOLD, arc: 0.67 }, // the way back swings out round the head
  wind: { armR: [-2.45, 0, 0.95], foreR: [-0.35, 0, 0], handR: [0.35, 0, 0], chest: [-0.15, 0.28, 0], head: [-0.02, -0.2, 0], armL: [-0.8, 0, -0.35], foreL: [-0.7, 0, 0], hipZ: -0.02, squash: -0.05, arc: 0.45 },
  hit: { armR: [-1.08, 0, 0.25], foreR: [-0.05, 0, 0], handR: [0.28, 0, 0], chest: [0.32, -0.22, 0], head: [-0.12, 0.14, 0], armL: [0.6, 0, -0.5], foreL: [-0.35, 0, 0], footL: 0.07, hipZ: -0.02, squash: 0.07, arc: 0.37 },
  recoil: { armR: [-1.2, 0, 0.33], foreR: [-0.2, 0, 0], handR: [0.36, 0, 0], chest: [0.22, -0.14, 0], head: [-0.06, 0.08, 0], armL: [0.42, 0, -0.42], foreL: [-0.35, 0, 0], footL: 0.07, hipZ: -0.02, squash: -0.02 },
};
/** The smith's blow: the anvil's top is as high as the doll's chin, so the arm works straight ahead of its own shoulder and up beside the head: seen from
 *  that side nothing is before the hammer (square/stallMarks.ts STAND_YAW). The free hand by the anvil. */
const HAMMER_LEFT = { armL: [-0.75, 0, -0.3], foreL: [-0.55, 0, 0] } as const;
const HAMMER_STRIKE: StrikeKeys = {
  rest: { ...HAMMER_LEFT, armR: [-1.4, 0, 0.8], foreR: [-0.5, 0, 0], handR: [0.75, 0, 0], chest: [0.05, 0.06, 0], head: [0.06, -0.04, 0], footL: 0.05 },
  wind: { ...HAMMER_LEFT, armR: [-2.5, 0, 0.75], foreR: [-0.35, 0, 0], handR: [0.45, 0, 0], chest: [-0.1, 0.24, 0], head: [0.08, -0.18, 0], footL: 0.05, squash: -0.05 },
  hit: { ...HAMMER_LEFT, armR: [-2.0, 0, 0.1], foreR: [-0.05, 0, 0], handR: [1.0, 0, 0], chest: [0.08, -0.12, 0], head: [0, 0.08, 0], footL: 0.05, squash: 0.03, arc: 0.1 },
  recoil: { ...HAMMER_LEFT, armR: [-1.98, 0, 0.25], foreR: [-0.05, 0, 0], handR: [1.05, 0, 0], chest: [0.04, -0.1, 0], head: [-0.08, 0.08, 0], footL: 0.05, squash: -0.01 },
};
/** Fist jab with the same timing: cock the fist back, the whole body turns and steps into the blow, a small recoil, back. */
const FIST_STRIKE: StrikeKeys = {
  rest: REST2,
  wind: { armR: [0.35, 0, 0.45], foreR: [-1.9, 0, 0], handR: [0, 0, 0], chest: [-0.05, 0.42, 0], head: [0, -0.32, 0], armL: [-0.9, 0, -0.3], foreL: [-1.0, 0, 0], hipZ: -0.02, squash: 0.03 },
  hit: { armR: [-1.6, 0, -0.18], foreR: [-0.02, 0, 0], handR: [0, 0, 0], chest: [0.16, -0.5, 0], head: [-0.06, 0.4, 0], armL: [0.45, 0, -0.45], foreL: [-1.3, 0, 0], footR: 0.12, hipZ: 0.03, squash: -0.04 },
  recoil: { armR: [-1.4, 0, -0.1], foreR: [-0.35, 0, 0], handR: [0, 0, 0], chest: [0.1, -0.3, 0], head: [-0.03, 0.24, 0], armL: [0.2, 0, -0.4], foreL: [-1.2, 0, 0], footR: 0.12, hipZ: 0.02, squash: 0.02 },
};

/** The same jab with the left fist: the right one holds a thing. */
const FIST_LEFT: StrikeKeys = { rest: mirrorKey(FIST_STRIKE.rest), wind: mirrorKey(FIST_STRIKE.wind), hit: mirrorKey(FIST_STRIKE.hit), recoil: mirrorKey(FIST_STRIKE.recoil) };

/** Writes a strike `ms` into its play (timing from people/strike.ts) onto o, scaled by amp (0 = the rest pose). */
function playStrike(o: Pose, ms: number, durMs: number, S: StrikeKeys, amp: number, walk: number): void {
  const T = strikeTiming(durMs);
  const { phase, k } = strikePhase(ms % T.total, T);
  const [a, b] = phase === 'windup' ? [S.rest, S.wind] : phase === 'strike' ? [S.wind, S.hit] : phase === 'impact' ? [S.hit, S.recoil] : [S.recoil, S.rest];
  mixKeys(o, a, b, strikeEase(phase, k), walk, amp, S.rest);
}

/** THE ANGLER (sheet visposes, 24 Dec). The right fist holds the rod in front of the belly, the right shoulder a little back, so the left hand
 *  can be on the reel: that arm is not a key, it follows the crank (Character reachReel); its angles here only count without the jointed rod. */
const REEL_ARM: Key = { armL: [-0.95, 0, 0.35], foreL: [-0.5, 0, 0.1], handL: [0, 0, 0] };
const READY: Key = { ...REEL_ARM, armR: [-0.87, 0.11, -0.52], foreR: [0, 0, 0], handR: [0.75, -0.16, 0.21], chest: [0, 0.25, 0], head: [-0.02, -0.22, 0], footL: 0.05, hipZ: 0, hipY: 0 };
/** Waiting: the rod low over the water, the look along the line. */
const ANGLE: Key = { ...REEL_ARM, armR: [-0.85, 0.1, -0.5], foreR: [0, 0, 0], handR: [1.0, -0.03, 0.31], chest: [0.03, 0.25, 0], head: [0.05, -0.22, 0], footL: 0.05, hipZ: 0, hipY: 0 };
/** The bite: a start backwards, shoulders up, the rod tight in both hands. */
const BITE: Key = { ...REEL_ARM, armR: [-0.79, 0.16, -0.51], foreR: [0, 0, 0], handR: [0.93, -0.11, 0.21], chest: [-0.28, 0.2, 0], head: [0.16, -0.18, 0], footL: 0.08, footR: -0.03, hipZ: -0.03, hipY: 0, squash: -0.07 };
/** The reel: giving line (leaning after the fish) .. the fish pulls hard (weight on the back foot, the whole doll leans away, rod up). */
const GIVE: Key = { ...REEL_ARM, armR: [-1.09, 0.23, -0.51], foreR: [0, 0, 0], handR: [1.04, -0.03, 0.28], chest: [0.2, 0.2, 0], head: [-0.1, -0.18, 0], footL: 0.06, footR: -0.04, hipZ: 0.03, hipY: 0.03 };
const PULL: Key = { ...REEL_ARM, armR: [-0.62, 0.09, -0.43], foreR: [0, 0, 0], handR: [0.81, -0.12, 0.26], hips: [-0.2, 0, 0], chest: [-0.44, 0.25, 0], head: [0.4, -0.2, 0], footL: 0.12, footR: -0.04, hipZ: -0.04, hipY: 0, squash: 0.02 };
/** The fish comes out of the water: the last big heave, rod high. */
const LAND: Key = { ...REEL_ARM, armR: [-0.91, 0.14, -0.50], foreR: [0, 0, 0], handR: [0.90, -0.08, 0.25], hips: [-0.2, 0, 0], chest: [-0.38, 0.25, 0], head: [0.24, -0.2, 0], footL: 0.12, footR: -0.04, hipZ: -0.04, hipY: 0, squash: -0.07 };
/** One-handed proud: the fish hangs from the left hand up beside the head, the rod stands in the right. */
const SHOW: Key = { armR: [-0.35, 0.22, 0.69], foreR: [0, 0, 0], handR: [-0.22, 0.54, -0.37], armL: [0.6, 0, -2.3], foreL: [0, 0, 0], handL: [0, 0, 0], chest: [-0.06, -0.1, 0.05], head: [-0.06, -0.1, -0.05] };
const CAST: Keys = [
  [0, READY],
  [0.34, { ...REEL_ARM, armR: [-1.63, 0.19, 0.29], foreR: [0, 0, 0], handR: [1.01, 0.18, -0.54], hips: [-0.14, 0, 0], chest: [-0.24, 0.66, 0], head: [0.16, -0.46, 0], footL: 0.12, footR: -0.04, hipZ: -0.04, hipY: 0, squash: 0.03 }],
  [0.44, { ...REEL_ARM, armR: [-1.63, 0.19, 0.29], foreR: [0, 0, 0], handR: [1.01, 0.18, -0.54], hips: [-0.18, 0, 0], chest: [-0.3, 0.7, 0], head: [0.2, -0.5, 0], footL: 0.12, footR: -0.04, hipZ: -0.04, hipY: 0, squash: 0.05 }],
  [0.58, { ...REEL_ARM, armR: [-1.47, 0.7, -0.43], foreR: [0, 0, 0], handR: [1.61, 0.04, 0.13], hips: [0.1, 0, 0], chest: [0.32, -0.1, 0], head: [-0.24, 0.06, 0], footL: 0.08, footR: -0.04, hipZ: 0.05, hipY: 0.04, squash: -0.05 }],
  [0.76, { ...REEL_ARM, armR: [-1.4, 0.6, -0.45], foreR: [0, 0, 0], handR: [1.45, 0.04, 0.18], hips: [0.06, 0, 0], chest: [0.24, 0, 0], head: [-0.16, -0.02, 0], footL: 0.08, footR: -0.04, hipZ: 0.04, hipY: 0.035 }],
  [1, ANGLE],
];

/** At the tap, the lever in the right hand: a step up to the counter, the arm up and out past the big head, the free hand on the bar. */
const TAP: Key = { armR: [-1.75, 0, 0.75], foreR: [-0.35, 0, -0.25], handR: [0, 0, 0], armL: [-1.0, 0, -0.1], foreL: [-0.5, 0, 0], handL: [0, 0, 0], chest: [0.08, -0.12, 0.08], head: [-0.05, 0.06, -0.05], footL: 0.2, footR: 0.2, hipZ: 0.2 };
/** Pulled: the arm comes down with the lever, the whole doll hangs its weight on it and looks into the mug. */
const TAP_PULL: Key = { ...TAP, armR: [-1.3, 0, 0.5], foreR: [-0.8, 0, -0.2], chest: [0.16, 0.14, -0.06], head: [0.1, -0.1, 0.04], hipZ: 0.17, squash: 0.05 };
const [TAP_LEFT, TAP_PULL_LEFT] = [mirrorKey(TAP), mirrorKey(TAP_PULL)];

/** Smooth 0..1 pulse that is on for a part of a slow cycle (for idle glances). */
function pulse(t: number, period: number, seed: number): number {
  const s = Math.sin((t / period) * Math.PI * 2 + seed);
  return s > 0.55 ? Math.min(1, (s - 0.55) / 0.25) : 0;
}

/** WINGS 10 DEC: the wing bones (rig3d.ts wingL / wingR = the whole wing, 2 = the outer upper fan at the wrist, 3 = the lower fan).
 *  At rest (all 0) a wing lies flat and open behind the back; + sweep folds it back round the vertical hinge, lift raises the tip,
 *  fan opens (+) or closes (-) the upper fan, tuck lifts the lower fan. Idle = a slow breath with the tips trailing and now and then
 *  a quick shiver; walking = a beat every two steps (from the stride, so it never slides); in the air, cheering, jumping or dancing
 *  = a fast wide beat; seated = folded back and gathered, the lower fan lifted off the seat; lying = flat; knocked down = drooped. */
export const WING_SWEEP = 0.42;
function wingPose(o: Pose, p: PoseIn): void {
  const t = p.t;
  const s = p.seed;
  let sweep = WING_SWEEP;
  let lift = 0;
  let fan = 0;
  let tuck = 0;
  let lag = 0;
  if (p.gesture === 'death') {
    sweep = 1.2;
    lift = -0.4;
    fan = -0.5;
    tuck = 0.15;
  } else if (p.state === 'lie') {
    // gathered down along the body, so nothing pokes out of the sides of a bed
    sweep = 0;
    lift = -0.55;
    fan = -0.8;
    tuck = 0.2;
  } else if (p.state === 'sit') {
    const b = Math.sin(t * 1.3 + s);
    sweep = 1.02 + b * 0.05;
    lift = 0.06;
    fan = -0.4 + b * 0.03;
    tuck = 0.8;
    lag = 0.1;
  } else {
    const w = p.walkMix;
    const b = Math.sin(t * 1.7 + s);
    const shiver = pulse(t, 5.5, s + 1) * Math.sin(t * 21);
    const f = Math.sin(p.phase * 0.5);
    sweep = WING_SWEEP + (b * 0.17 + shiver * 0.1) * (1 - w) + (0.1 + f * 0.42) * w;
    lift = b * 0.05 * (1 - w) + f * 0.1 * w;
    lag = Math.sin(t * 1.7 + s - 0.9) * 0.14 * (1 - w) + Math.sin(p.phase * 0.5 - 1) * 0.3 * w;
    fan = Math.sin(t * 1.7 + s - 0.5) * 0.06 * (1 - w) - 0.05 * w;
    tuck = -Math.sin(t * 1.7 + s - 1.2) * 0.06 * (1 - w) + Math.sin(p.phase * 0.5 - 1.4) * 0.12 * w;
  }
  const g = p.gesture;
  const dance = g === 'dance1' || g === 'dance2' || g === 'dance3' || g === 'dance4';
  const lively = p.state === 'lie' || g === 'death' ? 0 : Math.max(Math.min(1, Math.max(0, p.air ?? 0)), g === 'cheer' || g === 'jump' ? 1 : dance ? 0.6 : 0);
  if (lively > 0) {
    const q = Math.sin(t * 15);
    sweep += (0.5 + q * 0.5 - sweep) * lively;
    lift += (0.2 - q * 0.16 - lift) * lively;
    lag += (Math.sin(t * 15 - 1.1) * 0.34 - lag) * lively;
    fan += (0.12 - fan) * lively;
    tuck += (Math.sin(t * 15 - 1.6) * 0.2 - tuck) * lively;
  }
  o.rot.wingR = j(0, sweep, lift);
  o.rot.wingL = j(0, -sweep, -lift);
  o.rot.wingR2 = j(0, lag, fan);
  o.rot.wingL2 = j(0, -lag, -fan);
  o.rot.wingR3 = j(0, lag * 0.8, tuck);
  o.rot.wingL3 = j(0, -lag * 0.8, -tuck);
}

/** A seated skirt lies nearly flat round the hips, its hem on the seat (character.ts LAP_FLAT). */
const LAP_TILT = -0.1;
/** One hop of a cheer (s). */
const HOP_S = 0.45;

/** Chest-deep: a breaststroke while it moves (reach, sweep wide, pull in), small wide sculls while it treads water; the legs flutter behind. */
function swimPose(r: Pose['rot'], t: number, swim: number, go: number): void {
  const mix = (a: Joint, x: number, y: number, z: number): void => {
    a.x += (x - a.x) * swim;
    a.y += (y - a.y) * swim;
    a.z += (z - a.z) * swim;
  };
  const beat = t * (3 + 2.5 * go);
  const open = 0.5 - 0.5 * Math.cos(beat); // 0 = reaching ahead, 1 = swept wide
  const x = -1.35 + 0.2 * open;
  const z = 0.1 + (0.45 + 0.6 * go) * open + 0.45 * (1 - go);
  mix(r.armL, x, 0, -z);
  mix(r.armR, x, 0, z);
  mix(r.foreL, -0.15 - 0.35 * open, 0, 0);
  mix(r.foreR, -0.15 - 0.35 * open, 0, 0);
  const kick = Math.sin(t * (4 + 5 * go)) * (0.22 + 0.13 * go);
  mix(r.thighL, 0.15 + 0.2 * go + kick, 0, 0);
  mix(r.thighR, 0.15 + 0.2 * go - kick, 0, 0);
  mix(r.shinL, 0.35, 0, 0);
  mix(r.shinR, 0.35, 0, 0);
  mix(r.hips, 0.06 + 0.2 * go, 0, Math.sin(t * 1.3) * 0.04);
  mix(r.head, -0.04 - 0.16 * go, r.head.y, 0);
}

/** The gestures done with what the right hand holds: that hand does not keep its hold (HOLDS, TOOL_HOLD) while they play. */
const WITH_HELD: ReadonlySet<Gesture> = new Set<Gesture>(['swing', 'hammer', 'chop', 'slash1', 'slash2', 'slash3', 'cast', 'angle', 'bite', 'reel', 'land', 'showfish', 'toast', 'knit', 'death']);
/** Both hands (or the working one) are needed: a tool is put away for as long as it lasts. */
const EMPTY_HANDS: ReadonlySet<Gesture> = new Set<Gesture>(['holdup', 'pour', 'stir']);
/** Played by the right hand alone. */
const RIGHT_HANDED: ReadonlySet<Gesture> = new Set<Gesture>(['wave', 'talk', 'drum', 'call', 'eat', 'drink', 'kiss', 'point', 'bow']);
/** One bite or sip: hand to the mouth and back, then a rest (s). */
export const EAT_CYCLE_S = 1.61;
export const usesHeld = (g: Gesture, id?: HoldId): boolean => WITH_HELD.has(g) || EMPTY_HANDS.has(g) || (g === 'drink' && id === 'mug');
/** The thing in the hand is out of sight during this gesture. */
export const putsAway = (g: Gesture | null, id?: HoldId): boolean => g !== null && EMPTY_HANDS.has(g) && !(g === 'stir' && id === 'ladle');

/** REST 27 DEC: the arm hangs down beside the body, the tool (or sword) out ahead of it (held3d.ts LOW). */
export const LOW_HOLD = {
  tool: { armR: [0.05, 0, 0.3], foreR: [-0.12, 0, 0] },
  sword: { armR: [0.05, 0, 0.4], foreR: [-0.12, 0, 0] },
} as const;
/** Lowers (or, while a blow starts, still raises) the arm by p.low. */
function lowArm(r: Pose['rot'], p: PoseIn, w: number): void {
  const k = p.low ?? 0;
  if (k <= 0 || !(p.tool || p.sword)) return;
  const L = p.sword ? LOW_HOLD.sword : LOW_HOLD.tool;
  const s = w > 0 ? Math.sin(p.phase) * w : 0;
  const mix = (a: Joint, x: number, y: number, z: number): Joint => j(a.x + (x - a.x) * k, a.y + (y - a.y) * k, a.z + (z - a.z) * k);
  r.armR = mix(r.armR, L.armR[0] - s * 0.16, L.armR[1], L.armR[2]);
  r.foreR = mix(r.foreR, L.foreR[0], L.foreR[1], L.foreR[2]);
  r.handR = mix(r.handR, 0, 0, 0);
}

/** The arms round what they hold, standing, walking or seated. */
function holdPose(r: Pose['rot'], p: PoseIn): void {
  const w = p.state === 'idle' ? p.walkMix : 0;
  // O20: the tool arm only bobs a little with the stride.
  if (p.tool || p.sword) {
    const H = p.sword ? SWORD_HOLD : TOOL_HOLD;
    const s = w > 0 ? Math.sin(p.phase) * w : 0;
    r.armR = j(H.armR[0] - s * 0.1, H.armR[1], H.armR[2]);
    r.foreR = j(H.foreR[0] + Math.cos(2 * p.phase - 3.2) * 0.07 * w, H.foreR[1], H.foreR[2]);
    r.handR = j(...H.handR);
    lowArm(r, p, w);
  }
  // HAND 25 DEC: the arm out with what it carries, rocking a little with the stride.
  for (const side of ['R', 'L'] as const) {
    const id = side === 'R' ? p.hold : (p.holdL ?? (p.worn && !p.lute ? WORN_HOLDS[p.worn]?.as : undefined));
    if (!id) continue;
    const { arm, fore } = HOLDS[id];
    const m = side === 'R' ? 1 : -1;
    const s = w > 0 ? Math.sin(p.phase) * w * m : 0;
    r[`arm${side}`] = j(arm[0] - s * 0.09, arm[1] * m, arm[2] * m);
    r[`fore${side}`] = j(fore[0] + Math.cos(2 * p.phase - 3.2) * 0.05 * w, fore[1] * m, fore[2] * m);
    r[`hand${side}`] = j();
  }
}

export function poseFor(p: PoseIn): Pose {
  const o = blank();
  const r = o.rot;
  const t = p.t;
  // ---- base state ----
  if (p.state === 'sit') {
    // Knees and feet forward on the seat (blocky/seatLegs.ts sets the boots on the cushion); it lands, sinks in and comes back up.
    const land = p.st === undefined ? 0 : Math.exp(-p.st * 7) * Math.sin(Math.min(p.st, 1.2) * 13);
    const breath = Math.sin(t * 1.9 + p.seed);
    r.thighL.x = r.thighR.x = -1.5;
    r.shinL.x = r.shinR.x = 1.38;
    r.thighL.z = -0.06;
    r.thighR.z = 0.06;
    o.squash = land * 0.11 - breath * 0.01;
    o.lap = 1;
    r.chest.x = 0.04 + breath * 0.014 + land * 0.2;
    r.head.x = -land * 0.12;
    r.armL.x = r.armR.x = -0.45;
    r.foreL.x = r.foreR.x = -0.75;
    r.armL.z = -0.1;
    r.armR.z = 0.1;
    r.head.y = pulse(t, 7, p.seed) * 0.35 * (p.seed % 2 ? 1 : -1);
    r.skirt.x = LAP_TILT;
    r.cape.x = 0.25;
  } else if (p.state === 'lie') {
    r.hips.x = -Math.PI / 2;
    r.armL.z = -0.12;
    r.armR.z = 0.12;
    r.chest.x = Math.sin(t * 1.4) * 0.01;
    r.cape.x = 0.05;
  } else {
    // Idle: breathing (the chest swells, the shoulders and hands follow a little later), a slow weight shift, an occasional glance aside.
    const w = p.walkMix;
    const calm = 1 - w;
    const breath = Math.sin(t * 2.1 + p.seed);
    const late = Math.sin(t * 2.1 + p.seed - 0.7);
    const shift = Math.sin(t * 0.7 + p.seed);
    o.squash = -breath * 0.011 * calm;
    r.chest.x = breath * 0.014 * calm;
    r.hips.z = shift * 0.035 * calm;
    r.thighL.z = r.thighR.z = -r.hips.z; // the feet stay flat where they are
    r.chest.z = -shift * 0.05 * calm;
    r.head.z = shift * 0.03 * calm;
    r.head.y = (pulse(t, 6.5, p.seed) * 0.4 * (p.seed % 2 ? 1 : -1) - pulse(t, 9, p.seed + 2) * 0.3) * calm;
    r.head.x = late * 0.02 * calm;
    r.armL.z = -ARM_OUT - late * 0.03 * calm;
    r.armR.z = ARM_OUT + late * 0.03 * calm;
    r.armL.x = Math.sin(t * 0.7 + p.seed - 0.8) * 0.05 * calm;
    r.armR.x = -r.armL.x;
    r.handL.z = ARM_LEVEL;
    r.handR.z = -ARM_LEVEL;
    r.foreL.x = r.foreR.x = -0.12 - late * 0.03 * calm;
    // Walk, mixed in: the legs from the way walked (people/stride.ts), the rest answers them: the shoulders turn against the hips, the
    // elbows bend on the way forward, head, skirt and cape trail behind the hop.
    if (w > 0) {
      const stride = p.stride ?? STRIDE_PX / 32;
      /** 0 = a guest's stroll, 1 = the own quick walk. */
      const pace = Math.min(1, Math.max(0, (stride - 0.8) / 0.4));
      const busy = p.carry ? 0.62 : 1; // with a tray: small careful steps
      const L = strideLegs(p.phase, stride, (p.step ?? 1) * (p.carry ? 0.88 : 1));
      const c = Math.cos(p.phase + 0.5); // + = the left leg is in front
      const hop = Math.cos(2 * p.phase - 2.4); // + = in the air (twice a cycle)
      const lag = Math.cos(2 * p.phase - 3.5);
      const add = (jt: Joint, x: number, y = 0, z = 0): void => {
        jt.x += x * w;
        jt.y += y * w;
        jt.z += z * w;
      };
      // Letting go mid-step: the feet come back under the body through the air, not over the floor.
      const home = 4 * w * calm * 0.3;
      add(r.thighL, L.thighL - home * (L.thighL > -0.5 ? 1 : 0));
      add(r.shinL, L.shinL + 2 * home * (L.thighL > -0.5 ? 1 : 0));
      add(r.thighR, L.thighR - home * (L.thighR > -0.5 ? 1 : 0));
      add(r.shinR, L.shinR + 2 * home * (L.thighR > -0.5 ? 1 : 0));
      o.hip.y += L.hipY * w;
      const swing = (0.42 + 0.33 * pace) * busy;
      add(r.armL, c * swing - 0.05);
      add(r.armR, -c * swing - 0.05);
      add(r.foreL, -0.35 - 0.4 * pace + Math.cos(p.phase - 0.1) * 0.3);
      add(r.foreR, -0.35 - 0.4 * pace - Math.cos(p.phase - 0.1) * 0.3);
      const side = Math.sin(p.phase + 0.8); // + = over the left foot
      add(r.chest, (0.05 + 0.07 * pace) * busy, -c * 0.16 * busy, side * 0.05 * busy);
      add(r.head, (-0.04 - 0.05 * pace) * busy + lag * 0.03, c * 0.1 * busy, -side * 0.035 * busy);
      o.squash += -hop * 0.018 * w * busy;
      add(r.skirt, 0.05 * pace + lag * 0.05, 0, -side * 0.07);
      add(r.cape, 0.2 + 0.14 * pace + lag * 0.09);
    }
    if (p.swim) swimPose(r, t + p.seed, p.swim, p.stroke ?? 0);
    if (p.lute && p.state === 'idle' && !p.carry && !p.gesture && !w && !p.tool && !p.sword && (p.air ?? 0) < 0.02) {
      // Bring the soundboard across the chest. Two soft strokes, then rest on the strings.
      const beat = (t + p.seed * 0.37) % 4;
      const stroke = beat < 1.2 ? Math.sin(beat * Math.PI / 0.6) ** 2 : 0;
      r.armL = j(-0.74);
      r.foreL = j(-1.38);
      r.handL = j(2.12, 0.04, 1.27);
      r.armR = j(-1.04 + stroke * 0.53, 0, -0.53);
      r.foreR = j(-0.82 + stroke * 0.2, 0, -0.58);
      r.handR.z = -0.38 + stroke * 0.34;
      r.head.x += 0.06 + stroke * 0.045;
      r.head.y *= 0.25;
    }
  }
  if (p.state !== 'lie' && !p.carry) holdPose(r, p);
  // ---- arms busy: carrying the tray or a gesture ----
  if (p.carry && p.state !== 'lie') {
    r.armL.x = r.armR.x = -0.95;
    r.foreL.x = r.foreR.x = -0.75;
    r.armL.z = -0.18;
    r.armR.z = 0.18;
    r.armL.y = -0.2;
    r.armR.y = 0.2;
    r.handL.z = r.handR.z = 0;
  }
  const holding = !p.carry && p.state !== 'lie' && (p.tool || p.sword || p.hold !== undefined);
  const kept = holding && p.gesture && !usesHeld(p.gesture, p.hold) ? { arm: r.armR, fore: r.foreR, hand: r.handR } : null;
  if (kept) [r.armR, r.foreR, r.handR] = [{ ...r.armR }, { ...r.foreR }, { ...r.handR }];
  if (p.gesture) r.handR.z = 0;
  switch (p.gesture) {
    case 'wave': {
      // Up and out beside the big head, the hand swings from the elbow, the shoulder and the body go along a little.
      const beat = Math.sin((p.gt ?? t) * 11);
      r.armR.z = 1.8 + beat * 0.08;
      r.armR.x = -0.25;
      r.foreR.z = 0.5 + beat * 0.45;
      r.foreR.x = -0.1;
      r.handR.z = Math.sin((p.gt ?? t) * 11 - 0.8) * 0.3;
      r.chest.z += 0.06;
      r.head.z = -0.1 + beat * 0.02;
      break;
    }
    case 'cheer': {
      // Hops: a short crouch, up with both arms thrown high and wide, a soft landing. The arms make a V beside the big head.
      const q = ((p.gt ?? t) % HOP_S) / HOP_S;
      const air = q > 0.2 && q < 0.8 ? (q - 0.2) / 0.6 : 0;
      const up = 4 * air * (1 - air);
      const low = q < 0.2 ? Math.sin((q / 0.2) * Math.PI) : q > 0.8 ? Math.sin(((q - 0.8) / 0.2) * Math.PI) : 0;
      r.armL.z = -1.9 - up * 0.2 + low * 0.35;
      r.armR.z = -r.armL.z;
      r.armL.x = r.armR.x = -0.15;
      r.foreL.x = r.foreR.x = -0.1;
      r.foreR.z = 0.75 - up * 0.35;
      r.foreL.z = -r.foreR.z;
      if (p.state !== 'sit' && p.state !== 'lie') {
        const still = 1 - p.walkMix;
        const g = plantLegs(flatHip(-low * 0.075), -low * 0.075);
        for (const n of ['L', 'R'] as const) {
          r[`thigh${n}`].x = r[`thigh${n}`].x * p.walkMix + (g.thigh - up * 0.35) * still;
          r[`shin${n}`].x = r[`shin${n}`].x * p.walkMix + (g.shin + up * 0.7) * still;
        }
        o.hip.y += (up * 0.13 + flatHip(-low * 0.075)) * still;
        o.hip.z -= low * 0.075 * still;
        r.chest.x = low * 0.16 - up * 0.06;
        o.squash = low * 0.07 - up * 0.045;
        r.skirt.x = 0;
      }
      r.head.x = -0.15;
      break;
    }
    case 'holdup': {
      // F2 THE CATCH: both arms straight up under the fish, a slow proud sway (no hop: the fish stays on the hands).
      const sway = Math.sin(t * 2) * 0.04;
      r.armL.z = -2.85 + sway;
      r.armR.z = 2.85 + sway;
      r.armL.x = r.armR.x = -0.12;
      r.head.x = -0.12;
      break;
    }
    case 'eat':
    case 'drink': {
      // The right hand comes up to the mouth every EAT_CYCLE_S and stays a moment. From the start of the gesture: one sip is one whole movement.
      const k = Math.max(0, Math.sin(((p.gt ?? t) / EAT_CYCLE_S) * Math.PI * 2));
      const up = Math.min(1, k * 1.6);
      r.armR.x = -0.45 - up * 0.95;
      r.foreR.x = -0.75 - up * (p.gesture === 'eat' ? 0.15 : 0.4);
      r.armR.z = 0.12 + up * 0.05;
      r.armR.y = -up * 0.35;
      r.head.x = p.gesture === 'drink' ? -up * 0.25 : up * 0.06;
      break;
    }
    case 'talk': {
      // TAVERN 10 DEC table talk: the right hand tells the story, the head nods along (seeded so two talkers never move in step).
      const s = p.seed;
      r.armR.x = -0.55 + Math.sin(t * 4.1 + s) * 0.2;
      r.foreR.x = -1.1 + Math.sin(t * 5.3 + s * 1.7) * 0.35;
      r.armR.z = 0.3 + Math.sin(t * 3.2 + s) * 0.12;
      r.armR.y = -0.2;
      r.head.x = Math.sin(t * 7.5 + s) * 0.07;
      r.head.z = Math.sin(t * 2.1 + s) * 0.06;
      break;
    }
    case 'toast': {
      // TAVERN 10 DEC: the mug goes up and in (0.3 s), a small forward bump at the clink, down from 1.2 s (TOAST_POSE_S).
      const gt = p.gt ?? 0;
      const k = gt < 0.3 ? gt / 0.3 : gt < 1.2 ? 1 : Math.max(0, 1 - (gt - 1.2) / (TOAST_POSE_S - 1.2));
      const bump = gt > 0.5 && gt < 0.75 ? Math.sin(((gt - 0.5) / 0.25) * Math.PI) : 0;
      // It starts and ends just over the table top (a big mug at a hanging arm went through it), and goes up beside the face.
      r.armR.x = -1.4 - 0.65 * k - bump * 0.18;
      r.foreR.x = -0.8 + 0.35 * k;
      r.armR.z = 0.45;
      r.head.x = -0.12 * k;
      break;
    }
    case 'drum': {
      // D6 waiting a while: the right hand rests on the table and the fingers drum in bursts; the eyes wander to the bar and back.
      const s = p.seed;
      const burst = Math.sin(t * 1.4 + s) > -0.2 ? Math.max(0, Math.sin(t * 17)) : 0;
      r.armR.x = -0.55;
      r.foreR.x = -1.05 + burst * 0.16;
      r.armR.z = 0.16;
      r.handR.x = -burst * 0.3;
      r.head.y = Math.sin(t * 0.8 + s) * 0.45;
      r.head.x = -0.05;
      break;
    }
    case 'call': {
      // D6 waiting long: head up toward the bar, and every WAIT_CALL_EVERY_S a wave of WAIT_CALL_WAVE_S (else the hand half raised).
      const ph = (t + p.seed * 0.37) % WAIT_CALL_EVERY_S;
      const up = ph < WAIT_CALL_WAVE_S ? Math.sin((ph / WAIT_CALL_WAVE_S) * Math.PI) : 0;
      r.head.x = -0.22;
      r.head.z = -0.05 * up;
      r.armR.z = 0.5 + up * 2.0;
      r.armR.x = -0.5 + up * 0.3;
      r.foreR.x = -0.6 + up * 0.4;
      r.foreR.z = up * Math.sin(t * 11) * 0.45;
      break;
    }
    case 'warm': {
      // D6 WET FISHER: both hands up in front of the mouth, rubbed together, a breath blown on them now and then, a cold shiver.
      const rub = Math.sin(t * 9 + p.seed);
      const blow = pulse(t, 3.2, p.seed);
      r.armL.x = r.armR.x = -0.95 - blow * 0.25;
      r.foreL.x = r.foreR.x = -1.15 - blow * 0.15;
      r.armL.z = -0.38;
      r.armR.z = 0.38;
      r.armL.y = 0.25 + rub * 0.08;
      r.armR.y = -0.25 + rub * 0.08;
      r.chest.z = Math.sin(t * 38) * 0.018;
      r.head.x = 0.08 + blow * 0.1;
      break;
    }
    case 'knit': {
      // D6 KNITTING GRAN: both hands together in front, the needles click in turn, the head bent over the work.
      const k = Math.sin(t * 6.5 + p.seed);
      r.armL.x = r.armR.x = -0.62;
      r.foreL.x = -1.2 - k * 0.12;
      r.foreR.x = -1.2 + k * 0.12;
      r.armL.z = 0.22;
      r.armR.z = -0.22;
      r.head.x = 0.22;
      r.head.y = Math.sin(t * 0.5 + p.seed) * 0.08;
      break;
    }
    case 'stir': {
      // One round in 0.7 s: the shoulder draws the circle, the elbow stays bent, the head looks into the pan.
      const a = ((p.gt ?? t) / 0.7) * Math.PI * 2;
      r.armR.x = -0.85 + Math.sin(a) * 0.2;
      r.armR.y = Math.cos(a) * 0.3;
      r.foreR.x = -0.75 - Math.sin(a) * 0.22;
      r.armL.x = -0.3;
      r.foreL.x = -0.5;
      r.head.x = 0.2;
      r.chest.x = 0.06;
      break;
    }
    case 'slash1':
    case 'slash2':
    case 'slash3':
    case 'swing': {
      // One play over its time (it loops while the gesture is held without a time).
      const dur = p.gdur ?? ACTION_MS[p.gesture] / 1000;
      playKeys(o, ((p.gt ?? 0) % dur) / dur, p.gesture === 'swing' && p.sword ? SWING_HELD : (p.gesture !== 'swing' && KIND_SLASHES[p.kind ?? 'sword']?.[p.gesture]) || ACTIONS[p.gesture], p.walkMix);
      break;
    }
    case 'cast': {
      if (p.state !== 'idle') break;
      playKeys(o, Math.min(1, (p.gt ?? 0) / (CAST_POSE_MS / 1000)), CAST, p.walkMix);
      break;
    }
    case 'angle': {
      const { x: bx } = r.chest;
      const look = r.head.y;
      mixKeys(o, ANGLE, ANGLE, 0, p.walkMix);
      r.chest.x += bx;
      r.head.y += look * 0.6;
      break;
    }
    case 'bite': {
      // It jumps back past the pose and settles; the rod trembles while the bobber is gone.
      const at = p.gt ?? 1;
      mixKeys(o, ANGLE, BITE, 1 + 0.45 * Math.exp(-at * 9) * Math.cos(at * 22), p.walkMix);
      r.armR.x += Math.sin(at * 38) * 0.025;
      break;
    }
    case 'reel': {
      const pull = Math.min(1, Math.max(0, p.pull ?? 0));
      mixKeys(o, GIVE, PULL, pull, p.walkMix);
      // Fighting: the body rocks with the fish, harder the tighter the line.
      const at = p.gt ?? t;
      r.chest.z += Math.sin(at * 6.3) * 0.08 * pull;
      r.chest.x += Math.sin(at * 9) * 0.05;
      r.armR.x += Math.sin(at * 7.7) * 0.05 * pull;
      break;
    }
    case 'land': {
      const at = p.gt ?? 1;
      mixKeys(o, PULL, LAND, 1 + 0.35 * Math.exp(-at * 7) * Math.sin(at * 16), p.walkMix);
      break;
    }
    case 'showfish': {
      const at = p.gt ?? 1;
      const { x: bx } = r.chest;
      mixKeys(o, SHOW, SHOW, 0, p.walkMix);
      r.chest.x += bx;
      // Up with a little overshoot, then a slow proud sway.
      r.armL.z -= 0.25 * Math.exp(-at * 6) * Math.sin(at * 14);
      r.chest.z += Math.sin(t * 2) * 0.03;
      break;
    }
    case 'pour': {
      if (p.state !== 'idle') break;
      const breath = r.chest.x;
      mixKeys(o, p.left ? TAP_LEFT : TAP, p.left ? TAP_PULL_LEFT : TAP_PULL, Math.min(1, Math.max(0, p.pull ?? 0)), p.walkMix);
      r.chest.x += breath;
      break;
    }
    case 'hammer':
      playStrike(o, (p.gt ?? 0) * 1000, ACTION_MS.hammer, HAMMER_STRIKE, Math.min(1, Math.max(0, p.amp ?? 1)), p.walkMix);
      break;
    case 'chop':
    case 'punch': {
      // O20: one strike fitted into the gesture's time (the tool's cooldown); loops while held without a time.
      const durMs = (p.gdur ?? ACTION_MS[p.gesture] / 1000) * 1000;
      playStrike(o, (p.gt ?? 0) * 1000, durMs, p.gesture === 'chop' ? TOOL_STRIKE : kept ? FIST_LEFT : FIST_STRIKE, Math.min(1, Math.max(0, p.amp ?? 1)), p.walkMix);
      break;
    }
    case 'death': {
      // Knocked down: sits down hard, legs out, slumped forward, head and arms hanging.
      for (const n of JOINTS) r[n] = j();
      o.hip.y = -0.36;
      r.thighL.x = r.thighR.x = -1.45;
      r.thighL.z = -0.18;
      r.thighR.z = 0.22;
      r.shinL.x = 0.15;
      r.shinR.x = 0.3;
      r.chest.x = 0.55;
      r.chest.z = 0.08;
      r.head.x = 0.5;
      r.head.z = 0.15;
      r.armL.x = -0.35;
      r.armR.x = -0.2;
      r.armL.z = -0.35;
      r.armR.z = 0.4;
      r.foreL.x = r.foreR.x = -0.2;
      r.skirt.x = LAP_TILT;
      o.lap = 1;
      r.cape.x = 0.1;
      break;
    }
    case 'floorsit': {
      // D8: sits down on the ground, legs out, leaning back on both hands (a seat or a bed keeps its own pose).
      if (p.state !== 'idle') break;
      o.hip.y = 0.13 - BLOCKY.hipY; // the pelvis comes to rest on the floor
      r.hips.z = 0;
      r.thighL.x = r.thighR.x = -1.5;
      r.thighL.z = -0.16;
      r.thighR.z = 0.16;
      r.shinL.x = 0.08;
      r.shinR.x = 0.16;
      r.chest.x = -0.12;
      r.head.x = 0.04;
      r.armL.x = r.armR.x = 0.45;
      r.armL.z = -0.4;
      r.armR.z = 0.4;
      r.foreL.x = r.foreR.x = -0.05;
      r.skirt.x = LAP_TILT;
      o.lap = 1;
      r.cape.x = 0.1;
      break;
    }
    default:
      // EMOTES 3D (4 Dec): laugh, the four dances, blow kiss and star jump (people/emotePoses.ts); lying never emotes.
      if (isEmoteGesture(p.gesture) && p.state !== 'lie') applyEmote(o, p.gesture, p.gt ?? 0, p.state === 'sit');
      break;
  }
  if (!kept && holding && p.gesture) lowArm(r, p, 0);
  if (kept) {
    // GRIP 27 DEC: a full hand keeps its hold; the free one waves, points and eats (a waved pickaxe went through the head).
    if (RIGHT_HANDED.has(p.gesture!)) {
      r.armL = j(r.armR.x, -r.armR.y, -r.armR.z);
      r.foreL = j(r.foreR.x, -r.foreR.y, -r.foreR.z);
      r.handL = j(r.handR.x, -r.handR.y, -r.handR.z);
      r.head.y *= -1;
      r.head.z *= -1;
    }
    r.armR = kept.arm;
    r.foreR = kept.fore;
    r.handR = kept.hand;
  }
  if (!o.lap && p.state === 'idle') {
    // The cloth gives way: a leg in front lifts the front of the skirt, one behind the back.
    const { front, back } = hemPush({ thigh: r.thighL.x, shin: r.shinL.x }, { thigh: r.thighR.x, shin: r.shinR.x });
    r.skirt.x -= (front + back) * 1.9;
    o.stretch = (front - back) * 0.85;
  }
  wingPose(o, p);
  return o;
}

export interface Face {
  /** 1 = eyes open, ~0.1 = shut. */
  eyes: number;
  joy: boolean;
  mouth: 'flat' | 'smile' | 'o' | 'sad';
  /** Brow tilt (radians, + = inner ends up: worried). */
  brow: number;
  browY: number;
  /** Doll brows (r3): shown only when a mood or gesture needs them (tilted, raised); neutral and happy faces have none. */
  browShow: boolean;
}

export function faceFor(mood: Mood, gesture: Gesture | null, blink: boolean, t: number): Face {
  const f: Face = { eyes: blink ? 0.12 : 1, joy: false, mouth: 'flat', brow: 0, browY: 0, browShow: false };
  switch (mood) {
    case 'happy':
      f.mouth = 'smile';
      f.browY = 0.012;
      break;
    case 'sad':
      f.mouth = 'sad';
      f.brow = 0.35;
      f.eyes = blink ? 0.12 : 0.8;
      break;
    case 'surprised':
      f.mouth = 'o';
      f.browY = 0.03;
      f.eyes = 1.15;
      break;
    case 'angry':
      f.mouth = 'sad';
      f.brow = -0.38;
      f.browY = -0.008;
      break;
    case 'sleep':
      f.eyes = 0.1;
      f.browY = -0.01;
      break;
    default:
      break;
  }
  if (gesture === 'cheer' || gesture === 'holdup' || gesture === 'showfish' || gesture === 'land') {
    f.joy = true;
    f.mouth = 'o';
  } else if (gesture === 'wave') {
    f.mouth = 'smile';
  } else if (gesture === 'bite') {
    f.mouth = 'o';
    f.eyes = 1.15;
  } else if (gesture === 'reel') {
    f.mouth = 'o';
  } else if (gesture === 'eat') {
    f.mouth = Math.sin(t * 14) > 0 ? 'o' : 'flat';
  } else if (gesture === 'talk') {
    f.mouth = Math.sin(t * 16) > 0.1 ? 'o' : 'smile';
  } else if (gesture === 'toast') {
    f.joy = true;
    f.mouth = 'smile';
  } else if (gesture === 'drum') {
    // D6: a little impatient (brows a touch worried), mouth shut.
    f.mouth = 'flat';
    f.brow = 0.18;
  } else if (gesture === 'call') {
    f.mouth = Math.sin(t * 6) > 0.3 ? 'o' : 'flat';
    f.brow = 0.3;
    f.browY = 0.02;
  } else if (gesture === 'warm') {
    f.mouth = 'o';
    f.eyes = blink ? 0.12 : 0.75;
  } else if (gesture === 'knit' || gesture === 'stir' || gesture === 'hammer') {
    f.mouth = 'smile';
    f.eyes = blink ? 0.12 : 0.6;
  } else if (gesture === 'swing' || gesture === 'chop' || gesture === 'punch' || gesture === 'slash1' || gesture === 'slash2' || gesture === 'slash3') {
    f.mouth = 'o';
    f.brow = -0.25;
  } else if (gesture === 'laugh') {
    // A chuckle: happy shut eyes, the mouth pops open with every "ha".
    f.joy = true;
    f.mouth = Math.sin(t * 20) > -0.2 ? 'o' : 'smile';
  } else if (gesture === 'jump') {
    f.joy = true;
    f.mouth = 'o';
  } else if (gesture === 'kiss') {
    f.mouth = 'o';
  } else if (gesture === 'yawn') {
    f.mouth = 'o';
    f.eyes = 0.1;
  } else if (gesture === 'bow' || gesture === 'point' || gesture === 'floorsit') {
    f.mouth = 'smile';
  } else if (gesture === 'shrug') {
    f.browY = 0.03;
  } else if (gesture === 'dance1' || gesture === 'dance2' || gesture === 'dance3' || gesture === 'dance4') {
    f.mouth = 'smile';
  } else if (gesture === 'death') {
    f.eyes = 0.1;
    f.mouth = 'sad';
    f.brow = 0.3;
  }
  if (f.joy) f.eyes = 0;
  f.browShow = f.brow !== 0 || f.browY >= 0.02;
  return f;
}
