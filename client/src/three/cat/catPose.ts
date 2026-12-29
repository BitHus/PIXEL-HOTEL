// PURE (tested in cat3d.test.ts): the 3D cat's joint values for a blend of its moods (stand/walk, sit, sleep) and the clock.
// The brain (shared/src/pet.ts) says WHAT the cat does; this says how its body looks doing it. No three.js here.
import type { PetMode } from '@pixel-hotel/shared';
import type { BeastPose } from '../animals/beastRig.ts';

/** Seconds a mood takes to blend into the next (sitting down, curling up), so the cat never snaps. */
export const CAT_BLEND_S = 0.35;
/** Walk cycle speed (radians of leg swing per second at full walk). */
export const CAT_STEP_RATE = 14;

/** How much of each mood the cat shows now (each 0..1; they need not add up, the pose clamps). */
export interface CatBlend {
  /** 0 = standing still, 1 = walking at full speed. */
  walk: number;
  sit: number;
  sleep: number;
}

export interface CatPose {
  /** Torso tilt round the hips (negative = front up, as in sitting). */
  torsoPitch: number;
  /** Torso lift (units, plus the walk bob and the purr shiver) and its height squash (sleeping). */
  torsoY: number;
  torsoScaleY: number;
  /** Leg swing (radians; left legs +, right legs -, a diagonal gait), the hind legs' shared fold (a sit) and leg length scale. */
  frontSwing: number;
  hindSwing: number;
  hindFold: number;
  frontScale: number;
  hindScale: number;
  headPitch: number;
  headYaw: number;
  /** Tail: up/down (positive = raised), sideways, and the tip's extra curl. */
  tailPitch: number;
  tailYaw: number;
  tailTip: number;
  /** 1 = eyes open, 0 = shut (sleep, purr, blink). */
  eyes: number;
}

/** The mood each brain mode blends toward. 'follow' walks too. */
export function blendTarget(mode: PetMode, moving: boolean): CatBlend {
  return {
    walk: moving && (mode === 'walk' || mode === 'follow') ? 1 : 0,
    sit: mode === 'sit' || (!moving && (mode === 'walk' || mode === 'follow')) ? 1 : 0,
    sleep: mode === 'sleep' ? 1 : 0,
  };
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** The pose for a blend at clock t (seconds); `purring` adds a shiver and closes the eyes. */
export function catPose(b: CatBlend, t: number, purring: boolean): CatPose {
  const walk = clamp01(b.walk);
  const sleep = clamp01(b.sleep);
  const sit = clamp01(b.sit) * (1 - sleep);
  const stand = 1 - Math.max(sit, sleep);
  const phase = t * CAT_STEP_RATE;
  const swing = Math.sin(phase) * 0.55 * walk;
  const bob = Math.abs(Math.sin(phase)) * 0.014 * walk;
  const shiver = purring ? Math.sin(t * 70) * 0.004 : 0;
  const breath = Math.sin(t * 1.8) * 0.025 * sleep;
  // A blink every few seconds while awake.
  const blink = (t % 3.7) < 0.12 ? 0 : 1;
  const awake = 1 - sleep;
  return {
    torsoPitch: -0.5 * sit,
    torsoY: bob + shiver - 0.09 * sleep,
    torsoScaleY: 1 - 0.15 * sleep + breath,
    frontSwing: swing * stand,
    hindSwing: -swing * stand,
    hindFold: -0.9 * sit,
    frontScale: 1 + 0.85 * sit - 0.8 * sleep,
    hindScale: 1 - 0.45 * sit - 0.8 * sleep,
    headPitch: 0.45 * sleep + Math.sin(phase * 0.5) * 0.05 * walk,
    headYaw: Math.sin(t * 0.6) * 0.45 * sit + 0.7 * sleep,
    tailPitch: (0.9 + Math.sin(t * 3) * 0.12) * stand * (0.4 + 0.6 * walk) + 0.4 * stand * (1 - walk) + 0.3 * sit - 0.1 * sleep,
    tailYaw: Math.sin(t * 2.2) * 0.35 * stand + 0.9 * sit + 1.5 * sleep,
    tailTip: 0.6 * stand + 0.4 * sit + 0.8 * sleep,
    eyes: purring ? 0 : awake * blink,
  };
}

/** The shortest signed turn from a to b (radians). Pure. */
export function turnToward(a: number, b: number, maxStep: number): number {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-maxStep, Math.min(maxStep, d));
}

/** The same moods for the cat from a file (animals/beastRig.ts). `hunt` = catHunt.ts huntPose. */
export function catBeast(b: CatBlend, t: number, o: { purring: boolean; hunt: { drop: number; paw: number; roll: number; tail: number }; stretch: number; speed: number }, still: boolean): BeastPose {
  const lie = clamp01(b.sleep);
  const sit = clamp01(b.sit) * (1 - lie) * (1 - o.stretch);
  const awake = 1 - lie;
  const about = still ? 0 : Math.sin(t * 0.6) * 0.5 * sit;
  return {
    speed: o.speed,
    sit,
    lie,
    stretch: o.stretch * awake,
    crouch: clamp01(o.hunt.drop * 14),
    paw: clamp01(Math.abs(o.hunt.paw)),
    // A pat: the head leans into your hand and the tail quivers.
    look: about * (o.purring ? 0 : 1) + lie * 0.75,
    nod: o.purring ? -0.22 + (still ? 0 : Math.sin(t * 5) * 0.08) : 0,
    wiggle: o.hunt.roll * 1.8,
    wag: o.purring ? 0.35 : clamp01(Math.abs(o.hunt.tail) * 1.5),
  };
}
