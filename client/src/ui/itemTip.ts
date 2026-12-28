// ITEM TIP (3.15b, PW14 + EUI5 + FA5; BAG 10 DEC): INSPECT an item = the item card (with its tradeable line). A tagged element carries
// data-tip-item="<item id>"; attachItemTip(root, host) listens once per root (delegated, so redrawn lists keep working).
// - Finger (and pen): hold still for ITEM_TIP_MS; after ITEM_TIP_FILL_DELAY_MS a small fill rises in the slot so the hold is found;
//   moving past TAP_MAX_MOVE_PX (a scroll or drag) or lifting early cancels it. A short tap is untouched; the click after a hold is eaten.
// - Mouse: right-click opens the card at once. The bag also opts into holding the left button.
import { ITEM_TIP_FILL_DELAY_MS, ITEM_TIP_MS, TAP_MAX_MOVE_PX } from '@pixel-hotel/shared';
import { haptic } from '../three/core/haptics3d.ts';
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

/** A long hold can outlast the card animation. Start the click guard on release, never on a later press. */
function guardRelease(pointerId: number): void {
  const guard = new AbortController();
  const opts = { capture: true, signal: guard.signal };
  const clear = () => guard.abort();
  window.addEventListener('pointerdown', clear, opts);
  window.addEventListener('blur', clear, { signal: guard.signal });
  window.addEventListener('pointercancel', e => {
    if (e.pointerId === pointerId) clear();
  }, opts);
  window.addEventListener('pointerup', e => {
    if (e.pointerId !== pointerId) return;
    // The card can appear under the finger and receive the release click itself.
    window.addEventListener('click', click => {
      if (click.detail === 0) return;
      if ('pointerId' in click && click.pointerId !== pointerId) return;
      click.stopPropagation();
      click.preventDefault();
      clear();
    }, opts);
    window.setTimeout(clear, 700);
  }, opts);
}

/**
 * Listens on `root` for holds and right-clicks on tagged elements; the card opens inside `host` (the UI layer). `opened` runs after
 * each one. Safe to call twice on a root (the first call wins).
 */
export function attachItemTip(root: HTMLElement, host: HTMLElement = document.body, opened?: TipOpened,
  options?: { mouseHold?: boolean; showCard?: (id: string) => void }): void {
  if (done.has(root)) return;
  done.add(root);
  const tagged = (t: EventTarget | null): HTMLElement | null => (t as HTMLElement | null)?.closest<HTMLElement>('[data-tip-item]') ?? null;
  const open = (id: string): void => {
    if (options?.showCard) options.showCard(id);
    else openItemCard(host, id);
    opened?.(id);
  };
  root.addEventListener('pointerdown', (down) => {
    if (down.button !== 0 || (down.pointerType === 'mouse' && !options?.mouseHold)) return;
    const hit = tagged(down.target);
    const id = hit?.dataset[TIP_ATTR];
    if (!hit || !id) return;
    const current = () => hit.isConnected && root.contains(hit) && hit.dataset[TIP_ATTR] === id
      && getComputedStyle(hit).visibility !== 'hidden' && hit.getClientRects().length > 0;
    const sx = down.clientX;
    const sy = down.clientY;
    const t0 = performance.now();
    let moved = 0;
    // The hold fill: a span that rises over the rest of the hold (itemTip.css), only once a tap is ruled out.
    let fill: HTMLElement | null = null;
    const fillTimer = window.setTimeout(() => {
      if (!current()) return stop();
      fill = document.createElement('span');
      fill.className = 'tip-fill';
      fill.setAttribute('aria-hidden', 'true');
      fill.style.setProperty('--tip-fill-ms', `${ITEM_TIP_MS - ITEM_TIP_FILL_DELAY_MS}ms`);
      if (getComputedStyle(hit).position === 'static') hit.classList.add('tip-anchor');
      hit.append(fill);
    }, ITEM_TIP_FILL_DELAY_MS);
    let timer = window.setTimeout(check, ITEM_TIP_MS);
    function check(): void {
      const elapsed = performance.now() - t0;
      const step = tipHoldStep(elapsed, moved);
      if (!current() || step === 'cancel') return stop();
      if (step === 'wait') {
        timer = window.setTimeout(check, Math.ceil(ITEM_TIP_MS - elapsed));
        return;
      }
      stop();
      guardRelease(down.pointerId);
      if (down.pointerType !== 'mouse') haptic('serve');
      open(id!);
    }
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
      hold.abort();
    }
    const hold = new AbortController();
    const opts = { capture: true, signal: hold.signal };
    window.addEventListener('pointermove', move, opts);
    window.addEventListener('pointerup', end, opts);
    window.addEventListener('pointercancel', end, opts);
    window.addEventListener('pointerdown', stop, opts);
    window.addEventListener('blur', stop, { signal: hold.signal });
    root.addEventListener('dragstart', stop, opts);
    root.addEventListener('scroll', stop, opts);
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
