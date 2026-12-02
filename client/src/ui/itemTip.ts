// ITEM TIP (3.15b, PW14 + EUI5 + FA5): hold any item slot or row still for ITEM_TIP_MS and the item card opens (with its
// tradeable line). A tagged element carries data-tip-item="<item id>"; attachItemTip(root, host) listens once per root
// (delegated, so redrawn lists keep working). A short tap is untouched; the click that follows a hold is swallowed.
import { ITEM_TIP_MS, TAP_MAX_MOVE_PX } from '@pixel-hotel/shared';
import { openItemCard } from './itemCard.ts';

export const TIP_ATTR = 'tipItem';

/** Tags an element: a hold on it opens the card of this item. Returns the element. */
export function tipItem<T extends HTMLElement>(node: T, id: string): T {
  node.dataset[TIP_ATTR] = id;
  return node;
}

/** What a held press should do now (pure, tested): keep waiting, open the card, or give up (moved too far). */
export function tipHoldStep(heldMs: number, movedPx: number): 'wait' | 'fire' | 'cancel' {
  if (movedPx >= TAP_MAX_MOVE_PX) return 'cancel';
  return heldMs >= ITEM_TIP_MS ? 'fire' : 'wait';
}

const done = new WeakSet<HTMLElement>();

/** Listens on `root` for holds on tagged elements; the card opens inside `host` (the UI layer). Safe to call twice on a root. */
export function attachItemTip(root: HTMLElement, host: HTMLElement = document.body): void {
  if (done.has(root)) return;
  done.add(root);
  root.addEventListener('pointerdown', (down) => {
    if (down.button !== 0) return;
    const hit = (down.target as HTMLElement | null)?.closest<HTMLElement>('[data-tip-item]');
    const id = hit?.dataset[TIP_ATTR];
    if (!hit || !id) return;
    const sx = down.clientX;
    const sy = down.clientY;
    const t0 = performance.now();
    let moved = 0;
    const timer = window.setTimeout(() => {
      if (tipHoldStep(performance.now() - t0, moved) !== 'fire') return;
      stop();
      // The release after a hold must not also click the slot.
      const eat = (e: Event): void => {
        e.stopPropagation();
        e.preventDefault();
        root.removeEventListener('click', eat, true);
      };
      root.addEventListener('click', eat, true);
      window.setTimeout(() => root.removeEventListener('click', eat, true), 700);
      openItemCard(host, id);
    }, ITEM_TIP_MS);
    const move = (e: PointerEvent): void => {
      if (e.pointerId !== down.pointerId) return;
      moved = Math.hypot(e.clientX - sx, e.clientY - sy);
      if (tipHoldStep(0, moved) === 'cancel') stop();
    };
    const end = (e: PointerEvent): void => {
      if (e.pointerId === down.pointerId) stop();
    };
    function stop(): void {
      window.clearTimeout(timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
  // A touch long press must not open the browser menu on a tagged slot.
  root.addEventListener('contextmenu', (e) => {
    if ((e.target as HTMLElement | null)?.closest('[data-tip-item]')) e.preventDefault();
  });
}
