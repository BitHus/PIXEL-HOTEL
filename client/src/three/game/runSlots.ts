// THE BAR IN A RUN (owner 26 Dec, scheme B): the mine and the crypt keep the same bar under your thumb, so you choose there what you hold.
// Your own slots stay where they are; what a run needs (pickaxe, weapon, potion, food) fills the free slots first, then takes the place of
// a stack that has no use down there. Only a picture: the saved bar never changes. Potion and food are the run's own counters. Pure.

export const RUN_POTION = '@potion';
export const RUN_FOOD = '@food';

export type RunPlace = 'mine' | 'crypt';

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

/** The ids per slot. `pickaxe` / `weapon` = the best one you have, `isTool` = a slot that stays when there is no room left. */
export function runSlots(
  own: readonly (string | null)[],
  need: { pickaxe?: string | undefined; weapon?: string | undefined },
  place: RunPlace,
  isTool: (id: string) => boolean,
): (string | null)[] {
  const out = [...own];
  const last = (gone: (id: string) => boolean): number => {
    for (let i = out.length - 1; i >= 0; i--) if (out[i] !== null && gone(out[i]!)) return i;
    return -1;
  };
  const want = [need.pickaxe, need.weapon, RUN_POTION, place === 'crypt' ? RUN_FOOD : undefined].filter((x): x is string => x !== undefined);
  for (const id of want) {
    if (out.includes(id)) continue;
    let at = out.indexOf(null);
    if (at < 0) at = last((x) => !want.includes(x) && !isTool(x));
    if (at < 0) at = last((x) => !want.includes(x));
    if (at >= 0) out[at] = id;
  }
  return out;
}

/** Everything the bar draws of a run, as one word: drawn again only when it changes. */
export const runBarWord = (r: RunBarSource | null): string => (r ? [r.place, r.potions, r.food, r.healthy, r.bag, r.bagMax].join('|') : '');
