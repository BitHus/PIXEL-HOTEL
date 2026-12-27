// THE FORGE, close by (owner 27 Dec, sheet Bladen/poppetje-aan-het-werk.png, panel 6): pure numbers of the look over your own doll's shoulder at the smith's
// anvil on the square: where everything stands, how the hammer goes and what the bar does under it. No three.js objects, no DOM; tested in
// forgeShot.test.ts. Drawn by forgeScene3d.ts; the ore, the gems and the bars are forge3d.ts and shared/src/forge.ts.
import { ACTION_MS } from '../people/pose3d.ts';
import { strikeEase, strikePhase, strikeTiming } from '../people/strike.ts';
import type { View } from '../tavern/closeShot.ts';

type P3 = readonly [number, number, number];

/** The set stands where the town's anvil stands: x to the right on screen, y from the ground, +z toward the doll (cells). It is a bigger anvil OVER the
 *  small one, so its top lies a little higher. */
export const TOP = 0.86;
/** The bar when it is done, and the lump it starts as (half of the way is one blow). */
export const BAR = { x: 0.14, z: 0.0, w: 0.36, h: 0.085, d: 0.15 } as const;
export const LUMP = { w: 0.25, h: 0.135, d: 0.135 } as const;
/** Where the doll stands (on a step, else its chin is at the anvil) and how far it turns from straight ahead. */
export const SMITH = { x: -0.42, z: 0.58, step: 0.4, turn: -0.35 } as const;
/** How much bigger the arms are here, and how much longer they may grow on top of it. */
export const ARMS = { girth: 1.35, hammer: 1.25, tongs: 2.6 } as const;
/** From the fist to the middle of the hammer's head, and half its head (from the middle to the face that strikes). */
export const HAMMER = { long: 0.42, face: 0.13, side: 10 } as const;
/** The tongs: from the bar's end to the hand. */
export const TONGS = 0.34;

/** The eye. */
export const VIEW: View = { eye: [1.0, 2.65, 2.75], look: [-0.04, 1.0, 0.1], fov: 42 };

export function forgeView(w: number, h: number): View {
  const wide = Math.max(0, Math.min(1, (w / h - 0.6) / 0.9));
  return { eye: VIEW.eye, look: [VIEW.look[0] - 0.2 * wide, VIEW.look[1], VIEW.look[2]], fov: VIEW.fov - 4 * wide };
}

/** Somebody at `p` (the set's own frame) would stand in the picture: between the eye and the anvil, or up against your doll. */
const CLEAR = 1.15;
export function inTheWay(p: { x: number; z: number }): boolean {
  const [ex, , ez] = VIEW.eye;
  const t = Math.max(0, Math.min(1, (p.x * ex + p.z * ez) / (ex * ex + ez * ez)));
  return Math.hypot(p.x - ex * t, p.z - ez * t) < CLEAR || Math.hypot(p.x - SMITH.x, p.z - SMITH.z) < CLEAR;
}

// ---- THE WORK: one bar after the other. The bar comes out of the fire on the tongs, two blows, done.
export const FETCH_MS = 200;
export const BLOWS = 2;
export const BLOW_MS = ACTION_MS.hammer;
const TIMING = strikeTiming(BLOW_MS);
export const HIT_MS = TIMING.hitMs;
export const BAR_MS = FETCH_MS + BLOWS * BLOW_MS;
/** At most this many bars wait for the hammer (a hold that smelts everything): the picture never runs far behind the bag. */
export const WAIT_MAX = 3;

export interface Beat {
  /** 0 = in the fire, 1 = on the anvil. */
  there: number;
  /** Ms into the blow going on, null = the hammer waits. */
  blow: number | null;
  /** Blows that have landed on this bar. */
  hits: number;
  done: boolean;
}
/** What happens `ms` after this bar came into the fire. */
export function beatAt(ms: number): Beat {
  if (ms < FETCH_MS) return { there: strikeEase('back', ms / FETCH_MS), blow: null, hits: 0, done: false };
  const t = ms - FETCH_MS;
  const n = Math.floor(t / BLOW_MS);
  if (n >= BLOWS) return { there: 1, blow: null, hits: BLOWS, done: true };
  const blow = t - n * BLOW_MS;
  return { there: 1, blow, hits: n + (blow >= HIT_MS ? 1 : 0), done: false };
}

/** The size of the bar after `hits` blows (a share between two while it gives way). */
export function barSize(hits: number): { w: number; h: number; d: number } {
  const k = Math.max(0, Math.min(1, hits / BLOWS));
  return { w: LUMP.w + (BAR.w - LUMP.w) * k, h: LUMP.h + (BAR.h - LUMP.h) * k, d: LUMP.d + (BAR.d - LUMP.d) * k };
}

/** The hammer: where the fist is and how the handle stands: `up` = degrees above level, `side` = degrees it points to the left. */
export interface Swing { fist: P3; up: number; side: number }
export const REST: Swing = { fist: [0.2, 1.02, 0.44], up: 58, side: 8 };
export const WIND: Swing = { fist: [0.2, 1.34, 0.52], up: 100, side: 8 };
/** Level over the bar when the face is on it (the head's middle stands `HAMMER.face` higher). */
const hitAt = (h: number): Swing => {
  const side = HAMMER.side;
  const a = (side * Math.PI) / 180;
  return { fist: [BAR.x + Math.sin(a) * HAMMER.long, TOP + h + HAMMER.face, BAR.z + Math.cos(a) * HAMMER.long], up: 0, side };
};
const mix = (a: Swing, b: Swing, k: number): Swing => ({
  fist: [0, 1, 2].map((i) => a.fist[i]! + (b.fist[i]! - a.fist[i]!) * k) as unknown as P3,
  up: a.up + (b.up - a.up) * k,
  side: a.side + (b.side - a.side) * k,
});
/** The hammer `ms` into a blow on a bar that is `h` high (null = at rest); `amp` < 1 = a small nudge (reduced motion). */
export function swingAt(ms: number | null, h: number, amp = 1): Swing {
  if (ms === null) return REST;
  const { phase, k } = strikePhase(ms, TIMING);
  const e = strikeEase(phase, k);
  const hit = hitAt(h);
  const wind = mix(REST, WIND, amp);
  const low = mix(REST, hit, amp);
  // It springs up a little from the iron.
  const off = mix(low, wind, 0.14);
  if (phase === 'windup') return mix(REST, wind, e);
  if (phase === 'strike') return mix(wind, low, e);
  if (phase === 'impact') return mix(low, off, e);
  return mix(off, REST, e);
}
/** The middle of the hammer's head. */
export function headAt(s: Swing): P3 {
  const [u, a] = [(s.up * Math.PI) / 180, (s.side * Math.PI) / 180];
  return [s.fist[0] - Math.sin(a) * Math.cos(u) * HAMMER.long, s.fist[1] + Math.sin(u) * HAMMER.long, s.fist[2] - Math.cos(a) * Math.cos(u) * HAMMER.long];
}
