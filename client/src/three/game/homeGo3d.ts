// COMING HOME (game/welcomeBack3d.ts): what a tap on one of the frog's pictures does: travel to the place with its own doors and fades, then
// walk up to the thing. The barrel and the stove go through the tavern's own tap path, so arriving there is the same as tapping them.
import type { ReadyThing } from '@pixel-hotel/shared';
import { onlineLinks } from '../online/onlineLinks.ts';
import type { HomeWorld } from './welcomeBack3d.ts';

export interface HomeGoHooks {
  places: { goPlace(p: 'shop' | 'realm'): void; openKind(k: NonNullable<ReadyThing['room']>): Promise<void>; dataPlaceIn(): boolean; away(): boolean; readonly switching: boolean };
  /** The kind of the room the view shows. */
  roomKind(): string;
  tavern: { visit(uid: number): void; openCommissions(): void };
  realm: { readonly active: boolean; readonly world: number | null; walkToPlants(keys: readonly string[]): void };
  /** Something else has the player's attention (a run, a panel, a pour, a letter). */
  busy(): boolean;
  /** The square is still to come (the game opens there): not calm before it. */
  arriving(): boolean;
}

const LOOK_MS = 100;
const ARRIVE_MS = 12_000;

export function createHomeGo(h: HomeGoHooks): HomeWorld {
  const inTavern = (): boolean => h.roomKind() === 'shop' && !h.places.away() && !h.places.dataPlaceIn() && !h.places.switching;
  /** The newest trip: a second one ends the wait of the first. */
  let trip = 0;
  async function arrive(there: () => boolean, then: () => void): Promise<void> {
    const mine = ++trip;
    for (let ms = 0; ms < ARRIVE_MS; ms += LOOK_MS) {
      if (mine !== trip) return;
      if (there()) return then();
      await new Promise((r) => setTimeout(r, LOOK_MS));
    }
  }
  const toTavern = (then: () => void = () => {}): void => {
    if (!inTavern()) h.places.goPlace('shop');
    void arrive(inTavern, then);
  };
  return {
    calm: () => !h.arriving() && !h.places.switching && !h.busy(),
    inTavern,
    toTavern: () => toTavern(),
    go(t) {
      if (t.kind === 'gift') return onlineLinks()?.openGifts();
      if (t.kind === 'commissions') return h.tavern.openCommissions();
      if (t.kind === 'farm') return void h.places.openKind(t.room ?? 'farm');
      if (t.kind === 'land') {
        if (h.realm.world !== 0) h.places.goPlace('realm');
        return void arrive(() => h.realm.world === 0 && !h.places.switching, () => h.realm.walkToPlants(t.cells ?? []));
      }
      const uid = t.uid;
      toTavern(() => uid !== undefined && h.tavern.visit(uid));
    },
  };
}
