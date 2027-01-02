// LW13 BOOK OF THE LAND (docs/PLAN-LIVELY-WORLDS-4DEC.md LW13): the Book's "Land" tab, the to-do list of the land. Pure.
// TWO kinds of entry:
//  - COUNTED (their fact is in the save): the landmarks (RealmState.landmarks), the WILD FINDS (BIG-LAND-4: a find block in Player.seen,
//    written by the ledger when it first came into the bag) and the daily find kinds (Player.seen 'find:<kind>', written by claimDailyFind).
//    BIG-LAND-4 (owner 18 Dec: no counters on the land): the lantern glimmers are no longer entries (a numbered list was a counter); the
//    tab shows no group counts (client bookPanel.ts).
//  - SIGHTINGS (critters, weather): only the client can see them, so they live on the DEVICE (a small list the client keeps), are shown
//    with "???" until seen and NEVER count for the percent or a reward.
// The tab is its own list (not a BookTab): it is not part of the Book's whole percent, the "New!" marks or the skill points.
// REWARDS: the usual 25 / 50 / 75 / 100 steps as data (shared/data/bookLand.json); shipped at 0 gems = milestones only (OWNER OPEN).

import data from '../data/bookLand.json';
import { BOOK_REWARD_STEPS, LAND_SIGHTINGS_MAX, LAND_WEATHER_SEEN_MIN, SHOWPIECES_ON_OWN_LAND } from './config.ts';
import type { GameState } from './gameState.ts';
import { FIND_KINDS, findSeenKey } from './realm/dailyFinds.ts';
import { LANDMARKS } from './realm/landmarks.ts';
import { lanternsFound } from './realm/lanternHunt.ts';
import type { LifeFlags } from './realm/lifeFlags.ts';
import type { Weather } from './realm/sky.ts';
import type { SeenMap } from './types.ts';
import { WILD_FIND_DEFS } from './wildFindTypes.ts';

export type LandGroup = 'landmark' | 'wild' | 'find' | 'critter' | 'weather';
export const LAND_GROUPS: readonly LandGroup[] = ['landmark', 'wild', 'find', 'critter', 'weather'];
export const LAND_GROUP_NAMES: Record<LandGroup, string> = { landmark: 'Landmarks', wild: 'Wild finds', find: 'Daily finds', critter: 'Critters', weather: 'Weather' };
/** The groups whose facts are in the save: only these count for the percent. */
const COUNTED: readonly LandGroup[] = ['landmark', 'wild', 'find'];

export const LAND_TAB_NAME = 'Land';
/** Shown on an old (generator 1) land. */
export const LAND_TAB_OLD_LAND = 'This old land has no wild finds or daily finds.';
export const LAND_TAB_INFO = 'What you found on your land. Sightings are kept on this device and do not count.';

interface NamedRow {
  id: string;
  name: string;
  line: string;
  /** WA3: a rare critter of the weather (the rare frame on its card). */
  rare?: boolean;
}
const D = data as unknown as {
  critters: NamedRow[];
  weather: NamedRow[];
  findLines: Record<string, string>;
  hints: Record<LandGroup, string>;
  rewards: LandReward[];
  proposed: { percent: number; gems: number }[];
};

export const LAND_CRITTERS: readonly NamedRow[] = D.critters;
export const LAND_WEATHER: readonly NamedRow[] = D.weather;

export interface LandEntry {
  /** '<group>:<id>' ("landmark:old_well", "wild:wild_bush", "find:glint", "critter:frog", "weather:rain"); unique in the tab. */
  key: string;
  id: string;
  group: LandGroup;
  name: string;
  /** One calm line about it (shown once found). */
  line: string;
  /** What a grey card says in its sheet: how to find it, never where. */
  hint: string;
  /** True = save-backed, counts for the percent; false = a sighting (this device only). */
  counted: boolean;
  /** WA3: a rare critter of the weather (shared realm/todayCorner.ts RARE_CRITTER_KINDS): its card gets the rare frame. */
  rare: boolean;
}

const entry = (group: LandGroup, id: string, name: string, line: string, rare = false): LandEntry => ({ key: `${group}:${id}`, id, group, name, line, hint: D.hints[group], counted: COUNTED.includes(group), rare });

const ENTRIES: readonly LandEntry[] = [
  ...LANDMARKS.map((l) => entry('landmark', l.id, l.name, l.line)),
  ...WILD_FIND_DEFS.map((f) => entry('wild', f.id, f.name, f.line, f.rank === 'rare')),
  ...FIND_KINDS.map((k) => entry('find', k.id, k.name, D.findLines[k.id] ?? '')),
  ...LAND_CRITTERS.map((c) => entry('critter', c.id, c.name, c.line, c.rare === true)),
  ...LAND_WEATHER.map((w) => entry('weather', w.id, w.name, w.line)),
];

/** 2 Jan 2027: the landmarks no longer stand on the own land, so one that was never found is not asked any more; a found one stays in the Book. */
const shownIn = (e: LandEntry, f: LandFacts): boolean => e.group !== 'landmark' || SHOWPIECES_ON_OWN_LAND.landmarks || landEntryFound(e, f).found;

/** The entries this player's Land tab shows and counts. */
export const landEntriesOf = (f: LandFacts): readonly LandEntry[] => ENTRIES.filter((e) => shownIn(e, f));

/** Every entry the Land tab knows, in group order then data order (landEntriesOf = the ones a player sees). */
export function landEntries(): readonly LandEntry[] {
  return ENTRIES;
}

// ---------- sightings (device only) ----------

/** The device's sightings: entry key ('critter:frog', 'weather:rain') -> the time first seen. */
export type LandSightings = Record<string, number>;

const SIGHTING_KEYS: ReadonlySet<string> = new Set(ENTRIES.filter((e) => !e.counted).map((e) => e.key));
export const isSightingKey = (key: string): boolean => SIGHTING_KEYS.has(key);
export const critterSightingKey = (kind: string): string => `critter:${kind}`;

/** The sighting key of the weather over the land now, or null when it is too faint to count (the fade at a block edge). */
export function weatherSightingKey(weather: Weather, amount: number): string | null {
  if (weather === 'clear') return 'weather:clear';
  return amount >= LAND_WEATHER_SEEN_MIN ? `weather:${weather}` : null;
}

/** Reads a stored sightings list: only known keys with a sane time survive (junk, old kinds and a broken text give {}). */
export function parseSightings(raw: string | null | undefined): LandSightings {
  if (!raw) return {};
  let o: unknown;
  try {
    o = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof o !== 'object' || o === null || Array.isArray(o)) return {};
  const out: LandSightings = {};
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    if (Object.keys(out).length >= LAND_SIGHTINGS_MAX) break;
    if (isSightingKey(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
  }
  return out;
}

/** Adds what is seen now. Returns the SAME object when nothing is new (the caller saves only on a change); a first time is never moved. */
export function addSightings(old: LandSightings, keys: readonly (string | null)[], at: number): LandSightings {
  let out = old;
  for (const k of keys) {
    if (k === null || !isSightingKey(k) || out[k] !== undefined) continue;
    out = { ...out, [k]: at };
  }
  return out;
}

// ---------- facts + progress ----------

/** Everything the tab reads. The first three come from the save; `sightings` from the device ({} when not known). */
export interface LandFacts {
  /** Landmark id -> the time found. */
  landmarks: Readonly<Record<string, number>>;
  /** The found glimmer indexes. */
  lanterns: readonly number[];
  seen: SeenMap;
  sightings: LandSightings;
  /** False = an old (generator 1) land: it has no landmarks, wild finds or daily finds, so the counted entries stay grey there. Missing = true. */
  island?: boolean;
}

export function landFacts(state: { realm: Pick<GameState['realm'], 'landmarks' | 'lanternHunt'> & { gen?: number }; player: { seen: SeenMap } }, sightings: LandSightings = {}): LandFacts {
  return { landmarks: state.realm.landmarks ?? {}, lanterns: lanternsFound(state.realm), seen: state.player.seen, sightings, island: state.realm.gen === 2 };
}

export interface LandFound {
  found: boolean;
  /** When first found or seen (0 = not known). */
  at: number;
  /** Daily find kinds only: how many were dug up. */
  count: number;
}

const NOT: LandFound = { found: false, at: 0, count: 0 };

/** Is this entry found (counted) or seen (sighting), and since when? An entry flips on its first fact and never back. */
export function landEntryFound(e: Pick<LandEntry, 'group' | 'id' | 'key'>, f: LandFacts): LandFound {
  if (e.group === 'landmark') {
    const at = f.landmarks[e.id];
    return at === undefined ? NOT : { found: true, at, count: 0 };
  }
  if (e.group === 'wild') {
    const s = f.seen[e.id];
    return s ? { found: true, at: s.firstSeenAt, count: s.count } : NOT;
  }
  if (e.group === 'find') {
    const s = f.seen[findSeenKey(e.id)];
    return s ? { found: true, at: s.firstSeenAt, count: s.count } : NOT;
  }
  const at = f.sightings[e.key];
  return at === undefined ? NOT : { found: true, at, count: 0 };
}

export interface LandProgress {
  found: number;
  total: number;
}

const tally = (f: LandFacts, pick: (e: LandEntry) => boolean): LandProgress => {
  const list = landEntriesOf(f).filter(pick);
  return { found: list.filter((e) => landEntryFound(e, f).found).length, total: list.length };
};

/** The COUNTED entries found: the tab's "n / N found" and its percent. Sightings are never in it. */
export const landProgress = (f: LandFacts): LandProgress => tally(f, (e) => e.counted);
/** The sightings seen on this device (shown as its own line; no reward). */
export const landSightingsProgress = (f: LandFacts): LandProgress => tally(f, (e) => !e.counted);
/** One group's share ("Landmarks 3 / 7"). */
export const landGroupProgress = (f: LandFacts, group: LandGroup): LandProgress => tally(f, (e) => e.group === group);

/** The found entries first, then the grey ones; inside each the data order (stable), group by group. */
export function landFoundFirst(entries: readonly LandEntry[], f: LandFacts): LandEntry[] {
  return LAND_GROUPS.flatMap((g) => {
    const list = entries.filter((e) => e.group === g);
    return [...list.filter((e) => landEntryFound(e, f).found), ...list.filter((e) => !landEntryFound(e, f).found)];
  });
}

// ---------- rewards (milestones while every amount is 0) ----------

export interface LandReward {
  percent: number;
  gems: number;
  hat: string | null;
}
export const LAND_REWARDS: readonly LandReward[] = D.rewards;
/** The numbers put to the owner (OWNER OPEN); the game does not read them. */
export const LAND_REWARDS_PROPOSED: readonly { percent: number; gems: number }[] = D.proposed;
/** True once the owner sets an amount or a hat: until then a step is a milestone, with nothing to take. */
export const LAND_REWARDS_PAY = LAND_REWARDS.some((r) => r.gems > 0 || r.hat !== null);

/** Every step with its state: 'reached' (the counted share is far enough) or 'locked'. Nothing is claimed: no wallet, no ledger, no save. */
export function landRewards(f: LandFacts): (LandReward & { state: 'locked' | 'reached' })[] {
  const p = landProgress(f);
  return LAND_REWARDS.map((r) => ({ ...r, state: p.total > 0 && p.found * 100 >= r.percent * p.total ? 'reached' : 'locked' }));
}

/** The Land tab shows only with the realm life flag (config REALM_LIFE_ENABLED or ?life=1), like the other LIVELY WORLDS parts. */
export const bookLandOn = (flags: Pick<LifeFlags, 'life'>): boolean => flags.life;

/** Sanity for the data: the steps are the Book's steps. */
export const LAND_REWARD_STEPS_OK = LAND_REWARDS.length === BOOK_REWARD_STEPS.length && LAND_REWARDS.every((r, i) => r.percent === BOOK_REWARD_STEPS[i]);
