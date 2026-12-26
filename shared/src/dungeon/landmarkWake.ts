// CRYPT 10 DEC LANDMARK WAKE: every crypt floor has ONE landmark (layout.ts step 8: fountain, statue, great brazier, pillar ring or
// sarcophagus). When the avatar first comes within LANDMARK_WAKE_BLOCKS of it, it WAKES: a seeded whisper line, a glow, and the stairs
// arrow shows from then on (the way down, even before the stairs were seen). LOOK ONLY: no rule reads it, the run state does not
// change (no SAVE field; the client keeps "woken" per floor in memory), no gold, gems, items or xp. Lines: shared/data/cryptWhispers.json.
// Pure.

import whisperData from '../../data/cryptWhispers.json';
import { LANDMARK_WAKE_BLOCKS } from '../config.ts';
import type { DecorProp, DungeonMap } from './run.ts';
import { LANDMARK_KINDS } from './themes.ts';

const LINES: Record<string, readonly string[]> = whisperData.lines;

/** The floor's landmark (the first decor of a landmark kind), or null (none placed). */
export function floorLandmark(map: Pick<DungeonMap, 'decor'>): DecorProp | null {
  return (map.decor ?? []).find((d) => LANDMARK_KINDS.includes(d.kind) || d.kind === 'camp_rest') ?? null;
}

/** True when the point (world px) is within LANDMARK_WAKE_BLOCKS of the landmark's centre (block units, centre to point). */
export function landmarkNear(lm: Pick<DecorProp, 'c' | 'r'>, x: number, y: number, block: number): boolean {
  return Math.hypot(x / block - (lm.c + 0.5), y / block - (lm.r + 0.5)) <= LANDMARK_WAKE_BLOCKS;
}

/** A 32-bit hash of the run seed and the floor (its own salt, never the layout's rng). */
function whisperHash(seed: number, floor: number): number {
  let h = Math.imul((seed ^ 0x51ab7e) >>> 0, 0x9e3779b1) ^ Math.imul(floor + 3, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** The landmark's line for this run seed and floor (the same for everyone on the same seed). */
export function landmarkWhisper(seed: number, floor: number, kind: string): string {
  const list = LINES[kind] ?? LINES.statue!;
  return list[whisperHash(seed, floor) % list.length]!;
}
