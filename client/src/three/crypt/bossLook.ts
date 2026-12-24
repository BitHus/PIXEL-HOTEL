// WHO SITS ON THE BOSS FLOOR (24 Dec, draw only): half the trips it is the Bone King, half The Last Pour (mobs/lastPour.ts), in one of his
// four finishes. Chosen from the run's seed, so it stays the same all trip and everybody meets the same one in today's crypt. The rules
// know one boss ('bone_king'): same hp, moves, phases, loot and Book count. Nothing is saved.
import type { DungeonRun } from '@pixel-hotel/shared';
import type { BossFinish } from '../mobs/mobTypes.ts';

export interface BossLook {
  kind: 'bone_king' | 'last_pour';
  finish: BossFinish;
  name: string;
  /** What floats up at a slam / a rain, and the hint when the last phase begins. */
  rain: string;
  rainHint: string;
  /** The armour cracking (phase 2) and falling (phase 3). */
  crack: string;
  fallen: string;
}

const KING: Omit<BossLook, 'finish'> = { kind: 'bone_king', name: 'The Bone King', rain: 'bones!', rainHint: 'Bones will rain: leave the circles!', crack: 'armour cracks!', fallen: 'armour falls!' };
const POUR: Omit<BossLook, 'finish'> = { kind: 'last_pour', name: 'The Last Pour', rain: 'last round!', rainHint: 'The tap bursts: leave the circles!', crack: 'staves crack!', fallen: 'hoops burst!' };
/** His own oak is the usual one; each other finish about one in six. */
const FINISHES: readonly BossFinish[] = ['oak', 'claret', 'oak', 'patina', 'oak', 'reserve'];

/** The boss's look on this trip (a run without a seed, as in some tests: the Bone King). */
export function bossLookOf(run: Partial<Pick<DungeonRun, 'seed'>>): BossLook {
  if (run.seed === undefined) return { ...KING, finish: 'oak' };
  let h = Math.imul((run.seed ^ 0x5bd1e995) >>> 0, 0x9e3779b1) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return { ...(h & 1 ? POUR : KING), finish: FINISHES[(h >>> 1) % FINISHES.length]! };
}
