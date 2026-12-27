// LEVEL GIFTS (27 Dec, design note Level-beloningen, package B1): every level from 2 to MAX_LEVEL gives a gift (data shared/data/levelGifts.json):
// fixed things, a choice of 1 of 3, or a milestone that is still being built ('later': shown, never taken, given once it exists).
// - A taken gift is 'level:<n>' in GameState.quests.claimed (the paid list of the quest board, as the Surveyor's 'survey:<id>' does): no new
//   save field, no SAVE bump. What waits is derived from the level, so an old save finds every gift it missed.
// - Things only, through the ledger (reason 'level_gift'): never gems or gold (balanceLevelGifts.test.ts).
// - The titles are titles.json rules on the level; the free skill resets are skills.ts bonusRespecs. The card only names them. Pure.
import data from '../data/levelGifts.json';
import { SKILL_RESPEC_BONUS_EVERY } from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { xpForNextLevel, LEVEL_TOTAL_XP } from './levels.ts';
import { bestTitle, TITLES } from './titles.ts';
import type { MaterialId } from './types.ts';

export interface LevelGift {
  level: number;
  materials?: Partial<Record<MaterialId, number>>;
  /** Furniture type ids (an id may repeat). */
  furniture?: string[];
  /** Clothing ids: the four Hearthkeeper pieces (levels 30, 55, 80 and 100). */
  clothing?: string[];
  /** Choose one of these three furniture types. */
  pick?: string[];
  /** A milestone that is not built yet, in words. */
  later?: string;
  /** Something this level lets you do from now on, in words (the rule itself reads the level: chopping.ts canSkipGames). */
  opens?: string;
  /** The UI icon of a `later` or `opens` milestone. */
  icon?: string;
  /** What the level itself opens, in words. */
  note?: string;
  /** A milestone without a choice (choices and `later` ones always are). */
  milestone?: boolean;
}

export const LEVEL_GIFTS: readonly LevelGift[] = (data as unknown as { gifts: LevelGift[] }).gifts;
export const LEVEL_GIFT_NOTE = 'level:';
/** Beside the claim of a choice: which of the three it was ('level-pick:<n>:<id>'), only so the card can name it. */
const pickNote = (level: number): string => `level-pick:${level}:`;
export const levelGiftClaimId = (level: number): string => `${LEVEL_GIFT_NOTE}${level}`;

/** ahead = not reached; ready = take it; pick = choose it; taken; later = reached, but still being built. */
export type LevelGiftState = 'ahead' | 'ready' | 'pick' | 'taken' | 'later';
export interface LevelGiftRow extends LevelGift {
  state: LevelGiftState;
  milestone: boolean;
  /** The title this level gives. */
  title?: string;
  /** The piece chosen at a choice level that was taken. */
  chosen?: string;
  /** This level gives a free skill reset. */
  freeReset: boolean;
}

export interface LevelCard {
  level: number;
  /** Xp inside this level and what the whole level takes; null at the top level. */
  xp: { have: number; need: number } | null;
  /** The best title of the player, whatever earned it. */
  title: string | null;
  /** Fixed gifts that wait, lowest level first. */
  ready: LevelGiftRow[];
  /** Choices that wait, lowest level first. */
  picks: LevelGiftRow[];
  nextMilestone: LevelGiftRow | null;
  /** Every level, 2 to the top. */
  rows: LevelGiftRow[];
}

const titleOfLevel = (level: number): string | undefined => TITLES.find((t) => t.rule.kind === 'level' && t.rule.min === level)?.name;

function rowOf(g: LevelGift, level: number, claimed: ReadonlySet<string>): LevelGiftRow {
  const state: LevelGiftState = claimed.has(levelGiftClaimId(g.level)) ? 'taken' : g.level > level ? 'ahead' : g.later ? 'later' : g.pick ? 'pick' : 'ready';
  const title = titleOfLevel(g.level);
  const note = state === 'taken' && g.pick ? pickNote(g.level) : null;
  const chosen = note && [...claimed].find((c) => c.startsWith(note))?.slice(note.length);
  return { ...g, ...(chosen && g.pick!.includes(chosen) ? { chosen } : {}), state, milestone: g.milestone === true || !!g.pick || !!g.later || !!g.opens, ...(title ? { title } : {}), freeReset: g.level % SKILL_RESPEC_BONUS_EVERY === 0 };
}

export function levelGiftRows(state: Pick<GameState, 'player' | 'quests'>): LevelGiftRow[] {
  const claimed = new Set(state.quests?.claimed ?? []);
  return LEVEL_GIFTS.map((g) => rowOf(g, state.player.level, claimed));
}

export function levelCard(state: GameState): LevelCard {
  const { level, xp } = state.player;
  const rows = levelGiftRows(state);
  const next = xpForNextLevel(level);
  const from = LEVEL_TOTAL_XP[level - 1] ?? 0;
  return {
    level,
    xp: next === null ? null : { have: Math.max(0, xp - from), need: next - from },
    title: bestTitle(state)?.name ?? null,
    ready: rows.filter((r) => r.state === 'ready'),
    picks: rows.filter((r) => r.state === 'pick'),
    nextMilestone: rows.find((r) => r.state === 'ahead' && r.milestone) ?? null,
    rows,
  };
}

function give(state: GameState, level: number, things: Pick<LevelGift, 'materials' | 'furniture' | 'clothing'>, at: number): GameState | null {
  const id = levelGiftClaimId(level);
  const paid = applyChange(state, { reason: 'level_gift', ...(things.materials ? { materials: things.materials } : {}), ...(things.furniture ? { addFurniture: things.furniture } : {}), ...(things.clothing ? { addClothing: things.clothing } : {}), note: id }, at);
  return paid && { ...paid, quests: { ...paid.quests, claimed: [...(paid.quests?.claimed ?? []), id] } };
}

/** Takes every fixed gift of the levels reached, one ledger entry per level. Null when nothing waits. */
export function claimLevelGifts(state: GameState, at: number): GameState | null {
  let next = state;
  for (const g of levelGiftRows(state)) if (g.state === 'ready') next = give(next, g.level, g, at) ?? next;
  return next === state ? null : next;
}

/** Takes one of the three things of a reached choice level. Null = not reached, taken already, or not one of the three. */
export function pickLevelGift(state: GameState, level: number, id: string, at: number): GameState | null {
  const g = levelGiftRows(state).find((r) => r.level === level);
  if (g?.state !== 'pick' || !g.pick!.includes(id)) return null;
  const next = give(state, level, { furniture: [id] }, at);
  return next && { ...next, quests: { ...next.quests, claimed: [...next.quests.claimed, pickNote(level) + id] } };
}
