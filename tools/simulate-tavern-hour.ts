// What a REAL tavern hour pays (npx tsx tools/simulate-tavern-hour.ts): the real guest rules with one player who serves, harvests, cooks, brews and walks to
// the farm, at three paces; seeds are paid. The source of TAVERN_HOUR_GEMS in shared/src/balance.ts. The paces and work times are assumptions, no human was timed.
import { SHOP_TICK_MS } from '../shared/src/config.ts';
import type { GameState } from '../shared/src/gameState.ts';
import { deliverOrder, stepTavern } from '../shared/src/guests.ts';
import { levelForXp } from '../shared/src/levels.ts';
import { CROP_TYPES, DRINK_TYPES, FIXED_FOOD_TYPES, getMaterialType } from '../shared/src/materials.ts';
import { seededRng } from '../shared/src/rng.ts';
import { openOrders } from '../shared/src/tavern.ts';
import { tavernWorld, tidy, withAle, withHatch, withLongTable } from '../shared/src/tavernTest.ts';
import type { MaterialId } from '../shared/src/types.ts';

const HARVEST_S = 4; // punch and plant again; a harvest gives 3 crops
const BREW_S = 12;
const PLATE_S = 3; // a batch of 4 plates in 12 s of hand work
const FARM_TRIP_MS = 10 * 60_000;
const PACES = { slow: { serve: 20, work: 1.7, trip: 140 }, normal: { serve: 14, work: 1, trip: 100 }, fast: { serve: 9, work: 0.7, trip: 60 } };
const MENUS = { everyday: { drinks: ['root_ale', 'briar_beer'], dishes: ['potato_stew', 'roasted_turnip'] }, 'stew only': { drinks: [] as string[], dishes: ['potato_stew'] } };
const STAGES = { 'level 3': { level: 3, renown: 150 }, 'level 8': { level: 8, renown: 600 } };

/** Seconds of work and gems of seed (30% come back) behind one plate or mug. */
function behind(id: string): { work: number; seeds: number } {
  const food = FIXED_FOOD_TYPES.find((f) => f.id === id);
  const drink = DRINK_TYPES.find((d) => d.id === id);
  const n = food ? 1 : drink!.mugs;
  let harvests = 0;
  let seeds = 0;
  for (const [crop, qty] of Object.entries((food ?? drink!).inputs)) {
    harvests += qty! / 3;
    seeds += (qty! / 3) * (CROP_TYPES.find((c) => c.id === crop)?.seedPrice ?? 4) * 0.7;
  }
  return { work: (harvests * HARVEST_S + (food ? PLATE_S : BREW_S)) / n, seeds: seeds / n };
}

function hour(at: { level: number; renown: number }, menu: { drinks: string[]; dishes: string[] }, pace: (typeof PACES)['normal'], seed: number): { gems: number; guests: number } {
  let xp = 0;
  while (levelForXp(xp) < at.level) xp += 20;
  const rng = seededRng(seed);
  let s: GameState = withHatch(withLongTable(withAle()));
  const stand = s.items.find((i) => i.typeId === 'tap_stand')!.uid;
  const hatch = s.items.at(-1)!.uid;
  const on = Object.fromEntries([...menu.drinks, ...menu.dishes].map((id) => [id, { on: true, price: getMaterialType(id as MaterialId).baseValue }]));
  s = { ...s, player: { ...s.player, xp, seen: { ...s.player.seen, 'served:root_ale': { count: 9, firstSeenAt: 0 } } }, tavern: { ...s.tavern, renown: at.renown, nextGuestInMs: 0, menu: { ...s.tavern.menu, ...on } } };
  const taps = menu.drinks.map((drink, slot) => ({ standUid: stand, slot, drink, mugs: 7 })) as GameState['tavern']['taps'];
  const stash = menu.dishes.map((dish, slot) => ({ pieceUid: hatch, slot, dish, plates: 4 })) as GameState['tavern']['stash'];
  const before = s.player.wallet.gems;
  let [busy, trip, guests, seeds] = [0, 0, 0, 0];
  for (let t = SHOP_TICK_MS; t <= 3_600_000; t += SHOP_TICK_MS) {
    s = { ...s, tavern: { ...s.tavern, taps, stash } }; // always in stock: the work behind it is paid in time below
    s = stepTavern(s, { ...tavernWorld(s), guestRamp: true }, SHOP_TICK_MS, rng, t).state;
    if (busy > 0) {
      busy -= SHOP_TICK_MS;
      continue;
    }
    if (t - trip > FARM_TRIP_MS) {
      trip = t;
      busy = pace.trip * 1000;
      continue;
    }
    s = tidy(s, t);
    const guest = openOrders(s.tavern)[0];
    if (!guest) continue;
    const item = guest.order!.item;
    const done = deliverOrder({ ...s, tavern: { ...s.tavern, tray: [{ item }] } }, rng, guest.id, t);
    if (!done) continue;
    s = done.state;
    const b = behind(item);
    guests++;
    seeds += b.seeds;
    busy = (pace.serve + b.work * pace.work) * 1000;
  }
  return { gems: tidy(s, 3_600_000).player.wallet.gems - before - seeds, guests };
}

for (const [stage, at] of Object.entries(STAGES))
  for (const [name, menu] of Object.entries(MENUS))
    for (const [pace, p] of Object.entries(PACES)) {
      const runs = [982, 1959].map((seed) => hour(at, menu, p, seed));
      const mean = (k: 'gems' | 'guests'): number => Math.round((runs[0]![k] + runs[1]![k]) / 2);
      console.log(`${stage}, ${name}, ${pace}: ${mean('gems')} gems an hour, ${mean('guests')} guests`);
    }
