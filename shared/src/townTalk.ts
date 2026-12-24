// TK1 THE TOWN KNOWS YOU (ROADMAP NEXT 9; docs/ROADMAP-ARCHIVE.md TK1): tap a townsperson on the castle square and they say one line about
// YOU: your tavern, its renown rank, the drink on your taps, this week's craving, your best catch, what you wear, a trophy, the folk you ran
// errands for. Pure: the facts are read from the save (time and the open staged places passed in), the line is picked by a seed the client
// gives (no Math.random here). A fact is only known once staged discovery opened its place, so no line ever points at something locked.
// Looks and text only: no money, no save change.
import data from '../data/townTalk.json';
import { getClothing } from './clothing.ts';
import { cravings, cravingsOpen, weekIndexOf } from './cravings.ts';
import { ERRANDS, errandKey } from './errands.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { getMaterialType } from './materials.ts';
import { rankInfo, renownRankOf } from './renown.ts';
import { STAGE_IDS, type StageId } from './staging.ts';
import { isTrophy } from './trophyIds.ts';
import type { MaterialId, Rank } from './types.ts';

/** What the town knows about you. null / false / 0 = not known (the lines that need it are skipped). */
export interface TownTalkFacts {
  name: string;
  tavern: string;
  /** How townsfolk say the renown rank ("a warm stop"); null before rank 1. */
  rank: string | null;
  /** True before the first renown rank. */
  newcomer: boolean;
  /** A drink on your taps (lower case). */
  drink: string | null;
  /** This week's craved drink, once weekly cravings are open. */
  craving: string | null;
  /** Your heaviest catch and its length (cm), once the park is open. */
  catch: string | null;
  cm: number | null;
  /** The most notable piece you wear (lower case) and whether it is rare or better. */
  wear: string | null;
  rareWear: boolean;
  /** A trophy you took (its name), once trophies are open. */
  trophy: string | null;
  /** The last townsperson you ran an errand for, and how many errands you did (known from 2). */
  helped: string | null;
  errands: number;
}

export interface TownTalkLine {
  id: string;
  needs: (keyof TownTalkFacts)[];
  text: string;
}

const TALK = data as unknown as { rankWords: Record<string, string>; lines: TownTalkLine[] };
export const TOWN_TALK_LINES: readonly TownTalkLine[] = TALK.lines;

const RANKS: readonly Rank[] = ['common', 'rare', 'ultra_rare', 'legendary'];
/** The worn pieces in the order a passer-by notices them (a tie in rank goes to the earlier one). */
const WEAR_SLOTS = ['hat', 'back', 'hand', 'outer', 'face', 'shoesStyle', 'top', 'bottoms'] as const;

const lower = (s: string): string => (s.length > 0 ? s[0]!.toLowerCase() + s.slice(1) : s);
const materialName = (id: string): string | null => {
  try {
    return getMaterialType(id as MaterialId).name;
  } catch {
    return null;
  }
};

/** The facts of a save at `at`, with `open` = the staged places open now (staging.ts unlocked; default all). */
export function townTalkFacts(state: GameState, at: number, open: readonly StageId[] = STAGE_IDS): TownTalkFacts {
  const p = state.player;
  const renown = state.tavern?.renown ?? 0;
  const rankN = renownRankOf(renown);
  const rank = rankN >= 1 ? (TALK.rankWords[String(rankN)] ?? lower(rankInfo(rankN)?.name ?? '')) || null : null;

  const tap = (state.tavern?.taps ?? []).find((t) => t.mugs > 0) ?? state.tavern?.taps?.[0];
  const drinkName = tap ? materialName(tap.drink) : null;

  const craving = open.includes('cravings') && cravingsOpen(renown) ? materialName(cravings(weekIndexOf(at), p).drink) : null;

  let fish: string | null = null;
  let cm: number | null = null;
  if (open.includes('lake')) {
    const recs = Object.entries(p.fishRecords ?? {}).sort((a, b) => b[1].g - a[1].g || a[0].localeCompare(b[0]));
    const best = recs[0];
    if (best) {
      fish = materialName(best[0]);
      cm = Math.round(best[1].cm);
    } else {
      const big = Object.entries(p.biggest ?? {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      if (big) {
        fish = materialName(big[0]);
        cm = Math.round(big[1]);
      }
    }
  }

  let wear: string | null = null;
  let wearRank = -1;
  const look = state.look as unknown as Record<string, string | number | undefined>;
  for (const slot of WEAR_SLOTS) {
    const id = look?.[slot];
    if (typeof id !== 'string' || id === '') continue;
    const c = getClothing(id);
    if (!c) continue;
    const r = RANKS.indexOf(c.rank as Rank);
    if (r > wearRank) {
      wear = lower(c.name);
      wearRank = r;
    }
  }

  let trophy: string | null = null;
  if (open.includes('trophies')) {
    const taken = Object.entries(p.seen ?? {}).filter(([k, v]) => isTrophy(k) && v.count > 0).sort((a, b) => b[1].firstSeenAt - a[1].firstSeenAt || a[0].localeCompare(b[0]));
    if (taken[0]) {
      try {
        trophy = getFurnitureType(taken[0][0]).name;
      } catch {
        trophy = null;
      }
    }
  }

  const done = ERRANDS.map((e) => ({ e, s: p.seen?.[errandKey(e.id)] })).filter((x) => (x.s?.count ?? 0) > 0);
  done.sort((a, b) => b.s!.firstSeenAt - a.s!.firstSeenAt || a.e.id.localeCompare(b.e.id));
  const firstName = (n: string): string => n.split(' ')[0] ?? n;

  return {
    name: p.name,
    tavern: p.innName,
    rank,
    newcomer: rankN === 0,
    drink: drinkName ? lower(drinkName) : null,
    craving: craving ? lower(craving) : null,
    catch: fish ? lower(fish) : null,
    cm: fish ? cm : null,
    wear,
    rareWear: wear !== null && wearRank >= 1,
    trophy,
    helped: done[0] ? (done[0].e.name.startsWith('Mother ') ? done[0].e.name : firstName(done[0].e.name)) : null,
    errands: done.length >= 2 ? done.length : 0,
  };
}

const known = (f: TownTalkFacts, k: keyof TownTalkFacts): boolean => {
  const v = f[k];
  return v !== null && v !== false && v !== 0 && v !== '';
};

/** The lines these facts can fill. */
export function townTalkCandidates(f: TownTalkFacts): TownTalkLine[] {
  return TOWN_TALK_LINES.filter((l) => l.needs.every((k) => known(f, k)));
}

/** Fills the slots of a line from the facts. */
export function fillTownTalk(text: string, f: TownTalkFacts): string {
  return text.replace(/\{(\w+)\}/g, (_m, k: string) => String((f as unknown as Record<string, unknown>)[k] ?? ''));
}

const mix = (n: number): number => {
  let h = (n | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};

/** THE PICK: one line for a tap (`seed` from the client: a tap counter, a clock), never the line said last (`lastId`). Lines about you
 * (with needs) come up twice as often as the plain hellos. */
export function townTalkLine(f: TownTalkFacts, seed: number, lastId: string | null = null): { id: string; text: string } {
  const all = townTalkCandidates(f);
  const pool = all.filter((l) => l.id !== lastId);
  const from = pool.length > 0 ? pool : all;
  const weighted = from.flatMap((l) => (l.needs.length > 0 ? [l, l] : [l]));
  const l = weighted[mix(seed) % weighted.length]!;
  return { id: l.id, text: fillTownTalk(l.text, f) };
}
