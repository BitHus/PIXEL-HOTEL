// ITEM TIP (3.15b, PW14 + EUI5 + FA5; BAG 10 DEC): INSPECT an item = the item card (with its tradeable line). A tagged element carries
// data-tip-item="<item id>"; attachItemTip(root, host) listens once per root (delegated, so redrawn lists keep working).
// - Finger (and pen): hold still for ITEM_TIP_MS; after ITEM_TIP_FILL_DELAY_MS a small fill rises in the slot so the hold is found;
//   moving past TAP_MAX_MOVE_PX (a scroll or drag) or lifting early cancels it. A short tap is untouched; the click after a hold is eaten.
// - Mouse: RIGHT-CLICK opens the card at once (no browser menu); a left press keeps its click / drag.
import { ITEM_TIP_FILL_DELAY_MS, ITEM_TIP_MS, TAP_MAX_MOVE_PX } from '@pixel-hotel/shared';
import { openItemCard } from './itemCard.ts';
import './itemTip.css';

export const TIP_ATTR = 'tipItem';

/** Tags an element: a hold or right-click on it opens the card of this item. Returns the element. */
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

/** Called after a card opened by a hold or right-click (the bag's one-time hint listens). */
export type TipOpened = (id: string) => void;

/**
 * Listens on `root` for holds and right-clicks on tagged elements; the card opens inside `host` (the UI layer). `opened` runs after
 * each one. Safe to call twice on a root (the first call wins).
 */
export function attachItemTip(root: HTMLElement, host: HTMLElement = document.body, opened?: TipOpened): void {
  if (done.has(root)) return;
  done.add(root);
  const tagged = (t: EventTarget | null): HTMLElement | null => (t as HTMLElement | null)?.closest<HTMLElement>('[data-tip-item]') ?? null;
  const open = (id: string): void => {
    openItemCard(host, id);
    opened?.(id);
  };
  root.addEventListener('pointerdown', (down) => {
    if (down.button !== 0 || down.pointerType === 'mouse') return; // a mouse inspects by right-click
    const hit = tagged(down.target);
    const id = hit?.dataset[TIP_ATTR];
    if (!hit || !id) return;
    const sx = down.clientX;
    const sy = down.clientY;
    const t0 = performance.now();
    let moved = 0;
    // The hold fill: a span that rises over the rest of the hold (itemTip.css), only once a tap is ruled out.
    let fill: HTMLElement | null = null;
    const fillTimer = window.setTimeout(() => {
      fill = document.createElement('span');
      fill.className = 'tip-fill';
      fill.setAttribute('aria-hidden', 'true');
      fill.style.setProperty('--tip-fill-ms', `${ITEM_TIP_MS - ITEM_TIP_FILL_DELAY_MS}ms`);
      if (getComputedStyle(hit).position === 'static') hit.classList.add('tip-anchor');
      hit.append(fill);
    }, ITEM_TIP_FILL_DELAY_MS);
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
      navigator.vibrate?.(12);
      open(id);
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
      window.clearTimeout(fillTimer);
      fill?.remove();
      hit?.classList.remove('tip-anchor');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      root.removeEventListener('scroll', onScroll, true);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    // A scrolling list (the bag grid) cancels the hold even when the browser keeps the pointer.
    const onScroll = (): void => stop();
    root.addEventListener('scroll', onScroll, true);
  });
  // No browser menu on a tagged slot: a right-click (mouse) inspects; a finger's long press already did (or was cancelled).
  root.addEventListener('contextmenu', (e) => {
    const hit = tagged(e.target);
    const id = hit?.dataset[TIP_ATTR];
    if (!hit || !id) return;
    e.preventDefault();
    if ((e as PointerEvent).pointerType === 'touch' || (e as PointerEvent).pointerType === 'pen') return;
    if (lastPointer === 'touch' || lastPointer === 'pen') return;
    open(id);
  });
}

/** The last pointer type pressed anywhere (a touch long press also fires contextmenu, which must not open the card twice). */
let lastPointer = 'mouse';
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (e) => (lastPointer = e.pointerType), true);
