// TRY NEXT (GP3-1, docs/RESEARCH-GAMEPLAY-3DEC.md): the 3 nearest unfinished goals, each from a DIFFERENT loop, so "what now?" always
// has an answer. Pure: plain facts in (the client reads them from the GameAPI views), a ranked list out. No rng, no clock (`now` passed
// in). No reward, no streak, no timer pressure: only a pointer to something that is already yours to do. Goals that END AT THE BAR
// (a commission, a brew, a dish: the tavern pays) rank a little ahead of equals.
import { getMaterialType } from './materials.ts';
import { BOOK_REWARDS, BOOK_TAB_NAMES, BOOK_TABS, bookProgress, rewardKey, type BookTab } from './book.ts';
import { GEAR_PIECES, type GearPiece, type GearSlot } from './gear.ts';
import { nextPiece } from './forge.ts';
import type { MaterialId, Player } from './types.ts';
import type { SupplyGoal } from './supplyHint.ts';
import { EXPLORE_TEXT, type ExplorePlace } from './explorePlaces.ts';

export const TRY_NEXT_COUNT = 3;
/** A goal that ends at the bar counts this much closer (0..1 of "remaining"). */
export const TRY_NEXT_BAR_BONUS = 0.15;

export type TryNextLoop = 'table' | 'commission' | 'brew' | 'cook' | 'supply' | 'plant' | 'quest' | 'book' | 'gear' | 'explore';
/** Where Go leads: a panel, the travel map, or just a hint when the thing stands in the tavern. */
export type TryNextGo = 'commissions' | 'quests' | 'book' | 'workshop' | 'forge' | 'travel' | 'tavern' | 'square' | 'land' | 'explore';

/** Fixed loop order: the tie-break (the tavern loops first). */
const LOOP_ORDER: readonly TryNextLoop[] = ['table', 'commission', 'brew', 'cook', 'supply', 'quest', 'plant', 'book', 'gear', 'explore'];

export interface TryNextFacts {
  now: number;
  /** getCommissionBoard(): open board and its cards (only the fields used). */
  commissions: { open: boolean; cards: readonly { item: string; qty: number; have: number; filled: boolean; refusal: string | null }[] } | null;
  /** getTavern().brews / .cooks (readyAt on the same clock as `now`). */
  brews: readonly { readyAt: number }[];
  cooks: readonly { readyAt: number }[];
  /** getFarm(): ripe plants waiting, plants still growing. */
  farm: { ripe: number; growing: number } | null;
  /** FH-C1: getFarm().land: ripe and growing plants on your land (absent / null = none or the land is not open yet). */
  land?: { ripe: number; growing: number } | null;
  /** getQuestBoard() daily + event rows (claimed rows are ignored; a ready row is a goal at 0). */
  quests: readonly { text: string; progress: number; target: number; claimed: boolean; ready: boolean }[];
  /** bookFacts(player). */
  book: readonly BookFact[];
  /** gearFacts(player). */
  gear: readonly GearFact[];
  /** T13C-3: the staged-discovery ids open now (getStaging().open); absent = everything open (a save that is not staged). */
  open?: readonly string[];
  /** T14-2 (tester 14 Dec): supplyHint.ts supplyGoal(bag, land open): the crop the next brew lacks and where it comes from. Absent / null = none. */
  supply?: SupplyGoal | null;
  /** PACE 23 Dec: the open second-table goal (secondTable.ts): the gems in the wallet, the chairs still to buy and what they
   *  cost; 0 to buy = they wait in the bag. Absent / null = not open. */
  table?: { gems: number; cost: number; chairs: number } | null;
  /** 27 DEC: explorePlaces.ts: ways to play that are open but never tried, best first. Absent = none. */
  explore?: readonly ExplorePlace[];
}

/** T13C-3 (tester 13 Dec C): the staged thing a loop's Go opens; a loop whose thing the Menu still hides is not offered. */
const LOOP_STAGE: Partial<Record<TryNextLoop, string>> = { commission: 'commissions', book: 'book', gear: 'workshop', quest: 'quests' };

export interface BookFact {
  tab: BookTab;
  name: string;
  found: number;
  total: number;
  /** The next unclaimed reward step in percent, or null when all of the tab are taken. */
  nextPercent: number | null;
}

export interface GearFact {
  name: string;
  /** Bars still missing (0 = can be forged now) and the bars it needs in all. */
  missing: number;
  total: number;
}

export interface TryNextGoal {
  loop: TryNextLoop;
  go: TryNextGo;
  title: string;
  /** One line: why it is the next thing. */
  why: string;
  /** 0 = ready now, up to 1 = far; the ranking key (bar bonus already taken off). */
  score: number;
  /** True when the goal ends at the bar. */
  atBar: boolean;
  /** An 'explore' goal: which place. */
  place?: ExplorePlace;
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const nameOf = (id: string): string => {
  try {
    return getMaterialType(id as MaterialId).name.toLowerCase();
  } catch {
    return id;
  }
};

/** Book facts from the player (the tab closest to its next reward is the book goal). */
export function bookFacts(player: Pick<Player, 'seen' | 'bookRewards'> & { splicesFound?: readonly string[] }): BookFact[] {
  return BOOK_TABS.map((tab) => {
    const p = bookProgress(player.seen, tab, player.splicesFound ?? []);
    const step = (BOOK_REWARDS[tab] ?? []).map((r) => r.percent).find((pc) => !player.bookRewards.includes(rewardKey(tab, pc)));
    return { tab, name: BOOK_TAB_NAMES[tab], found: p.found, total: p.total, nextPercent: step ?? null };
  });
}

/** Gear facts: for each slot the next forge piece and how many bars the bag lacks (the caller passes the bag's materials). */
export function gearFacts(gear: readonly string[], materials: Readonly<Record<string, number | undefined>>): GearFact[] {
  const tools: readonly GearSlot[] = ['pickaxe', 'axe', 'rod', 'bucket'];
  const slots = [...new Set(GEAR_PIECES.map((g) => g.slot))].filter((s) => tools.includes(s));
  const out: GearFact[] = [];
  for (const slot of slots) {
    const piece: GearPiece | null = nextPiece(gear as never, slot);
    if (!piece) continue;
    const entries = Object.entries(piece.bars) as [string, number][];
    const total = entries.reduce((s, [, n]) => s + n, 0);
    const missing = entries.reduce((s, [b, n]) => s + Math.max(0, n - (materials[b] ?? 0)), 0);
    out.push({ name: piece.name, missing, total });
  }
  return out;
}

/** One candidate per loop (the best of that loop), unsorted. */
function candidates(f: TryNextFacts): TryNextGoal[] {
  const out: TryNextGoal[] = [];
  const add = (g: Omit<TryNextGoal, 'score'> & { remaining: number }): void => {
    const { remaining, ...rest } = g;
    out.push({ ...rest, score: Math.max(0, remaining - (g.atBar ? TRY_NEXT_BAR_BONUS : 0)) });
  };

  if (f.table) {
    const { chairs, cost, gems } = f.table;
    const short = Math.max(0, cost - gems);
    const more = chairs === 1 ? 'one more chair' : `${chairs === 2 ? 'two' : chairs} more chairs`;
    if (chairs === 0) add({ loop: 'table', go: 'tavern', atBar: true, remaining: 0, title: 'Company at the table', why: 'You have a seat in your bag: put it at your table.' });
    else add({ loop: 'table', go: 'square', atBar: true, remaining: 0.15 + 0.5 * (short / cost), title: 'Company at the table', why: short === 0 ? `You have the ${cost} gems for ${more}: Plank & Peg on the castle square.` : `${gems} of ${cost} gems for ${more} at your table. Your guests pay for ${chairs === 1 ? 'it' : 'them'}.` });
  }

  if (f.commissions?.open) {
    const open = f.commissions.cards.filter((c) => !c.filled);
    const fillable = open.find((c) => c.refusal === null);
    if (fillable) {
      add({ loop: 'commission', go: 'commissions', atBar: true, remaining: 0, title: 'Hand in a request', why: `The board wants ${plural(fillable.qty, nameOf(fillable.item))} and your bag has them.` });
    } else {
      const near = open.filter((c) => c.have < c.qty).sort((a, b) => (a.qty - a.have) / a.qty - (b.qty - b.have) / b.qty)[0];
      if (near) add({ loop: 'commission', go: 'commissions', atBar: true, remaining: 0.3 + 0.5 * ((near.qty - near.have) / near.qty), title: 'Fill a request', why: `The board wants ${plural(near.qty, nameOf(near.item))}; you have ${near.have}.` });
    }
  }

  const brewsReady = f.brews.filter((b) => f.now >= b.readyAt).length;
  if (brewsReady > 0) add({ loop: 'brew', go: 'tavern', atBar: true, remaining: 0, title: 'Collect a brew', why: `${plural(brewsReady, 'barrel')} ready to tap into mugs for the bar.` });
  else if (f.brews.length > 0) {
    const left = Math.min(...f.brews.map((b) => b.readyAt - f.now));
    add({ loop: 'brew', go: 'tavern', atBar: true, remaining: 0.4 + 0.5 * Math.min(1, left / 600_000), title: 'Your brew is ripening', why: `About ${Math.max(1, Math.ceil(left / 60_000))} min until the barrel is ready.` });
  }

  const cooksReady = f.cooks.filter((c) => f.now >= c.readyAt).length;
  if (cooksReady > 0) add({ loop: 'cook', go: 'tavern', atBar: true, remaining: 0, title: 'Collect a dish', why: `${plural(cooksReady, 'batch', 'batches')} done on the stove, ready for the food counter.` });
  else if (f.cooks.length > 0) {
    const left = Math.min(...f.cooks.map((c) => c.readyAt - f.now));
    add({ loop: 'cook', go: 'tavern', atBar: true, remaining: 0.4 + 0.5 * Math.min(1, left / 300_000), title: 'A dish is cooking', why: `About ${Math.max(1, Math.ceil(left / 60_000))} min until the stove is done.` });
  }

  // T14-2: the bar would run dry with nothing to brew: name the missing crop and the Seed Barrow (or the seeds already in the bag).
  if (f.supply) add({ loop: 'supply', go: f.supply.go, atBar: true, remaining: 0.2, title: f.supply.title, why: f.supply.why });

  // FH-C1: the land is where the first hour farms; its ripe plants are a goal of their own (one 'plant' goal at most: the land first, else the farm room).
  if (f.land && f.land.ripe > 0) add({ loop: 'plant', go: 'land', atBar: false, remaining: 0.04, title: 'Harvest your land', why: `${plural(f.land.ripe, 'plant')} ripe on your land, waiting for a punch.` });
  else if (f.farm && f.farm.ripe > 0) add({ loop: 'plant', go: 'travel', atBar: false, remaining: 0.05, title: 'Harvest ripe plants', why: `${plural(f.farm.ripe, 'plant')} full grown and waiting for a punch.` });

  const open = f.quests.filter((q) => !q.claimed && q.target > 0);
  const ready = open.find((q) => q.ready);
  if (ready) add({ loop: 'quest', go: 'quests', atBar: false, remaining: 0.02, title: 'Take a quest reward', why: `Done: ${ready.text}` });
  else {
    const near = open.slice().sort((a, b) => (a.target - a.progress) / a.target - (b.target - b.progress) / b.target)[0];
    if (near && near.progress > 0) add({ loop: 'quest', go: 'quests', atBar: false, remaining: 0.2 + 0.6 * ((near.target - near.progress) / near.target), title: 'Finish a quest', why: `${near.text} (${near.progress} of ${near.target}).` });
  }

  const book = f.book
    .filter((b) => b.nextPercent !== null && b.total > 0)
    .map((b) => ({ b, need: Math.max(0, Math.ceil((b.nextPercent! * b.total) / 100) - b.found) }))
    .sort((a, c) => a.need / a.b.total - c.need / c.b.total || a.need - c.need)[0];
  if (book) add({ loop: 'book', go: 'book', atBar: false, remaining: book.need === 0 ? 0.03 : Math.min(0.95, 0.25 + book.need * 0.1), title: book.need === 0 ? 'Take a Book reward' : `Next Book page: ${book.b.name}`, why: book.need === 0 ? `${book.b.name} reached ${book.b.nextPercent}%: the reward waits.` : `${plural(book.need, 'more find')} to ${book.b.nextPercent}% of ${book.b.name}.` });

  // T13B-7 (tester 13 Dec B): only a tool with at least one of its bars in the bag (no bars = the mine is still far off for a newcomer),
  // and Go opens the Workshop on its FORGE tab (it opened Crafting: no pickaxe there).
  const gear = f.gear.filter((g) => g.missing < g.total).sort((a, b) => a.missing / a.total - b.missing / b.total)[0];
  if (gear) add({ loop: 'gear', go: 'forge', atBar: false, remaining: gear.missing === 0 ? 0.04 : Math.min(0.95, 0.3 + 0.6 * (gear.missing / gear.total)), title: gear.missing === 0 ? `Forge the ${gear.name.toLowerCase()}` : `Next tool: ${gear.name.toLowerCase()}`, why: gear.missing === 0 ? 'You have every bar for it.' : `${plural(gear.missing, 'bar')} short.` });

  return out;
}

/** The goals to show: at most `count`, best first, never two from the same loop. 27 DEC: a place never tried keeps the last row (the waiting
 *  work always won, so fishing, the crypt, the mine, the own room and online were never named); more such places only fill empty rows. */
export function tryNext(f: TryNextFacts, count = TRY_NEXT_COUNT): TryNextGoal[] {
  const places = (f.explore ?? []).map((place): TryNextGoal => ({ loop: 'explore', go: 'explore', place, ...EXPLORE_TEXT[place], score: 1, atBar: false }));
  const work = candidates(f)
    .filter((g) => f.open === undefined || LOOP_STAGE[g.loop] === undefined || f.open.includes(LOOP_STAGE[g.loop]!))
    .sort((a, b) => a.score - b.score || LOOP_ORDER.indexOf(a.loop) - LOOP_ORDER.indexOf(b.loop))
    .slice(0, places.length > 0 && count > 1 ? count - 1 : count);
  return [...work, ...places].slice(0, count);
}
