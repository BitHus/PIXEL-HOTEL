// 2.27 ON THE HOUSE (3D): tap a seated guest who has no open order while a mug is on the tray = give it free. The rule is
// shared/src/onTheHouse.ts (canTreat / giveOnTheHouse); this file only asks it, calls the GameAPI and plays a short cheer
// (the guest's own 'cheer' gesture + a warm foam burst over their head + one toast line). No money fx: nothing is paid.
import { canTreat, getMaterialType, type GameAPI, type TavernClientEvent } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';
import type { Particles3d } from '../core/particles3d.ts';
import type { GuestViews3d } from './guests3d.ts';
import type { TavernStore } from './tavernStore.ts';

export interface OnTheHouse3dHooks {
  api: GameAPI;
  store: TavernStore;
  toast: Toast;
  guests: GuestViews3d;
  particles?: Particles3d;
  clock?: () => number;
}

/** A second tap this soon after a guest got their order belongs to the serving, it is no treat. */
export const JUST_SERVED_MS = 1000;

/** The toast for one treat (pure, tested). */
export function treatLine(item: string, renown: number): string {
  const name = getMaterialType(item as never).name;
  return renown > 0 ? `On the house: ${name}. The guests will talk (+${renown} renown).` : `On the house: ${name}. A happy guest.`;
}

export function setupOnTheHouse3d(h: OnTheHouse3dHooks) {
  const clock = h.clock ?? (() => performance.now());
  const servedAt = new Map<number, number>();
  return {
    /** True when this tap was a treat (the caller then does nothing else). A guest with an open order is not a treat: serveTap handles it. */
    async tap(guestId: number): Promise<boolean> {
      if (!canTreat(h.store.view, guestId)) return false;
      if (clock() - (servedAt.get(guestId) ?? -Infinity) < JUST_SERVED_MS) return false;
      if (!(await h.api.giveOnTheHouse(guestId))) return false;
      await h.store.refresh();
      return true;
    },
    /** The 'treat' event: the cheer. */
    onEvent(e: TavernClientEvent): void {
      if (e.t === 'served') servedAt.set(e.guestId, clock());
      if (e.t !== 'treat') return;
      const g = h.store.view.guests.find((x) => x.id === e.guestId);
      if (g) h.guests.react({ x: g.x, y: g.y }, 1, 'cheer', 8);
      const head = h.guests.headOf(e.guestId);
      if (head) h.particles?.burst('foam', head.x, head.y + 0.3, head.z, 10, [1, 0.8, 0.35]);
      h.toast(treatLine(e.item, e.renown));
    },
  };
}

