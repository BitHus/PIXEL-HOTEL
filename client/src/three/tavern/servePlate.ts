import { platesInStash, type FoodId, type TavernView } from '@pixel-hotel/shared';
import type { ToastAction } from '../../ui/toast.ts';
import { wantedItem } from './guestPose.ts';

type Kitchen = Pick<TavernView, 'guests' | 'stash' | 'serveQueue' | 'tray' | 'toTap'>;

/** After loading one plate, offer the usual guest tap only for one identifiable order.
 * Never choose between two guests or retarget a stale offer to a later arrival. */
export function servePlate(
  dish: FoodId,
  current: () => Kitchen | null,
  serve: (id: number) => void,
): ToastAction | undefined {
  function waiting() {
    const view = current();
    if (!view || view.serveQueue.length || view.tray.length || view.toTap || !platesInStash(view.stash, dish)) return;
    const matches = view.guests.filter(g => wantedItem(g) === dish);
    return matches.length === 1 ? matches[0] : undefined;
  }
  const guest = waiting();
  if (!guest) return;
  const { id, again } = guest;
  let used = false;
  return {
    label: 'Serve plate',
    keepDuringDoubleTap: true,
    run() {
      if (used) return;
      used = true;
      const next = waiting();
      if (next?.id === id && next.again === again) serve(id);
    },
  };
}
