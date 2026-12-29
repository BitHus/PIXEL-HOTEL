// THIS WEEK (Bouwlijst 55, 23 Dec): the page on the tavern's wall calendar. It gathers the weekly things that already exist, each from its own rule
// and only once that rule is open for this save: the festival, the guests' craving, the seed barrow's crop box, the pond's fish of the week, Nella's
// swap and the named visitor. Pure, read only: nothing here pays, takes or saves. On purpose no amounts, no time left and no 'missed' (vault 'Kennis
// na de eerste week'): a thing is there, or it is done.
import { cravingsOpen, cravings, weekIndexOf } from './cravings.ts';
import { weeklyBeachOffer } from './beach.ts';
import { MIDWINTER } from './events/midwinter.ts';
import { farmBoxView } from './farmOrders.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { getMaterialType } from './materials.ts';
import { notableOf, notableOpen } from './notables.ts';
import { unlocked } from './staging.ts';
import { festivals } from './tavernCalendar.ts';
import type { MaterialId } from './types.ts';
import { weighInView } from './weighIn.ts';

export type WeekThingId = 'festival' | 'craving' | 'visitor' | 'box' | 'fish' | 'beach';

export interface WeekThing {
  id: WeekThingId;
  title: string;
  /** What it is, in one line. */
  line: string;
  /** Where it is ('' = here in the tavern). */
  where: string;
  /** Pictures: material or furniture ids. */
  items: string[];
  /** The named visitor (notables.ts id) whose face stands for it. */
  visitor: string | null;
  /** Seen to this week. */
  done: boolean;
}

/** 'Turnip', 'Turnip and carrot', 'Turnip, carrot and barley'. */
export function nameList(names: readonly string[]): string {
  const low = names.map((n, i) => (i === 0 ? n : n.toLowerCase()));
  return low.length < 2 ? (low[0] ?? '') : `${low.slice(0, -1).join(', ')} and ${low.at(-1)}`;
}

const nameOf = (id: string): string => getMaterialType(id as MaterialId).name;

export function thisWeek(state: GameState, at: number): WeekThing[] {
  const out: WeekThing[] = [];
  const add = (t: Pick<WeekThing, 'id' | 'title' | 'line'> & Partial<WeekThing>): void => void out.push({ where: '', items: [], visitor: null, done: false, ...t });
  const open = unlocked(state);
  const seen = state.player.seen;
  const craved = cravings(weekIndexOf(at), state.player);

  for (const f of festivals()) {
    if (f.onDay(at)) add({ id: 'festival', title: f.name, line: 'The town is dressed for it.', where: 'Castle square', items: f.id === MIDWINTER.id ? [MIDWINTER.ticket] : [] });
  }
  if (open.includes('cravings') && cravingsOpen(state.tavern.renown))
    add({ id: 'craving', title: 'Guests crave', line: nameList([nameOf(craved.drink), craved.taste ? `something ${craved.taste}` : nameOf(craved.dish)]), where: 'On your menu', items: [craved.drink, craved.dish] });
  const visitor = notableOf(state.tavern.notable?.id);
  if (visitor && notableOpen(state.tavern.renown ?? 0)) {
    const met = state.tavern.notable!.met;
    add({ id: 'visitor', title: visitor.name, line: met ? 'Signed your book.' : `Would love ${visitor.wishText}.`, where: 'At your tables', visitor: visitor.id, done: met });
  }
  const box = farmBoxView(state, at);
  if (box) add({ id: 'box', title: 'Crop box', line: nameList(box.ask.map((a) => a.name)), where: 'The Seed Barrow', items: box.ask.map((a) => a.id), done: box.done });
  const fish = open.includes('lake') ? weighInView(seen, at) : null;
  if (fish) add({ id: 'fish', title: 'Fish of the week', line: `${fish.targetName}, the bigger the better`, where: 'The park pond', items: [fish.targetId], done: fish.next === null });
  const swap = weeklyBeachOffer(seen, at);
  if (swap) add({ id: 'beach', title: "Nella's swap", line: getFurnitureType(swap.result).name, where: 'South Beach', items: [swap.result], done: swap.claimed });
  return out;
}
