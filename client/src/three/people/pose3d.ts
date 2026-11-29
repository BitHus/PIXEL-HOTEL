// 3D avatar poses (pure maths, no three.js): joint angles for idle, walk, sit, lie, carrying the tray and the gestures
// (wave, cheer, eat, drink), plus the face (blink, mood). Angles in radians; +rx tilts an up bone forward and swings a down
// bone (leg, arm) back. The figure faces +z. Character blends toward these every frame, so changes never jump.

export type BodyState = 'idle' | 'walk' | 'sit' | 'lie';
export type Gesture = 'wave' | 'cheer' | 'eat' | 'drink';
export type Mood = 'neutral' | 'happy' | 'sad' | 'surprised' | 'sleep';

export interface PoseIn {
  state: BodyState;
  gesture: Gesture | null;
  carry: boolean;
  /** Walk cycle phase (radians), advanced by the distance walked. */
  phase: number;
  /** Seconds (any clock). */
  t: number;
  seed: number;
  /** 0..1: how much the walk is blended in (eases in and out). */
  walkMix: number;
}

export interface Joint {
  x: number;
  y: number;
  z: number;
}
export const JOINTS = ['hips', 'chest', 'head', 'thighL', 'shinL', 'thighR', 'shinR', 'armL', 'foreL', 'armR', 'foreR', 'skirt', 'cape'] as const;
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

/** A walk stride: one full cycle (2 pi) per this many world px. */
export const STRIDE_PX = 34;

/** Smooth 0..1 pulse that is on for a part of a slow cycle (for idle glances). */
function pulse(t: number, period: number, seed: number): number {
  const s = Math.sin((t / period) * Math.PI * 2 + seed);
  return s > 0.55 ? Math.min(1, (s - 0.55) / 0.25) : 0;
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
    r.armL.z = -0.09 - breath * 0.01;
    r.armR.z = 0.09 + breath * 0.01;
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
  }
  // ---- arms busy: carrying the tray or a gesture ----
  if (p.carry && p.state !== 'lie') {
    r.armL.x = r.armR.x = -0.95;
    r.foreL.x = r.foreR.x = -0.75;
    r.armL.z = -0.18;
    r.armR.z = 0.18;
    r.armL.y = -0.2;
    r.armR.y = 0.2;
  }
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
    default:
      break;
  }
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
}

export function faceFor(mood: Mood, gesture: Gesture | null, blink: boolean, t: number): Face {
  const f: Face = { eyes: blink ? 0.12 : 1, joy: false, mouth: 'flat', brow: 0, browY: 0 };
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
    case 'sleep':
      f.eyes = 0.1;
      f.browY = -0.01;
      break;
    default:
      break;
  }
  if (gesture === 'cheer') {
    f.joy = true;
    f.mouth = 'o';
  } else if (gesture === 'wave') {
    f.mouth = 'smile';
  } else if (gesture === 'eat') {
    f.mouth = Math.sin(t * 14) > 0 ? 'o' : 'flat';
  }
  if (f.joy) f.eyes = 0;
  return f;
}
