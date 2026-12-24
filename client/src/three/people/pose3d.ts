// 3D avatar poses (pure maths, no three.js): joint angles for idle, walk, sit, lie, carrying the tray and the gestures
// (wave, cheer, eat, drink), the one-shot ACTIONS (swing, chop, punch: they play once over ACTION_MS, or loop while held without
// a time) and the death slump, plus the face (blink, mood). Angles in radians; +rx tilts an up bone forward and swings a down
// bone (leg, arm) back. The figure faces +z. Character blends toward these every frame (fast for actions), so changes never jump.
// O20: 'chop' is the ONE tool strike (pickaxe, axe, shovel) and 'punch' the fist, both timed by people/strike.ts (wind-up, strike,
// impact, return fitted into the tool's cooldown); a held tool (PoseIn.tool) is carried upright at the side between strikes.
import { strikeEase, strikePhase, strikeTiming } from './strike.ts';
import { applyEmote, ARM_OUT, isEmoteGesture, type EmoteGesture } from './emotePoses.ts';

import { BLOCKY } from './blocky/proportions.ts';

export type BodyState = 'idle' | 'walk' | 'sit' | 'lie';
/** TAVERN 10 DEC: 'talk' = hands that tell a story (table talk), 'toast' = the mug raised, clinked and lowered (tavern/tableLife.ts, TOAST_S). */
export type Gesture = 'wave' | 'cheer' | 'holdup' | 'eat' | 'drink' | ActionGesture | 'death' | 'talk' | 'toast' | 'floorsit' | GuestGesture | EmoteGesture;
/** D6 (owner 14 Dec) tavern guests: the waiting posture (shared waitPosture.ts: 'drum' = fingers tap the table and the eyes wander,
 *  'call' = head up and a wave now and then) and the odd guests' gags ('warm' = rubs and blows on cold hands, 'knit'). Loops.
 *  R22-KITCHEN-3 'stir': the player's own arm goes round over the pan (also scrubbing at the sink). */
export type GuestGesture = 'drum' | 'call' | 'warm' | 'knit' | 'stir';
/** D6: the 'call' posture waves for this long (s) at the start of every WAIT_CALL_EVERY_S. */
export const WAIT_CALL_WAVE_S = 1.2;
export const WAIT_CALL_EVERY_S = 3;
/** TAVERN 10 DEC: one toast's length (s): up 0.3, the clink at about 0.6, down from 1.2. */
export const TOAST_POSE_S = 1.6;
export type ActionGesture = 'swing' | 'chop' | 'punch' | 'slash1' | 'slash2' | 'slash3';

/** How long one action plays (ms): call character.gesture(g, ACTION_MS[g]) on every hit, dig or punch. */
export const ACTION_MS: Readonly<Record<ActionGesture, number>> = { swing: 260, chop: 400, punch: 250, slash1: 300, slash2: 300, slash3: 440 };

/** Joint blend rate (1/s) toward the pose: actions snap (the arc must read in 1/4 s), the death slump falls, the rest eases. */
export function gestureBlend(g: Gesture | null): number {
  if (g === 'chop' || g === 'punch') return 60; // the strike is timed to the ms: follow it (one frame at 60 fps = the pose itself)
  if (g === 'swing') return 45;
  if (g === 'slash1' || g === 'slash2' || g === 'slash3') return 55;
  if (g === 'death') return 9;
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
  /** O20: a tool (pickaxe, axe, shovel) is in the right hand: carried upright at the side (TOOL_HOLD), the right arm hardly swings. */
  tool?: boolean;
  /** FIXLIST S-4: a sword is in the right hand: carried upright at the side (SWORD_HOLD), the blade never drags on the floor. */
  sword?: boolean;
  /** Wandering Bard hand piece, with the opposite hand free to play. */
  lute?: boolean;
  /** Seconds the gesture lasts (a strike fits the tool's cooldown); unknown = ACTION_MS. */
  gdur?: number;
  /** 0..1 how big a strike plays (reduced motion = a small nudge); default 1. */
  amp?: number;
  /** WINGS 10 DEC: 0..1 how much the figure is in the air (a jump or a fall): worn wings beat fast. Unknown = 0. */
  air?: number;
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
}

const j = (x = 0, y = 0, z = 0): Joint => ({ x, y, z });
function blank(): Pose {
  const rot = {} as Record<JointName, Joint>;
  for (const n of JOINTS) rot[n] = j();
  return { rot, hip: j() };
}

/** 0..1 eased (smoothstep) over [a, b] of p. */
function seg(p: number, a: number, b: number): number {
  const k = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

type Key = Partial<Record<JointName, readonly [number, number, number]>> & { hipY?: number };
type Keys = readonly (readonly [number, Key])[];

/**
 * An action as key poses at fractions of its time: rest -> wind-up (anticipation) -> strike (fast) -> follow-through -> rest.
 * Each key holds absolute joint angles for the joints it names; joints neither key names keep the base pose.
 */
function playKeys(o: Pose, p: number, keys: Keys): void {
  const base = { ...o.rot };
  const at = (k: Key, n: JointName): Joint => {
    const v = k[n];
    return v ? j(v[0], v[1], v[2]) : base[n];
  };
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1]![0]) i++;
  const [ta, ka] = keys[i]!;
  const [tb, kb] = keys[i + 1]!;
  const f = seg(p, ta, tb);
  for (const n of JOINTS) {
    if (!(n in ka) && !(n in kb)) continue;
    const a = at(ka, n);
    const b = at(kb, n);
    o.rot[n] = j(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f);
  }
  o.hip.y += (ka.hipY ?? 0) + ((kb.hipY ?? 0) - (ka.hipY ?? 0)) * f;
}

/** What a hanging hand turns back, so a mug, a lantern or a basket hangs as it did when the arms hung at 0.09. */
const ARM_LEVEL = ARM_OUT - 0.09;
// Sword and pickaxe are held pointing forward-down (held3d.ts); arm + fore + hand angles turn them through the arc.
const REST: Key = { armR: [0, 0, ARM_OUT], foreR: [-0.12, 0, 0], handR: [0, 0, -ARM_LEVEL], chest: [0, 0, 0], head: [0, 0, 0], hipY: 0 };
const REST2: Key = { ...REST, armL: [0, 0, -ARM_OUT], foreL: [-0.12, 0, 0], thighL: [0, 0, 0], thighR: [0, 0, 0], shinL: [0, 0, 0], shinR: [0, 0, 0] };
/** Sword: a big diagonal slash from high on the sword side across the body (wind-up 30%, strike 25%, follow-through). */
const SWING: Keys = [
  [0, REST2],
  [0.3, { armR: [-2.55, 0.2, 0.75], foreR: [-0.45, 0, 0], handR: [0.15, 0, 0], chest: [-0.06, -0.4, 0], head: [0, 0.2, 0], armL: [-0.3, 0, -0.35], foreL: [-0.3, 0, 0], hipY: 0.01 }],
  [0.55, { armR: [-0.95, -0.3, -0.45], foreR: [-0.05, 0, 0], handR: [0.35, 0, 0], chest: [0.16, 0.45, 0], head: [0.05, -0.15, 0], armL: [0.35, 0, -0.2], foreL: [-0.2, 0, 0], hipY: -0.035 }],
  [0.78, { armR: [-0.6, -0.2, -0.3], foreR: [-0.1, 0, 0], handR: [0.2, 0, 0], chest: [0.1, 0.3, 0], head: [0, -0.1, 0], armL: [0.2, 0, -0.15], foreL: [-0.15, 0, 0], hipY: -0.02 }],
  [1, REST2],
];
/** Pickaxe: an overhead two-hand chop (wind-up 40% leaning back, strike 20% with a knee dip, recover). */
const CHOP: Keys = [
  [0, REST2],
  [0.4, { armR: [-2.85, 0, 0.25], foreR: [-0.55, 0, 0], handR: [0, 0, 0], armL: [-2.5, 0, -0.25], foreL: [-0.5, 0, 0], chest: [-0.14, 0, 0], head: [-0.1, 0, 0], hipY: 0.015 }],
  [0.6, { armR: [-0.8, 0, 0.02], foreR: [-0.08, 0, 0], handR: [0.3, 0, 0], armL: [-0.75, 0, -0.02], foreL: [-0.1, 0, 0], chest: [0.32, 0, 0], head: [0.15, 0, 0], thighL: [-0.3, 0, 0], thighR: [-0.3, 0, 0], shinL: [0.45, 0, 0], shinR: [0.45, 0, 0], hipY: -0.06 }],
  [0.78, { armR: [-0.6, 0, 0.05], foreR: [-0.1, 0, 0], handR: [0.2, 0, 0], armL: [-0.55, 0, -0.05], foreL: [-0.15, 0, 0], chest: [0.2, 0, 0], head: [0.08, 0, 0], thighL: [-0.15, 0, 0], thighR: [-0.15, 0, 0], shinL: [0.25, 0, 0], shinR: [0.25, 0, 0], hipY: -0.03 }],
  [1, REST2],
];
/** Fist jab: cock the fist back (25%), punch straight out with a body twist (20%), pull back. */
const PUNCH: Keys = [
  [0, REST2],
  [0.25, { armR: [-0.35, 0, 0.2], foreR: [-1.7, 0, 0], chest: [0, -0.3, 0], armL: [-0.6, 0, -0.2], foreL: [-1.2, 0, 0] }],
  [0.45, { armR: [-1.55, 0.1, -0.12], foreR: [-0.05, 0, 0], chest: [0.08, 0.35, 0], armL: [-0.4, 0, -0.25], foreL: [-1.3, 0, 0], hipY: -0.015 }],
  [0.7, { armR: [-1.3, 0.05, -0.05], foreR: [-0.3, 0, 0], chest: [0.04, 0.2, 0], armL: [-0.4, 0, -0.2], foreL: [-1.2, 0, 0] }],
  [1, REST2],
];

/** O20 TOOL HOLD: ready carry: the fist low at the right side (arm a little out), the handle UP and 25 deg forward, upright seen from
 * the front (tool direction about (0, 0.91, 0.41): no sideways tilt; over the shoulder hid it behind the big doll head). Also the start
 * and end of every tool strike, so a held press loops without a pop. */
export const TOOL_HOLD = { armR: [-0.1, 0, 0.42], foreR: [-0.9, 0, 0], handR: [-0.45, 0.35, 0.05] } as const satisfies Key;
/** FIXLIST S-4 SWORD HOLD: the sword (held3d GRIP, the blade continues the forearm for the slash) hung point-down from the hanging arm
 * and dragged through the floor. Now the fist sits low at the side like the tool hold and the wrist turns the blade UP, forward and a
 * little OUT (blade about (0.29, 0.72, 0.63): a ready guard; straight up it crossed the big doll head); the slash starts and ends here. */
export const SWORD_HOLD = { armR: [-0.1, 0, 0.42], foreR: [-0.9, 0, 0], handR: [-0.5, 0.3, 0.5] } as const satisfies Key;
const SWING_HELD: Keys = [[0, { ...REST2, ...SWORD_HOLD }], ...SWING.slice(1, -1), [1, { ...REST2, ...SWORD_HOLD }]];
/** C2 THE COMBO (22 Dec, crypt fight2): the blow has already landed when these start, so the wind-up is only a blink and the follow-through
 * is HELD: that is the picture you see. 1 = flat across from the sword side, 2 = the way back, out wide, 3 = over the head with the whole
 * body behind it, down to the floor. Each starts and ends in the sword hold. */
const HOLD: Key = { ...REST2, ...SWORD_HOLD };
const SLASH1: Keys = [
  [0, HOLD],
  [0.08, { ...REST2, armR: [-1.5, 0.3, 1.35], foreR: [-0.3, 0, 0], handR: [0.1, 0, 0], chest: [0, -0.55, 0], head: [0, 0.35, 0], armL: [0.3, 0, -0.5] }],
  [0.3, { ...REST2, armR: [-1.35, -0.45, -0.75], foreR: [-0.05, 0, 0], handR: [0.25, 0, 0], chest: [0.14, 0.7, 0], head: [0.05, -0.4, 0], armL: [0.6, 0, -0.45], thighL: [-0.45, 0, 0], thighR: [0.35, 0, 0], shinL: [0.4, 0, 0], hipY: -0.05 }],
  [0.68, { ...REST2, armR: [-1.2, -0.45, -0.85], foreR: [-0.1, 0, 0], handR: [0.2, 0, 0], chest: [0.12, 0.62, 0], head: [0.04, -0.36, 0], armL: [0.5, 0, -0.4], thighL: [-0.35, 0, 0], thighR: [0.28, 0, 0], shinL: [0.3, 0, 0], hipY: -0.04 }],
  [1, HOLD],
];
const SLASH2: Keys = [
  [0, HOLD],
  [0.08, { ...REST2, armR: [-1.35, -0.45, -0.85], foreR: [-0.15, 0, 0], handR: [0.2, 0, 0], chest: [0.05, 0.65, 0], head: [0, -0.35, 0], armL: [0.3, 0, -0.3] }],
  [0.3, { ...REST2, armR: [-1.4, 0.4, 1.45], foreR: [-0.05, 0, 0], handR: [0.2, 0, 0], chest: [0.12, -0.6, 0], head: [0.05, 0.38, 0], armL: [-0.7, 0, -0.35], thighL: [0.35, 0, 0], thighR: [-0.45, 0, 0], shinR: [0.4, 0, 0], hipY: -0.05 }],
  [0.68, { ...REST2, armR: [-1.25, 0.35, 1.4], foreR: [-0.1, 0, 0], handR: [0.15, 0, 0], chest: [0.1, -0.52, 0], head: [0.04, 0.32, 0], armL: [-0.55, 0, -0.3], thighL: [0.28, 0, 0], thighR: [-0.35, 0, 0], shinR: [0.3, 0, 0], hipY: -0.04 }],
  [1, HOLD],
];
const SLASH3: Keys = [
  [0, HOLD],
  [0.12, { ...REST2, armR: [-2.95, 0, 0.25], foreR: [-0.35, 0, 0], handR: [0, 0, 0], armL: [-2.4, 0, -0.2], foreL: [-0.4, 0, 0], chest: [-0.2, 0, 0], head: [-0.12, 0, 0], hipY: 0.05 }],
  [0.3, { ...REST2, armR: [-0.75, 0, -0.12], foreR: [0, 0, 0], handR: [0.4, 0, 0], armL: [-0.6, 0, 0.1], foreL: [-0.1, 0, 0], chest: [0.5, 0.12, 0], head: [-0.1, 0, 0], thighL: [-0.7, 0, 0], thighR: [0.4, 0, 0], shinL: [0.8, 0, 0], shinR: [0.35, 0, 0], hipY: -0.12 }],
  [0.72, { ...REST2, armR: [-0.7, 0, -0.1], foreR: [-0.05, 0, 0], handR: [0.35, 0, 0], armL: [-0.5, 0, 0.05], foreL: [-0.15, 0, 0], chest: [0.44, 0.1, 0], head: [-0.08, 0, 0], thighL: [-0.6, 0, 0], thighR: [0.35, 0, 0], shinL: [0.7, 0, 0], shinR: [0.3, 0, 0], hipY: -0.1 }],
  [1, HOLD],
];
const ACTIONS: Readonly<Record<ActionGesture, Keys>> = { swing: SWING, chop: CHOP, punch: PUNCH, slash1: SLASH1, slash2: SLASH2, slash3: SLASH3 };
interface StrikeKeys {
  rest: Key;
  wind: Key;
  hit: Key;
  recoil: Key;
}
/** One-hand overhead strike: raise the tool over the shoulder (body leans back and turns, free arm forward for balance), bring it
 * down hard (body leans into it, knees dip, free arm swings back), a small recoil, back to the shoulder. */
const TOOL_STRIKE: StrikeKeys = {
  rest: { ...REST2, ...TOOL_HOLD },
  wind: { armR: [-2.65, 0.1, 0.3], foreR: [-0.35, 0, 0], handR: [0.5, 0, 0], chest: [-0.13, -0.22, 0], head: [-0.06, 0.12, 0], armL: [-0.55, 0, -0.22], foreL: [-0.55, 0, 0], thighL: [0, 0, 0], thighR: [0, 0, 0], shinL: [0, 0, 0], shinR: [0, 0, 0], hipY: 0.012 },
  hit: { armR: [-0.85, -0.05, 0.02], foreR: [-0.1, 0, 0], handR: [0.4, 0, 0], chest: [0.3, 0.16, 0], head: [0.14, -0.06, 0], armL: [0.5, 0, -0.32], foreL: [-0.35, 0, 0], thighL: [-0.28, 0, 0], thighR: [-0.28, 0, 0], shinL: [0.42, 0, 0], shinR: [0.42, 0, 0], hipY: -0.05 },
  recoil: { armR: [-1.05, -0.04, 0.03], foreR: [-0.25, 0, 0], handR: [0.2, 0, 0], chest: [0.22, 0.12, 0], head: [0.1, -0.04, 0], armL: [0.38, 0, -0.28], foreL: [-0.35, 0, 0], thighL: [-0.2, 0, 0], thighR: [-0.2, 0, 0], shinL: [0.3, 0, 0], shinR: [0.3, 0, 0], hipY: -0.035 },
};
/** Fist jab with the same timing: cock back, punch out with a body twist, a small recoil, back. */
const FIST_STRIKE: StrikeKeys = { rest: REST2, wind: PUNCH[1]![1], hit: PUNCH[2]![1], recoil: PUNCH[3]![1] };

/** Writes a strike `ms` into its play (timing from people/strike.ts) onto o, scaled by amp (0 = the rest pose). */
function playStrike(o: Pose, ms: number, durMs: number, S: StrikeKeys, amp: number): void {
  const T = strikeTiming(durMs);
  const { phase, k } = strikePhase(ms % T.total, T);
  const [a, b] = phase === 'windup' ? [S.rest, S.wind] : phase === 'strike' ? [S.wind, S.hit] : phase === 'impact' ? [S.hit, S.recoil] : [S.recoil, S.rest];
  const f = strikeEase(phase, k);
  const base = { ...o.rot };
  const at = (key: Key, n: JointName): Joint => {
    const v = key[n];
    return v ? j(v[0], v[1], v[2]) : base[n];
  };
  for (const n of JOINTS) {
    if (!(n in a) && !(n in b)) continue;
    const A = at(a, n);
    const B = at(b, n);
    // amp < 1 (reduced motion): only part of the way out from the rest pose.
    const R = at(S.rest, n);
    o.rot[n] = j(R.x + (A.x + (B.x - A.x) * f - R.x) * amp, R.y + (A.y + (B.y - A.y) * f - R.y) * amp, R.z + (A.z + (B.z - A.z) * f - R.z) * amp);
  }
  const ha = a.hipY ?? 0;
  o.hip.y += (ha + ((b.hipY ?? 0) - ha) * f) * amp;
}

/** A walk stride: one full cycle (2 pi) per this many world px. */
export const STRIDE_PX = 34;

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

export function poseFor(p: PoseIn): Pose {
  const o = blank();
  const r = o.rot;
  const t = p.t;
  // ---- base state ----
  if (p.state === 'sit') {
    r.thighL.x = r.thighR.x = -1.5;
    r.shinL.x = r.shinR.x = 1.38;
    r.thighL.z = -0.06;
    r.thighR.z = 0.06;
    r.chest.x = 0.04 + Math.sin(t * 1.9 + p.seed) * 0.012;
    r.armL.x = r.armR.x = -0.45;
    r.foreL.x = r.foreR.x = -0.75;
    r.armL.z = -0.1;
    r.armR.z = 0.1;
    r.head.y = pulse(t, 7, p.seed) * 0.35 * (p.seed % 2 ? 1 : -1);
    r.skirt.x = -0.9;
    r.cape.x = 0.25;
  } else if (p.state === 'lie') {
    r.hips.x = -Math.PI / 2;
    r.armL.z = -0.12;
    r.armR.z = 0.12;
    r.chest.x = Math.sin(t * 1.4) * 0.01;
    r.cape.x = 0.05;
  } else {
    // Idle: breathing, a slow weight shift and an occasional glance aside.
    const breath = Math.sin(t * 2.1 + p.seed);
    r.chest.x = breath * 0.012;
    r.hips.z = Math.sin(t * 0.7 + p.seed) * 0.02;
    r.head.y = (pulse(t, 6.5, p.seed) * 0.4 * (p.seed % 2 ? 1 : -1) - pulse(t, 9, p.seed + 2) * 0.3) * (1 - p.walkMix);
    r.head.x = breath * 0.015;
    r.armL.z = -ARM_OUT - breath * 0.015;
    r.armR.z = ARM_OUT + breath * 0.015;
    r.handL.z = ARM_LEVEL;
    r.handR.z = -ARM_LEVEL;
    r.foreL.x = r.foreR.x = -0.12;
    o.hip.y = breath * 0.004;
    // Walk, mixed in.
    const w = p.walkMix;
    if (w > 0) {
      const s = Math.sin(p.phase);
      const c = Math.cos(p.phase);
      const add = (jt: Joint, x: number, y = 0, z = 0): void => {
        jt.x += x * w;
        jt.y += y * w;
        jt.z += z * w;
      };
      add(r.thighL, -s * 0.6);
      add(r.thighR, s * 0.6);
      add(r.shinL, Math.max(0, c) * 0.85 + 0.08);
      add(r.shinR, Math.max(0, -c) * 0.85 + 0.08);
      add(r.armL, s * 0.55);
      add(r.armR, -s * 0.55);
      add(r.foreL, -0.25 - Math.max(0, -s) * 0.3);
      add(r.foreR, -0.25 - Math.max(0, s) * 0.3);
      add(r.chest, 0.07, s * 0.1);
      add(r.hips, 0, -s * 0.08, c * 0.03);
      add(r.head, -0.04, -s * 0.06);
      add(r.skirt, 0, 0, -c * 0.05);
      add(r.cape, 0.22 + Math.abs(c) * 0.06);
      o.hip.y += (Math.abs(c) - 1) * 0.045 * w + 0.02 * w;
    }
    // O20: a tool rests on the shoulder; the right arm only bobs a little with the stride.
    if ((p.tool || p.sword) && !p.carry) {
      const H = p.sword ? SWORD_HOLD : TOOL_HOLD;
      const s = w > 0 ? Math.sin(p.phase) * w : 0;
      r.armR = j(H.armR[0] - s * 0.1, H.armR[1], H.armR[2]);
      r.foreR = j(...H.foreR);
      r.handR = j(...H.handR);
    }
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
  if (p.gesture) r.handR.z = 0;
  switch (p.gesture) {
    case 'wave': {
      r.armR.z = 2.5;
      r.armR.x = -0.2;
      r.foreR.z = Math.sin(t * 11) * 0.45;
      r.foreR.x = -0.2;
      r.head.z = -0.08;
      break;
    }
    case 'cheer': {
      const hop = Math.abs(Math.sin(t * 7));
      r.armL.z = -2.6 + hop * 0.15;
      r.armR.z = 2.6 - hop * 0.15;
      r.armL.x = r.armR.x = -0.15;
      r.foreL.x = r.foreR.x = -0.1;
      if (p.state !== 'sit' && p.state !== 'lie') {
        o.hip.y += hop * 0.09;
        r.shinL.x = r.shinR.x = hop * 0.3;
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
      // The right hand comes up to the mouth every ~1.6 s and stays a moment.
      const k = Math.max(0, Math.sin(t * 3.9 + p.seed));
      const up = Math.min(1, k * 1.6);
      r.armR.x = -0.45 - up * 0.75;
      r.foreR.x = -0.75 - up * 1.25;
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
      r.armR.x = -1.85 * k - bump * 0.18;
      r.foreR.x = -0.45 * k;
      r.armR.z = 0.15;
      r.armR.y = -0.3 * k;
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
      r.foreL.x = r.foreR.x = -1.45 - blow * 0.2;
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
      playKeys(o, ((p.gt ?? 0) % dur) / dur, p.gesture === 'swing' && p.sword ? SWING_HELD : ACTIONS[p.gesture]);
      break;
    }
    case 'chop':
    case 'punch': {
      // O20: one strike fitted into the gesture's time (the tool's cooldown); loops while held without a time.
      const durMs = (p.gdur ?? ACTION_MS[p.gesture] / 1000) * 1000;
      playStrike(o, (p.gt ?? 0) * 1000, durMs, p.gesture === 'chop' ? TOOL_STRIKE : FIST_STRIKE, Math.min(1, Math.max(0, p.amp ?? 1)));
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
      r.skirt.x = -0.8;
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
      r.skirt.x = -0.8;
      r.cape.x = 0.1;
      break;
    }
    default:
      // EMOTES 3D (4 Dec): laugh, the four dances, blow kiss and star jump (people/emotePoses.ts); lying never emotes.
      if (isEmoteGesture(p.gesture) && p.state !== 'lie') applyEmote(o, p.gesture, p.gt ?? 0, p.state === 'sit');
      break;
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
  if (gesture === 'cheer' || gesture === 'holdup') {
    f.joy = true;
    f.mouth = 'o';
  } else if (gesture === 'wave') {
    f.mouth = 'smile';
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
  } else if (gesture === 'knit' || gesture === 'stir') {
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
