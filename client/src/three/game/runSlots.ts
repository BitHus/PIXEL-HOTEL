// THE BAR IN A RUN (owner 26 Dec, scheme B): the mine and the crypt keep the same bar under your thumb, so you choose there what you hold.
// Your own slots stay where they are; what a run needs (a pickaxe and the insect net in the mine, a weapon in the crypt, the potions and food you carry) fills the free
// slots first, then takes the place of a stack that has no use down there. Only a picture: the saved bar never changes. Potion and food are the run's own counters. Pure.

export const RUN_POTION = '@potion';
export const RUN_FOOD = '@food';

export type RunPlace = 'mine' | 'crypt';

/** Slot placement, highlighting and taps must agree on what goes in the hand. */
export const usableRunTool = (place: RunPlace, slot: string | null): boolean =>
  place === 'mine' ? slot === 'pickaxe' || slot === 'net' : slot === 'weapon';

/** What the bar reads of a run, and what its slots press. */
export interface RunBarSource {
  place: RunPlace;
  potions: number;
  food: number;
  /** Health is full: a potion would be wasted (the run refuses it). */
  healthy: boolean;
  bag: number;
  bagMax: number;
  drink(): void;
  eat(): void;
  openBag(): void;
}

/** The run's own counters on the bar, in the order you first had them. One that runs out stays until the run ends, so no slot ever moves;
 *  one you never had takes no slot. `had` = null at the start of a run. */
export function runExtras(had: readonly string[] | null, r: Pick<RunBarSource, 'place' | 'potions' | 'food'>): string[] {
  const out = [...(had ?? [])];
  if (r.potions > 0 && !out.includes(RUN_POTION)) out.push(RUN_POTION);
  if (r.place === 'crypt' && r.food > 0 && !out.includes(RUN_FOOD)) out.push(RUN_FOOD);
  return out;
}

/** The ids per slot. EVERY WEAPON YOU PUT ON THE BAR STAYS WHERE IT IS (tester 29 Dec: a potion or lunch box took its place and the slots
 *  moved with the weapon you held). `need` = the best one you have, added only when the bar holds none of its kind. `slotOf` = the kind of a
 *  tool, null = not a tool. */
export function runSlots(
  own: readonly (string | null)[],
  need: { pickaxe?: string | undefined; weapon?: string | undefined; net?: string | undefined },
  place: RunPlace,
  slotOf: (id: string) => string | null,
  extras: readonly string[] = [],
): (string | null)[] {
  const out = [...own];
  const last = (gone: (id: string) => boolean): number => {
    for (let i = out.length - 1; i >= 0; i--) if (out[i] !== null && gone(out[i]!)) return i;
    return -1;
  };
  const isExtra = (id: string): boolean => id.startsWith('@');
  const useful = (id: string): boolean => isExtra(id) || usableRunTool(place, slotOf(id));
  /** A free slot, else a stack with no use down there: things first, tools as the last. */
  const room = (): number => {
    const free = out.indexOf(null);
    if (free >= 0) return free;
    const thing = last((id) => !useful(id) && slotOf(id) === null);
    return thing >= 0 ? thing : last((id) => !useful(id));
  };
  for (const kind of place === 'mine' ? (['pickaxe', 'net'] as const) : (['weapon'] as const)) {
    const id = need[kind];
    if (id === undefined || out.some((x) => x !== null && slotOf(x) === kind)) continue;
    let at = room();
    if (at < 0) at = out.length - 1; // a bar full of the other kind: without a pickaxe there is no mining
    out[at] = id;
  }
  for (const id of extras) {
    const at = out.includes(id) ? -1 : room();
    if (at >= 0) out[at] = id; // no room beside your weapons: it stays off the bar
  }
  return out;
}

/** Everything the bar draws of a run, as one word: drawn again only when it changes. */
export const runBarWord = (r: RunBarSource | null): string => (r ? [r.place, r.potions, r.food, r.healthy, r.bag, r.bagMax].join('|') : '');
