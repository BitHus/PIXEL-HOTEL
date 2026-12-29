// EMOTE POSES (4 Dec, owner: "laugh looks the same as dancing"; pure maths, no three.js): time -> joint angles for the emotes that
// have their own motion: LAUGH (a body-shaking chuckle) and four DANCES in the spirit of the old hotel dances (original motions):
// dance1 hip sway with swinging arms, dance2 hands up pumping and hopping, dance3 side-to-side twirl, dance4 disco point; plus a
// one-shot BLOW KISS and a looping STAR JUMP. Angles in radians (same rules as pose3d.ts: +x tilts an up bone forward and swings a
// down bone back; +z on the right arm lifts it out to the side, on the left arm -z does). One beat = 0.5 s (120 bpm).
// NO FOOT SLIDING: legs only bend so the foot stays straight under the hip (kneeFor); a hip tilt is undone on the thighs and the low
// side bends its knee; a lifted foot (step in place, hop) only goes up, never sideways. Seated figures (guests) only move the upper body.
// Arm limits keep the hands out of the big doll head and the body (emotePoses.test.ts checks every frame).
import { BLOCKY } from './blocky/proportions.ts';
import type { Joint, JointName, Pose } from './pose3d.ts';

/** DOLL D (24 Dec): how far the hanging arms stand out from the body (radians); the hands turn back by the same, so what they hold hangs straight. */
export const ARM_OUT = BLOCKY.armOut ?? (BLOCKY.soft ? 0.3 : 0.09);

export type EmoteGesture = 'laugh' | 'dance1' | 'dance2' | 'dance3' | 'dance4' | 'kiss' | 'jump' | 'bow' | 'yawn' | 'point' | 'shrug';
export const EMOTE_GESTURES: readonly EmoteGesture[] = ['laugh', 'dance1', 'dance2', 'dance3', 'dance4', 'kiss', 'jump', 'bow', 'yawn', 'point', 'shrug'];

/** One play of each motion (s): loops repeat it; the kiss plays once and then rests. */
export const EMOTE_PERIOD_S: Readonly<Record<EmoteGesture, number>> = { laugh: 2.5, dance1: 1, dance2: 1, dance3: 4, dance4: 2, kiss: 1.6, jump: 1, bow: 2, yawn: 2.6, point: 2.2, shrug: 1.8 };
/** Loops ease in from the pose underneath over this long (s); kiss and jump start from rest by their keys. */
export const EMOTE_EASE_IN_S = 0.3;
const EASES_IN: ReadonlySet<EmoteGesture> = new Set(['laugh', 'dance1', 'dance2', 'dance3', 'dance4']);

/** Leg length of the doll (hip joint height, proportions dA); thigh and shin are each half. */
export const LEG = 0.3;
/** Hip joint x (half the gap between the legs). */
const LEG_X = 0.105;
/** The doll's real thigh (blocky/attach.ts knee). */
const THIGH = (BLOCKY.hipY - 0.02) * 0.47;
const TAU = Math.PI * 2;

export function isEmoteGesture(g: unknown): g is EmoteGesture {
  return typeof g === 'string' && (EMOTE_GESTURES as readonly string[]).includes(g);
}

type V3 = [number, number, number];
export interface EmoteSpec {
  /** Absolute angles for the joints the emote moves (others keep the pose underneath). */
  rot: Partial<Record<JointName, V3>>;
  /** Hip height change (units): < 0 = knees bent, > 0 = in the air. */
  hipY: number;
}

/** 0..1 smoothstep of p over [a, b]. */
function seg(p: number, a: number, b: number): number {
  const k = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return k * k * (3 - 2 * k);
}
const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;
const mix3 = (a: V3, b: V3, f: number): V3 => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];
const mirror = (v: V3): V3 => [v[0], -v[1], -v[2]];

/** The knee bend that lowers the hip by `dip` with the foot straight under it: thigh forward a, shin back 2a (equal halves). */
export function kneeFor(dip: number): { thigh: number; shin: number } {
  const a = Math.acos(Math.min(1, Math.max(-1, 1 - Math.max(0, dip) / LEG)));
  return { thigh: -a, shin: 2 * a };
}

/**
 * Both legs for a hip height change `hipY` (< 0 = squat), a hip tilt `hz` (hips.z; +z lifts the right hip, so the left one drops and
 * bends) and per-leg lifts 0..1 (the foot comes up in place). The thighs undo the tilt so the legs stay upright.
 */
function legs(s: EmoteSpec, hipY: number, hz: number, liftL = 0, liftR = 0): void {
  const drop = LEG_X * Math.sin(hz);
  const kL = kneeFor(-Math.min(0, hipY) + Math.max(0, drop));
  const kR = kneeFor(-Math.min(0, hipY) + Math.max(0, -drop));
  s.rot.thighL = [kL.thigh - 0.22 * liftL, 0, -hz];
  s.rot.shinL = [kL.shin + 0.44 * liftL, 0, 0];
  s.rot.thighR = [kR.thigh - 0.22 * liftR, 0, -hz];
  s.rot.shinR = [kR.shin + 0.44 * liftR, 0, 0];
  s.rot.hips = [0, s.rot.hips?.[1] ?? 0, hz];
  s.hipY = hipY;
}

/** Laugh: leans back, head tipped up, a fast chuckle shake through chest, head and shoulders, BOTH hands holding the belly (patting
 * in turn with the "ha"), tiny steps in place. Nothing like a dance: the arms stay in front of the belly, the body shakes, not sways. */
function laugh(t: number): EmoteSpec {
  const shake = Math.sin((TAU * t) / 0.3125); // 8 per loop: the "ha ha ha"
  const slow = Math.sin((TAU * t) / 1.25);
  const step = Math.sin((TAU * t) / 0.625);
  const s: EmoteSpec = { rot: {}, hipY: 0 };
  s.rot.chest = [-0.2 + 0.07 * shake, 0, 0.05 * slow];
  s.rot.head = [-0.34 + 0.09 * shake, 0.14 * slow, -0.1 * slow];
  s.rot.armL = [-0.55 - 0.08 * Math.max(0, shake), 0.7, -0.05 - 0.06 * shake];
  s.rot.foreL = [-1.5 + 0.12 * Math.max(0, shake), 0, 0];
  s.rot.armR = [-0.55 - 0.08 * Math.max(0, -shake), -0.7, 0.05 - 0.06 * shake];
  s.rot.foreR = [-1.5 + 0.12 * Math.max(0, -shake), 0, 0];
  legs(s, -0.011 * (1 + shake), 0.03 * slow, Math.max(0, step) * 0.7, Math.max(0, -step) * 0.7);
  return s;
}

/** Dance 1, hip sway: hips rock side to side with a dip on every beat, the chest and head counter-sway, both bent arms swing side
 * to side together at chest height (a beat behind the hips). */
function dance1(t: number): EmoteSpec {
  const p = (t % 1) / 1;
  const sw = Math.sin(TAU * p);
  const a = Math.sin(TAU * (p - 0.15));
  const s: EmoteSpec = { rot: {}, hipY: 0 };
  s.rot.chest = [0.03, 0.14 * a, -0.17 * Math.sin(TAU * p - 0.5)];
  s.rot.head = [0, 0.1 * sw, 0.08 * Math.sin(TAU * p - 1)];
  s.rot.armL = [-0.6 + 0.15 * a, 0, -0.35 - 0.4 * a];
  s.rot.armR = [-0.6 - 0.15 * a, 0, 0.35 - 0.4 * a];
  s.rot.foreL = [-1.3, 0, 0];
  s.rot.foreR = [-1.3, 0, 0];
  legs(s, -0.015 * (1 - Math.cos(2 * TAU * p)), 0.15 * sw);
  return s;
}

/** Dance 2, hands up: both arms pump from "goal posts" (elbows at the shoulders, hands up) to straight up over the head (the right one a
 * moment later), a little hop on every beat. */
function dance2(t: number): EmoteSpec {
  const q = 2 * TAU * ((t % 1) / 1);
  const uL = (1 - Math.cos(q)) / 2;
  const uR = (1 - Math.cos(q - 0.35)) / 2;
  const s: EmoteSpec = { rot: {}, hipY: 0 };
  s.rot.armL = [-0.15, 0, -(1.45 + 1.15 * uL)];
  s.rot.armR = [-0.15, 0, 1.45 + 1.15 * uR];
  s.rot.foreL = [-0.05, 0, -1.3 * (1 - uL)];
  s.rot.foreR = [-0.05, 0, 1.3 * (1 - uR)];
  s.rot.head = [-0.05 - 0.12 * uL, 0, 0];
  s.rot.chest = [-0.05 * uL, 0, 0];
  // Crouch on the beat, up at the half beat; c|c| leaves and meets the floor softly (a plain cosine would snap the knees straight).
  const c = Math.cos(q);
  const hipY = -0.055 * c * Math.abs(c);
  legs(s, hipY, 0);
  if (hipY > 0) {
    // In the air: the feet tuck a little (they only go up).
    const tuck = hipY / 0.055;
    s.rot.thighL![0] -= 0.12 * tuck;
    s.rot.shinL![0] += 0.24 * tuck;
    s.rot.thighR![0] -= 0.12 * tuck;
    s.rot.shinR![0] += 0.24 * tuck;
  }
  return s;
}

/** Dance 3, twirl: a side-to-side wiggle with arms out, a full spin one way with the arms rising, wiggle, then spin back. */
function dance3(t: number): EmoteSpec {
  const p = (t % 4) / 4;
  const spinA = seg(p, 0.3, 0.5);
  const spinB = seg(p, 0.8, 1);
  const spin = (spinA - spinB) * TAU;
  // The wiggle runs in [0, 0.3] and [0.5, 0.8]: one full side-to-side each.
  const w = p < 0.3 ? p / 0.3 : p >= 0.5 && p < 0.8 ? (p - 0.5) / 0.3 : -1;
  const wig = w >= 0 ? Math.sin(TAU * w) : 0;
  const bob = w >= 0 ? (1 - Math.cos(2 * TAU * w)) / 2 : 0;
  // During a spin the arms rise and one leg lifts (pivot on the other).
  const lift = p >= 0.3 && p < 0.5 ? Math.sin(Math.PI * ((p - 0.3) / 0.2)) : p >= 0.8 ? Math.sin(Math.PI * ((p - 0.8) / 0.2)) : 0;
  const s: EmoteSpec = { rot: {}, hipY: 0 };
  s.rot.hips = [0, spin + 0.3 * wig, 0];
  s.rot.chest = [0, 0.1 * wig, -0.06 * wig];
  s.rot.head = [-0.08 * lift, -0.25 * wig, 0.05 * wig];
  s.rot.armL = [-0.1, 0, -(1.25 + 1.2 * lift) + 0.15 * wig];
  s.rot.armR = [-0.1, 0, 1.25 + 1.2 * lift + 0.15 * wig];
  s.rot.foreL = [-0.25, 0, 0];
  s.rot.foreR = [-0.25, 0, 0];
  const first = p < 0.5;
  legs(s, -0.02 * bob, 0.07 * wig, first ? 0 : lift, first ? lift : 0);
  return s;
}

// Dance 4 keys (right arm pointing; the left = mirrored): up and out to the corner of the sky, then down across the front.
const HAND_ON_HIP_L: V3 = [0.15, -0.35, -0.6];
const HAND_ON_HIP_FORE: V3 = [-1.3, 0, 0];
const POINT_UP_R: V3 = [-0.45, 0, 2.35];
const POINT_DOWN_R: V3 = [-0.75, 0, -0.12];
interface DiscoKey {
  armR: V3;
  foreR: V3;
  armL: V3;
  foreL: V3;
  head: V3;
  chest: V3;
  hz: number;
}
const DISCO_UP_R: DiscoKey = { armR: POINT_UP_R, foreR: [-0.05, 0, 0], armL: HAND_ON_HIP_L, foreL: HAND_ON_HIP_FORE, head: [-0.2, 0.35, 0], chest: [-0.04, 0.12, -0.05], hz: 0.09 };
const DISCO_DOWN_R: DiscoKey = { armR: POINT_DOWN_R, foreR: [-0.05, 0, 0], armL: HAND_ON_HIP_L, foreL: HAND_ON_HIP_FORE, head: [0.2, -0.15, 0], chest: [0.06, -0.1, 0.05], hz: -0.09 };
const mirrorKey = (k: DiscoKey): DiscoKey => ({ armR: mirror(k.armL), foreR: k.foreL, armL: mirror(k.armR), foreL: k.foreR, head: mirror(k.head), chest: mirror(k.chest), hz: -k.hz });
const DISCO: readonly DiscoKey[] = [DISCO_UP_R, DISCO_DOWN_R, mirrorKey(DISCO_UP_R), mirrorKey(DISCO_DOWN_R)];

/** Dance 4, disco point: four beats: point up right, down across, up left, down across; the free hand on the hip, hips pop. */
function dance4(t: number): EmoteSpec {
  const beats = ((t % 2) / 2) * 4;
  const b = Math.floor(beats);
  const f = beats - b;
  const from = DISCO[(b + 3) % 4]!;
  const to = DISCO[b]!;
  const e = seg(f, 0, 0.35); // snap to the point, then hold it
  const s: EmoteSpec = { rot: {}, hipY: 0 };
  s.rot.armR = mix3(from.armR, to.armR, e);
  s.rot.foreR = mix3(from.foreR, to.foreR, e);
  s.rot.armL = mix3(from.armL, to.armL, e);
  s.rot.foreL = mix3(from.foreL, to.foreL, e);
  s.rot.head = mix3(from.head, to.head, e);
  s.rot.chest = mix3(from.chest, to.chest, e);
  legs(s, -0.02 * Math.sin(Math.PI * f), lerp(from.hz, to.hz, e));
  return s;
}

// Kiss keys at fractions of its time: rest -> the right hand at the mouth -> hold -> thrown forward and out -> hold -> rest.
interface KissKey {
  armR: V3;
  armL: V3;
  foreR: V3;
  head: V3;
  chest: V3;
}
const KISS_REST: KissKey = { armL: [0, 0, -ARM_OUT], armR: [0, 0, ARM_OUT], foreR: [-0.12, 0, 0], head: [0, 0, 0], chest: [0, 0, 0] };
const KISS_MOUTH: KissKey = { armL: [0, 0, -0.18], armR: [-1.25, -0.45, 0.12], foreR: [-1.75, 0, 0], head: [0.06, 0, -0.08], chest: [0.05, -0.1, 0] };
// The throw opens BOTH arms up and out (a big "mwah" that reads on a phone; the tiny doll hand at the lips hides under the head).
const KISS_THROW: KissKey = { armL: [-0.35, 0, -1.15], armR: [-1.0, 0, 1.5], foreR: [-0.1, 0, 0.3], head: [-0.15, 0.18, 0.06], chest: [-0.08, 0.1, 0] };
const KISS: readonly (readonly [number, KissKey])[] = [[0, KISS_REST], [0.28, KISS_MOUTH], [0.45, KISS_MOUTH], [0.62, KISS_THROW], [0.85, KISS_THROW], [1, KISS_REST]];

/** Blow kiss (one play): the right hand to the lips, a moment, then thrown up and out with both arms opening and a little lean back. */
function kiss(t: number): EmoteSpec {
  const p = Math.min(1, Math.max(0, t / EMOTE_PERIOD_S.kiss));
  let i = 0;
  while (i < KISS.length - 2 && p > KISS[i + 1]![0]) i++;
  const [ta, a] = KISS[i]!;
  const [tb, b] = KISS[i + 1]!;
  const f = seg(p, ta, tb);
  return {
    rot: {
      armR: mix3(a.armR, b.armR, f),
      foreR: mix3(a.foreR, b.foreR, f),
      head: mix3(a.head, b.head, f),
      chest: mix3(a.chest, b.chest, f),
      armL: mix3(a.armL, b.armL, f),
      foreL: [-0.15, 0, 0],
    },
    hipY: 0,
  };
}

// Jump keys: [time, hipY, arm swing x, arm out z, legs out z, tuck].
const JUMP: readonly (readonly [number, number, number, number, number, number])[] = [
  [0, 0, 0, 0.1, 0, 0],
  [0.22, -0.07, 0.55, 0.15, 0, 0], // crouch, arms back
  [0.34, 0, -0.1, 1.3, 0, 0], // take-off: the feet leave the floor (a key at 0 keeps the knees from snapping straight)
  [0.44, 0.2, -0.25, 2.5, 0.3, 0.6], // up: arms high, legs out (star)
  [0.54, 0.2, -0.25, 2.5, 0.3, 0.6], // hang at the top
  [0.65, 0, 0, 1.2, 0, 0], // touch down
  [0.8, -0.06, 0.15, 0.6, 0, 0], // land soft
  [1, 0, 0, 0.1, 0, 0],
];

/** Star jump (loops): crouch, spring up with arms and legs out like a star, land soft on bent knees, stand. */
function jump(t: number): EmoteSpec {
  const p = (t % EMOTE_PERIOD_S.jump) / EMOTE_PERIOD_S.jump;
  let i = 0;
  while (i < JUMP.length - 2 && p > JUMP[i + 1]![0]) i++;
  const A = JUMP[i]!;
  const B = JUMP[i + 1]!;
  const f = seg(p, A[0], B[0]);
  const [hipY, ax, az, out, tuck] = [1, 2, 3, 4, 5].map((n) => lerp(A[n]!, B[n]!, f)) as [number, number, number, number, number];
  const s: EmoteSpec = { rot: {}, hipY: 0 };
  s.rot.armL = [ax, 0, -az];
  s.rot.armR = [ax, 0, az];
  s.rot.foreL = [-0.15, 0, 0];
  s.rot.foreR = [-0.15, 0, 0];
  s.rot.head = [hipY > 0 ? -0.15 * (hipY / 0.2) : 0.1 * (-hipY / 0.07), 0, 0];
  s.rot.chest = [hipY < 0 ? 0.15 * (-hipY / 0.07) : -0.05, 0, 0];
  legs(s, hipY, 0);
  if (hipY > 0) {
    // In the air the legs spread (thigh z only, the feet leave the floor) and tuck a little.
    s.rot.thighL = [-0.15 * tuck, 0, -out];
    s.rot.shinL = [0.3 * tuck, 0, 0];
    s.rot.thighR = [-0.15 * tuck, 0, out];
    s.rot.shinR = [0.3 * tuck, 0, 0];
  }
  return s;
}

// D8 one-shots (bow, yawn, point, shrug): rest -> the pose (in over `inTo`), hold, -> rest (out from `outFrom`), as fractions of
// the period; after the period the figure stays at rest.
type ArmPose = Partial<Record<JointName, V3>>;
const ARMS_REST: ArmPose = { armL: [0, 0, -ARM_OUT], armR: [0, 0, ARM_OUT], foreL: [-0.12, 0, 0], foreR: [-0.12, 0, 0], head: [0, 0, 0], chest: [0, 0, 0] };
function oneShot(t: number, period: number, pose: ArmPose, inTo: number, outFrom: number): EmoteSpec {
  const p = Math.min(1, t / period);
  const k = seg(p, 0, inTo) * (1 - seg(p, outFrom, 1));
  const rot: EmoteSpec['rot'] = {};
  for (const n of Object.keys(ARMS_REST) as JointName[]) rot[n] = mix3(ARMS_REST[n]!, pose[n] ?? ARMS_REST[n]!, k);
  return { rot, hipY: 0 };
}
/** Bow: chest and head far forward, the right hand on the belly, the left arm swept back. */
const BOW: ArmPose = { chest: [0.3, 0, 0], head: [0.45, 0, 0], armR: [-0.45, -0.6, 0.05], foreR: [-1.6, 0, 0], armL: [0.6, 0, -0.55], foreL: [-0.1, 0, 0] };
/** Yawn: both arms stretch up and out, the head tips back (the face opens the mouth and shuts the eyes). */
const YAWN: ArmPose = { chest: [-0.2, 0, 0], head: [-0.38, 0, 0.1], armR: [-0.3, 0, 2.3], foreR: [-0.3, 0, 0.7], armL: [-0.3, 0, -2.3], foreL: [-0.3, 0, -0.7] };
/** Point: the right arm straight ahead, the left hand on the hip. */
const POINT: ArmPose = { chest: [0.06, 0.22, 0], head: [0.04, -0.08, 0], armR: [-1.5, 0, 0.12], foreR: [-0.02, 0, 0], armL: HAND_ON_HIP_L, foreL: HAND_ON_HIP_FORE };
/** Shrug: elbows at the sides, both forearms out and up, the head on one side. */
const SHRUG: ArmPose = { chest: [-0.05, 0, 0], head: [0, 0, 0.24], armR: [-0.35, 0, 0.75], foreR: [-1.2, 0, 0.9], armL: [-0.35, 0, -0.75], foreL: [-1.2, 0, -0.9] };

function d8(g: 'bow' | 'yawn' | 'point' | 'shrug', t: number): EmoteSpec {
  const P = EMOTE_PERIOD_S[g];
  if (g === 'bow') return oneShot(t, P, BOW, 0.3, 0.7);
  if (g === 'yawn') return oneShot(t, P, YAWN, 0.35, 0.72);
  if (g === 'point') return oneShot(t, P, POINT, 0.2, 0.82);
  return oneShot(t, P, SHRUG, 0.22, 0.75);
}

const UPPER: ReadonlySet<JointName> = new Set(['chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'handR']);

/** The emote's joints `t` seconds after it started. Seated = the upper body only, no hip move. */
export function emoteJoints(g: EmoteGesture, t: number, seated = false): EmoteSpec {
  const tt = Math.max(0, t);
  const s = g === 'laugh' ? laugh(tt) : g === 'dance1' ? dance1(tt) : g === 'dance2' ? dance2(tt) : g === 'dance3' ? dance3(tt) : g === 'dance4' ? dance4(tt) : g === 'kiss' ? kiss(tt) : g === 'jump' ? jump(tt) : d8(g, tt);
  if (!seated) return s;
  const rot: EmoteSpec['rot'] = {};
  for (const [n, v] of Object.entries(s.rot) as [JointName, V3][]) if (UPPER.has(n)) rot[n] = v;
  return { rot, hipY: 0 };
}

/** Writes the emote onto a pose (the base state already in it); loops ease in from that base over EMOTE_EASE_IN_S. */
export function applyEmote(o: Pose, g: EmoteGesture, t: number, seated: boolean): void {
  const s = emoteJoints(g, t, seated);
  const k = EASES_IN.has(g) ? seg(t, 0, EMOTE_EASE_IN_S) : 1;
  for (const [n, v] of Object.entries(s.rot) as [JointName, V3][]) {
    const b: Joint = o.rot[n];
    o.rot[n] = { x: lerp(b.x, v[0], k), y: lerp(b.y, v[1], k), z: lerp(b.z, v[2], k) };
  }
  o.hip.y += s.hipY * k;
  if (!s.rot.thighL || !s.rot.thighR) return;
  // 24 Dec: the boots have no ankle, so knees bent over the toes pressed them through the floor. The same dip with the shins upright: the
  // hips go back a little instead.
  let back = 0;
  for (const [th, sh] of [['thighL', 'shinL'], ['thighR', 'shinR']] as const) {
    const dip = LEG * (1 - Math.cos(o.rot[th].x));
    const a = Math.acos(Math.max(-0.2, 1 - dip / THIGH));
    o.rot[th].x = -a;
    o.rot[sh].x = a;
    back += (THIGH * Math.sin(a)) / 2;
  }
  o.hip.z -= back;
}
