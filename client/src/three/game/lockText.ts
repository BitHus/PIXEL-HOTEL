// LOCKED PLACES SAY HOW FAR YOU ARE (blind playtest 23 Dec: "Serve more guests to open it" never said how many). One wording for every lock
// the player meets (Worlds card, castle gate, roads, town map, stalls, boards, Menu): what you have of what it takes, and one way to earn
// more. Pure, no rules: the needs come from shared staging.json and config, what you have from stageStore.ts.
import { MINE_UNLOCK_LEVEL, RENOWN_BASE, stageStep, type StageId } from '@pixel-hotel/shared';

/** What the player has now: tavern renown and player level. */
export interface LockProgress {
  renown: number;
  level: number;
}

export interface LockText {
  /** The full line: '120 of 200 renown. Serve guests: 10 or more each.' */
  locked: string;
  /** The few words under a cloud on the map: '120 of 200 renown'. */
  hint: string;
}

const n = (x: number): string => x.toLocaleString('en-US');

export function renownLock(have: number, need: number): LockText {
  const hint = `${n(have)} of ${n(need)} renown`;
  return { hint, locked: `${hint}. Serve guests: ${RENOWN_BASE} or more each.` };
}

export function levelLock(have: number, need: number): LockText {
  const hint = `Level ${have} of ${need}`;
  return { hint, locked: `${hint}. Serve guests to level up.` };
}

/** A staged thing's lock. Only what is still missing is named. */
export function stageLock(stage: StageId, p: LockProgress): LockText {
  const { renown, level } = stageStep(stage);
  if (p.level >= level) return renownLock(Math.min(p.renown, renown), renown);
  if (p.renown >= renown) return levelLock(p.level, level);
  const r = renownLock(p.renown, renown);
  return { hint: r.hint, locked: `${r.hint}, level ${p.level} of ${level}. Serve guests for both.` };
}

/** How full the bar of a lock line is (0..1), from its first 'a of b'; null = the line has no count ('Coming soon'). */
export function lockPart(line: string): number | null {
  const m = /([\d,]+) of ([\d,]+)/.exec(line);
  if (!m) return null;
  const [have, need] = [m[1]!, m[2]!].map((x) => Number(x.replace(/,/g, ''))) as [number, number];
  return need > 0 ? Math.min(1, have / need) : null;
}

/** The mine's lock line, the same at its Travel card and at the mine's own door in the wood; null = open. */
export function mineLockText(level: number): string | null {
  return level < MINE_UNLOCK_LEVEL ? levelLock(level, MINE_UNLOCK_LEVEL).locked : null;
}
