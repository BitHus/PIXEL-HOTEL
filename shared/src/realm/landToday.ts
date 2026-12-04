// WA2 TODAY ON THE LAND + SINCE YOU WERE AWAY (docs/RESEARCH-WORLD-ACTIVITIES-4DEC.md F1; ref ACNH morning routine, Sky's daily list):
// the few lines of the small card that shows on entering the land (after the first visit): the finds still in the ground, one land job
// and where, the rare critter of the weather when one is out (WA3); and, when the device remembers an earlier visit, what changed meanwhile
// (wild patches that grew back, plants that ripened, new finds). Every line is read from existing state; NO streak, NO count of days,
// nothing is lost when the card is ignored. Pure: the time, the last visit, the flags and the rare critter now are passed in.
// The card itself is client/src/three/realm/landTodayCard3d.ts. (WA1 today's corner was dropped by the owner, 4 Dec.)
import { FORAGE_REGROW_MS } from '../config/realmForage.ts';
import { LAND_TODAY_CARD_MS } from '../config/realmLife.ts';
import { readingMs } from '../text.ts';
import { dailyFindsView, utcDay } from './dailyFinds.ts';
import type { RareCritterKind } from './rareCritter.ts';
import type { RealmState } from './state.ts';

export interface LandTodayInput {
  realm: RealmState;
  /** The API clock now (ms). */
  at: number;
  /** When this device last stood on this land (ms), or null (no 'while you were away' part). */
  since: number | null;
  /** The flags of the page (lifeFlags): finds = LW3 daily finds. */
  flags: { finds: boolean };
  /** The land job rows of today's board (caller filters to 'd_land_*'): title, the direction line, done. */
  jobs: readonly { title: string; where: string | null; done: boolean }[];
  /** WA3: the rare critter out now (rareCritterNow), or null. */
  rare?: RareCritterKind | null;
}

export interface LandToday {
  /** Today's lines. */
  today: string[];
  /** 'While you were away' lines (empty = no such part). */
  away: string[];
  /** How long the card stays (ms): at least LAND_TODAY_CARD_MS, longer for a longer text (readingMs). */
  ms: number;
}

/** WA3: the card's line per rare critter (no place: it shows near you). */
export const RARE_CRITTER_LINES: Readonly<Record<RareCritterKind, string>> = {
  mist_heron: 'A pale heron stands by the water this dawn.',
  glow_frog: 'A glow frog is out by the water.',
  silver_hare: 'A silver hare sits in the golden grass.',
  snow_fox: 'A snow fox walks the land.',
};

const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);

/** The card's lines, or null when there is nothing to say (gen 1, or nothing out and nothing changed). */
export function landToday(input: LandTodayInput): LandToday | null {
  const { realm, at, since, flags } = input;
  if (realm.gen !== 2) return null;
  const day = utcDay(at);
  const today: string[] = [];
  if (flags.finds) {
    const open = dailyFindsView({ realm }, at).length;
    today.push(open > 0 ? `${open} ${plural(open, 'find lies', 'finds lie')} on your land.` : "Today's finds are all dug up.");
  }
  const job = input.jobs.find((j) => !j.done && j.where);
  if (job) today.push(`Land job: ${job.title}, ${job.where}.`);
  if (input.rare) today.push(RARE_CRITTER_LINES[input.rare]);
  const away: string[] = [];
  if (since !== null && since < at) {
    let grew = 0;
    for (const t of Object.values(realm.forage ?? {})) {
      const back = t + FORAGE_REGROW_MS;
      if (back > since && back <= at) grew++;
    }
    if (grew > 0) away.push(`${grew} wild ${plural(grew, 'patch', 'patches')} grew back.`);
    let ripe = 0;
    for (const p of Object.values(realm.plants ?? {})) if (p.readyAt > since && p.readyAt <= at) ripe++;
    if (ripe > 0) away.push(`${ripe} ${plural(ripe, 'plant is', 'plants are')} ripe.`);
    if (flags.finds && utcDay(since) < day) away.push('New finds lie out today.');
  }
  if (today.length === 0 && away.length === 0) return null;
  const text = [...today, ...away].join(' ');
  return { today, away, ms: Math.max(LAND_TODAY_CARD_MS, readingMs(text)) };
}
