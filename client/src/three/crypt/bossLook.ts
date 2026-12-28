// WHO SITS ON THE BOSS FLOOR (24 Dec, draw only): half the trips it is the Bone King, half The Last Pour (mobs/lastPour.ts), in one of his
// four finishes. Chosen from the run's seed, so it stays the same all trip and everybody meets the same one in today's crypt. The rules
// know one boss ('bone_king'): same hp, moves, phases, loot and Book count. Nothing is saved.
// 28 Dec: before that, the rule itself picks the Stone Watcher for one trip in three (run.watcher): he has blows of his own (bossPhases.ts).
import { kingMixSeed, type DungeonRun } from '@pixel-hotel/shared';
import type { BossFinish } from '../mobs/mobTypes.ts';

export interface BossLook {
  kind: 'bone_king' | 'last_pour' | 'stone_watcher';
  finish: BossFinish;
  name: string;
  /** What floats up at a rain. */
  rain: string;
  /** The armour cracking (phase 2) and falling (phase 3). */
  crack: string;
  fallen: string;
  /** The hint line when phase 2 / phase 3 begins. */
  hints: readonly [string, string];
}

const KING: Omit<BossLook, 'finish'> = { kind: 'bone_king', name: 'The Bone King', rain: 'bones!', crack: 'armour cracks!', fallen: 'armour falls!', hints: ['Watch for the slam!', 'Bones will rain: leave the circles!'] };
const POUR: Omit<BossLook, 'finish'> = { kind: 'last_pour', name: 'The Last Pour', rain: 'last round!', crack: 'staves crack!', fallen: 'hoops burst!', hints: ['Watch for the slam!', 'The tap bursts: leave the circles!'] };
const WATCHER: BossLook = { kind: 'stone_watcher', finish: 'oak', name: 'The Stone Watcher', rain: '', crack: 'straps snap!', fallen: 'cloak falls!', hints: ['Two sweeps, then the slam!', 'He is faster now: keep moving!'] };
/** From crypt tier IV his blows come in any order (kingMixSeed): then no order is promised. */
const WATCHER_MIXED: BossLook = { ...WATCHER, hints: ['Sweep or slam: watch his arms!', WATCHER.hints[1]] };
/** His own oak is the usual one; each other finish about one in six. */
const FINISHES: readonly BossFinish[] = ['oak', 'claret', 'oak', 'patina', 'oak', 'reserve'];

/** The boss's look on this trip (a run without a seed, as in some tests: the Bone King). */
export function bossLookOf(run: Partial<Pick<DungeonRun, 'seed' | 'watcher' | 'tier'>>): BossLook {
  if (run.watcher) return kingMixSeed({ tier: run.tier, seed: run.seed ?? 0 }) === undefined ? WATCHER : WATCHER_MIXED;
  if (run.seed === undefined) return { ...KING, finish: 'oak' };
  let h = Math.imul((run.seed ^ 0x5bd1e995) >>> 0, 0x9e3779b1) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return { ...(h & 1 ? POUR : KING), finish: FINISHES[(h >>> 1) % FINISHES.length]! };
}
