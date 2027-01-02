// FISHING FEEL 17 DEC (owner: "fishing feels boring"): pure helpers for how the core action FEELS in 3D. Look only: the rules (timing,
// odds, the reel) stay in shared/src/fishing.ts. No three.js, no clock, no Math.random: time and rolls come in, so every number is tested.
//   - the ROD BEND: a spring that follows the line's load (float, nibble twitch, bite yank, the strike whip, the fight's strain)
//   - the LINE: slack sag while waiting, taut in the bite and the reel, a hum (a small standing wave) when the strain is high
//   - the LEAPS: a fighting fish jumps clear of the water on a dash; the caught one flies out of the water to the angler
import { FISH_EARLY_LOCK_MS, FISH_NIBBLE_MS, FISH_TICK_MS, type FishInput, type FishPhase, type GainList, type Rank } from '@pixel-hotel/shared';

/** One item already flew to the hand. A double hook still leaves a second fish to show. */
export function catchExtras(gains: GainList, held: string): GainList {
  const extras = gains.slice();
  const i = extras.findIndex(g => g.itemId === held);
  const shown = extras[i];
  if (shown?.count === 1) extras.splice(i, 1);
  else if (shown) extras[i] = { ...shown, count: shown.count - 1 };
  return extras;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** The rod's bend spring: x = the bend (radians summed over the pole; + = toward the line, - = whipped back), v = its speed. */
export interface RodSpring {
  x: number;
  v: number;
}
export const ROD_STIFF = 170;
export const ROD_DAMP = 14;
/** The bend never goes past these (radians over the whole pole): a hard pull, a whip back. */
export const ROD_MAX = 1.5;
export const ROD_MIN = -0.5;

/** One step of the rod spring toward `target` (dtMs is capped, so a slow frame never throws it); `rod` = this rod's own spring (rodFeel.ts). */
export function springStep(s: RodSpring, target: number, dtMs: number, rod: { stiff: number; damp: number } = { stiff: ROD_STIFF, damp: ROD_DAMP }): RodSpring {
  const dt = Math.min(50, Math.max(0, dtMs)) / 1000;
  const a = (target - s.x) * rod.stiff - s.v * rod.damp;
  const v = s.v + a * dt;
  const x = Math.max(ROD_MIN, Math.min(ROD_MAX, s.x + v * dt));
  return { x, v: x === ROD_MAX || x === ROD_MIN ? 0 : v };
}

/** What the bobber is doing (shared bobberState().look). */
export type BobberLook = 'float' | 'nibble' | 'under' | 'reel' | 'none';

/** The bend the rod settles to: a light droop while the bobber floats, a twitch on a nibble, a deep yank while the bobber is under, and
 *  in the reel a load that grows with the line strain (0..1); a heavy pull or a dive loads it a little more. */
export function rodLoad(look: BobberLook, strain = 0, mood?: string): number {
  if (look === 'float') return 0.06;
  if (look === 'nibble') return 0.12;
  if (look === 'under') return 0.75;
  if (look === 'reel') return 0.25 + 1.05 * clamp01(strain) + (mood === 'pull' || mood === 'dive' ? 0.15 : 0);
  return 0;
}

/** A kick to the rod's speed on a fishing moment (radians/s): the nibble and the bite pull the tip down, the strike WHIPS it back
 *  (the angler yanks), a tug in the reel snaps it down, the catch lifts it out of the water. */
export function rodKick(t: 'nibble' | 'bite' | 'hooked' | 'tug' | 'caught' | 'escaped'): number {
  switch (t) {
    case 'nibble':
      return 1.5;
    case 'bite':
      return 4.8;
    case 'hooked':
      return -11; // 25 Dec: a strike, not a crack: the rod swings back and settles
    case 'tug':
      return 5;
    case 'caught':
      return -7;
    case 'escaped':
      return -4;
  }
}

/** The line's sag (world units, at its middle): a small belly while waiting (more over a longer line), only a tick shallower on a nibble
 *  (R21-FISH-2: a straight line means the real bite and nothing else), taut in the bite, and in the reel the strain pulls it straight. */
export function lineSag(look: BobberLook, length: number, strain = 0): number {
  const belly = 0.05 + 0.035 * Math.max(0, length);
  if (look === 'float') return belly;
  if (look === 'nibble') return belly * 0.75;
  if (look === 'under') return 0.01;
  if (look === 'reel') return 0.45 * clamp01(1 - 2.2 * strain); // 24 Dec: a slack belly = reel in; from about half strain it is straight
  return 0.1;
}

/** R21-FISH-2: the drawn sag eases to its target instead of jumping (a jumping belly read as a loose line): the bite and the reel draw it
 *  tight in about 0.15 s, everything else settles softly. */
export function sagStep(sag: number, target: number, look: BobberLook, dtMs: number): number {
  const tau = look === 'under' || look === 'reel' ? 60 : 110;
  return target + (sag - target) * Math.exp(-Math.max(0, dtMs) / tau);
}

/** SMOOTH 25 DEC: a critically damped follow (no overshoot, starts and ends soft): `s` goes to `target` in about 4.5 / `rate` seconds. Exact, so
 *  every frame rate draws the same curve. */
export interface Glide {
  x: number;
  v: number;
}
export function glide(s: Glide, target: number, dtMs: number, rate: number): Glide {
  const dt = Math.max(0, dtMs) / 1000;
  const e = Math.exp(-rate * dt);
  const d = s.x - target;
  const w = (s.v + rate * d) * dt;
  return { x: target + (d + w) * e, v: (s.v - rate * w) * e };
}
/** How fast the bobber dives and comes back up (glide rates, 1/s): under in about 0.2 s, up in about 0.45 s. */
export const DIVE_RATE = 24;
export const RISE_RATE = 11;

/** R21-FISH-2 READABLE BITE: what the bobber does on the water. A NIBBLE = it stays afloat and only wobbles (one small dip and a sway,
 *  back upright within NIBBLE_WOBBLE_MS); the BITE = it is pulled under, stick and all (25 Dec: the drawing glides there and back, `glide`),
 *  and let go over the last part of the window.
 *  `drop` = how far it sinks (model units, times the bobber's scale), `tilt` = radians. `still` = reduced motion: one lean, no sway. */
export const NIBBLE_WOBBLE_MS = 420;
export const NIBBLE_DROP = 0.03;
export const BITE_DROP = 0.25;
export function bobberPose(look: BobberLook, nibbleAgeMs: number, underFrac: number, still = false, weight = 1): { drop: number; tilt: number } {
  if (look === 'under') return { drop: underFrac > 0.22 ? BITE_DROP : 0, tilt: 0 };
  if (look === 'reel' || look === 'none' || nibbleAgeMs < 0 || nibbleAgeMs >= NIBBLE_WOBBLE_MS) return { drop: 0, tilt: 0 };
  const k = nibbleAgeMs / NIBBLE_WOBBLE_MS;
  const hump = Math.sin(k * Math.PI) ** 2; // no corner at either end
  return { drop: NIBBLE_DROP * hump * weight, tilt: (still ? 0.2 * hump : 0.4 * Math.sin(k * Math.PI * 2) * hump) * weight };
}

/** 25 DEC: the angler stands a little across the line, so the rod is seen from its side and not end-on: the extra turn (radians) for a line that
 *  runs at `lineYaw` when the camera stands at `camYaw`; none when the line already runs across the picture. */
export const ASIDE = 0.6;
export function standAside(lineYaw: number, camYaw: number): number {
  const d = lineYaw - camYaw;
  return ASIDE * Math.cos(d) * (Math.sin(d) >= 0 ? 1 : -1);
}

/** RARE IN THE WATER (23 Dec): a rarer fish nibbles heavier: the bobber rocks and dips more (bobberPose `weight`), its ring is wider. Still
 *  only a wobble: the bobber stays afloat (the bite is the only time it is gone). */
export const NIBBLE_WEIGHT: Record<Rank, number> = { common: 1, rare: 1.25, ultra_rare: 1.4, legendary: 1.55 };

/** RARE IN THE WATER: the glint that runs over a rare fish's back from tail to head: `at` along the body (-0.5 .. 0.5), `size` 0..1. Rarer =
 *  more often. Reduced motion: one still, soft glint. Commons have none. */
export const GLINT_MS = 700;
export const GLINT_EVERY_MS: Record<Rank, number> = { common: 0, rare: 2000, ultra_rare: 1500, legendary: 1100 };
export function fishGlint(rank: Rank, ms: number, still = false): { at: number; size: number } {
  const every = GLINT_EVERY_MS[rank];
  if (!every) return { at: 0, size: 0 };
  if (still) return { at: 0.15, size: 0.6 };
  const k = (ms % every) / GLINT_MS;
  return k >= 1 ? { at: 0, size: 0 } : { at: -0.3 + 0.65 * k, size: Math.sin(k * Math.PI) };
}

/** R21-FISH-2: a ring on the water at `ageMs`: a nibble makes one small faint ring close to the bobber, the bite (and a landing) wide bright ones.
 *  25 Dec: it runs out fast and slows down, and fades in and out. */
export const RING_MS = { small: 520, wide: 1100 } as const;
export function waterRing(kind: 'small' | 'wide', ageMs: number): { scale: number; opacity: number } {
  const k = clamp01(ageMs / RING_MS[kind]);
  const out = 1 - (1 - k) ** 2;
  const fade = Math.min(1, k * 8) * (1 - k) ** 1.5;
  return kind === 'small' ? { scale: 1 + 0.7 * out, opacity: 0.45 * fade } : { scale: 1 + 4 * out, opacity: 0.95 * fade };
}
/** 25 DEC: when the bite sends out its rings (ms after the dip): three as the bobber goes, then one more every RING_EVERY_MS while it is under. */
export const BITE_RINGS_MS = [0, 170, 360] as const;
export const RING_EVERY_MS = 520;
export function biteRings(wasMs: number, nowMs: number): number {
  let n = BITE_RINGS_MS.filter((ms) => ms >= wasMs && ms < nowMs).length;
  for (let ms = BITE_RINGS_MS[2] + RING_EVERY_MS; ms < nowMs; ms += RING_EVERY_MS) if (ms >= wasMs) n++;
  return n;
}

/** The line's hum: a small sideways standing wave at point k (0 = rod tip, 1 = bobber) that grows with the strain; zero below HUM_FROM. */
export const HUM_FROM = 0.35;
export function lineHum(strain: number, k: number, t: number): number {
  const s = clamp01((strain - HUM_FROM) / (1 - HUM_FROM));
  return s * 0.03 * Math.sin(k * Math.PI) * Math.sin(t * 47);
}

/** A leap's arc at k (0..1): straight from `from` to `to`, lifted by a parabola that peaks at `height` halfway. */
export function leapArc(k: number, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, height: number): { x: number; y: number; z: number } {
  const c = clamp01(k);
  return { x: from.x + (to.x - from.x) * c, y: from.y + (to.y - from.y) * c + 4 * height * c * (1 - c), z: from.z + (to.z - from.z) * c };
}

/** A fight leap: the fish clears the water on a fresh dash (mood 'burst'), never twice within LEAP_GAP_MS; `roll` 0..1 (client random). */
export const LEAP_GAP_MS = 2200;
export const LEAP_CHANCE = 0.6;
export function fightLeapNow(prevMood: string | undefined, mood: string | undefined, sinceLastMs: number, roll: number): boolean {
  return mood === 'burst' && prevMood !== 'burst' && sinceLastMs >= LEAP_GAP_MS && roll < LEAP_CHANCE;
}
/** F4: YOU READ THE FISH IN THE WATER: right after the hook every fish shows how it fights, once, within OPENING_MS: a diver pulls the
 *  bobber under, a heavy one tows it slowly out, a darter zigzags (and leaps at OPENING_LEAP_MS). `dip` = down, `out` = away from the
 *  angler, `side` = across, all world units. Look only: the bar and its fish do not change. */
export const OPENING_MS = 1000;
export const OPENING_LEAP_MS = 320;
export function openingMove(style: 'heavy' | 'dart' | 'dive' | undefined, ms: number): { dip: number; out: number; side: number } {
  const k = ms / OPENING_MS;
  if (!style || k <= 0 || k >= 1) return { dip: 0, out: 0, side: 0 };
  const hump = Math.sin(k * Math.PI);
  if (style === 'dive') return { dip: 0.42 * Math.min(1, hump * 1.6), out: 0, side: 0 };
  if (style === 'heavy') return { dip: 0.05 * hump, out: 0.55 * hump, side: 0 };
  return { dip: 0, out: 0, side: 0.4 * Math.sin(k * Math.PI * 4) * hump };
}
/** THE FIRST SECOND IN THE WATER (28 Dec): next to openingMove each way of fighting leaves its own mark on the water, seen from every side: a
 *  heavy fish rolls long waves to your feet, a darter leaves a zigzag, a diver a swirl that is sucked down. `scale` = its size (1 = full), `turn` =
 *  the swirl's spin (radians), `drawn` = how much of the zigzag is there (0..1). A thing or a chest leaves none (null); reduced motion: the
 *  same mark, still, that only fades in and out. */
export const FIGHT_MARK_MS = 1000;
export interface FightMark {
  scale: number;
  turn: number;
  drawn: number;
  opacity: number;
}
export function fightMark(style: 'heavy' | 'dart' | 'dive' | undefined, ms: number, still = false): FightMark | null {
  const k = ms / FIGHT_MARK_MS;
  if (!style || k <= 0 || k >= 1) return null;
  const opacity = 0.9 * Math.min(1, k * 7) * Math.min(1, (1 - k) * 2.5);
  if (still) return { scale: 0.8, turn: 0, drawn: 1, opacity };
  const out = 1 - (1 - k) ** 2;
  if (style === 'heavy') return { scale: 0.4 + 0.6 * out, turn: 0, drawn: 1, opacity };
  if (style === 'dart') return { scale: 1, turn: 0, drawn: Math.min(1, k * 1.7), opacity };
  return { scale: 1 - 0.75 * k * k, turn: 9 * k + 5 * k * k, drawn: 1, opacity };
}

/** AFTER A TOO EARLY PULL (28 Dec): the next cast waits FISH_EARLY_LOCK_MS. The bobber hangs at the rod tip that long, then lights up once:
 *  ready. `glow` 0..1, `swell` = its size (reduced motion: only the light). Null = over: the rod goes away. */
export const READY_MS = 320;
export function castRecovery(sinceMs: number, still = false): { glow: number; swell: number } | null {
  const ms = sinceMs - FISH_EARLY_LOCK_MS;
  if (ms < 0) return { glow: 0, swell: 1 };
  if (ms >= READY_MS) return null;
  const glow = still ? 1 : 1 - (ms / READY_MS) ** 2; // there at once: that is the moment to cast
  return { glow, swell: still ? 1 : 1 + 0.45 * Math.sin((ms / READY_MS) * Math.PI) };
}

/** 1 JAN NO TAP IS LOST. The line leaves the rod about 0.85 s before the bobber lies on the water. A second tap in that time (or just after it
 *  lands) is a habit, never a strike: it does not pull the line up. `landedMs` = ms since the landing, null = still in the air. */
export const LAND_GUARD_MS = 250;
export function pressCounts(phase: FishPhase, landedMs: number | null): boolean {
  return phase !== 'wait' || (landedMs !== null && landedMs >= LAND_GUARD_MS);
}
/** The finger on the reel, queued for the next step. Down and up before the step could run would cancel each other out (the box never
 *  moves): that pair is a tap. */
export function queueHold(queue: FishInput[], on: boolean): void {
  if (!on && queue[queue.length - 1]?.t === 'press') queue[queue.length - 1] = { t: 'tap' };
  else queue.push({ t: on ? 'press' : 'release' });
}
/** And the fish waits for the bobber: a quick bite (a hot spot, a full streak) came while it was still flying. In the air the clock stops short of
 *  the first nibble; a normal wait loses nothing. */
export function flightElapsed(waitMs: number, dtMs: number): number {
  return Math.min(dtMs, Math.max(0, waitMs - FISH_NIBBLE_MS - FISH_TICK_MS));
}
export const FIGHT_LEAP_MS = 520;
export const FIGHT_LEAP_HEIGHT = 0.55;

/** The catch leap out of the water to the angler: rarer catches hang in the air longer. */
export const CATCH_LEAP_MS: Record<Rank, number> = { common: 520, rare: 600, ultra_rare: 720, legendary: 860 };
export const CATCH_LEAP_HEIGHT = 1.1;
/** How strongly a leaping fish glows in its rank colour (rare things must look rare): commons stay a plain silhouette. */
export const LEAP_GLOW: Record<Rank, number> = { common: 0, rare: 0.35, ultra_rare: 0.65, legendary: 1 };

/** The splash size (0..1.5, fishWater3d createSplash) of a reel moment: a dash, a heavy pull's wallow, a dive's plunge. */
export function thrashSplash(mood: string | undefined): number {
  return mood === 'dive' ? 1.2 : mood === 'pull' ? 0.8 : mood === 'burst' ? 0.6 : 0;
}
