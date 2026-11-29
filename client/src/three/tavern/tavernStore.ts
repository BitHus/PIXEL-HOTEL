// 3D tavern: what the client last read from the GameAPI (tavern view, bag, player). Refreshed after every action and event;
// listeners redraw. The client keeps no rule state of its own.
import { bonusesOf, type Bonuses, type GameAPI, type Inventory, type Player, type TavernView } from '@pixel-hotel/shared';

export interface TavernStore {
  view: TavernView;
  inv: Inventory;
  player: Player;
  skills: Bonuses;
  /** Reads everything again, then tells the listeners. */
  refresh(): Promise<void>;
  onChange(f: () => void): void;
}

export async function createTavernStore(api: GameAPI): Promise<TavernStore> {
  const listeners: (() => void)[] = [];
  const read = async (): Promise<Pick<TavernStore, 'view' | 'inv' | 'player' | 'skills'>> => {
    const [view, inv, player] = await Promise.all([api.getTavern(), api.getInventory(), api.getPlayer()]);
    return { view, inv, player, skills: bonusesOf(player) };
  };
  let busy: Promise<void> | null = null;
  let again = false;
  const store: TavernStore = {
    ...(await read()),
    async refresh() {
      // Many events come in one tick: one read at a time, one more after it when asked meanwhile.
      if (busy) {
        again = true;
        return busy;
      }
      busy = (async () => {
        do {
          again = false;
          Object.assign(store, await read());
          for (const f of listeners) f();
        } while (again);
        busy = null;
      })();
      return busy;
    },
    onChange(f) {
      listeners.push(f);
    },
  };
  return store;
}
