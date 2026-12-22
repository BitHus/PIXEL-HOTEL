// TESTER 22 DEC #2: a toast button that appears where a finger is busy (the reel's hold pad) must not take that finger's release or its next
// quick press. A guarded button stays dead until no pointer is down and ACTION_GUARD_MS passed since it showed and since the last release;
// after that only a press that STARTS on it counts. Pure rule plus the one page-wide list of pointers that are down.

/** Quiet time before a guarded button works: longer than the gap between two reel presses. */
export const ACTION_GUARD_MS = 700;

export interface Held {
  down: ReadonlySet<number>;
  lastUpAt: number;
}

export const NO_HELD: Held = { down: new Set(), lastUpAt: -Infinity };

/** The list after one pointer event ('clear' = the page lost the pointers: blur). */
export function heldStep(h: Held, kind: 'down' | 'up' | 'clear', id: number, now: number): Held {
  if (kind === 'clear') return h.down.size === 0 ? h : { down: new Set(), lastUpAt: now };
  if (kind === 'up' && !h.down.has(id)) return h;
  const down = new Set(h.down);
  if (kind === 'down') down.add(id);
  else down.delete(id);
  return { down, lastUpAt: kind === 'up' ? now : h.lastUpAt };
}

/** May a guarded button that shows since `shownAt` wake up now? */
export function guardOver(h: Held, shownAt: number, now: number, quietMs = ACTION_GUARD_MS): boolean {
  return h.down.size === 0 && now - Math.max(shownAt, h.lastUpAt) >= quietMs;
}

let held: Held = NO_HELD;
let watching = false;

/** Starts following the page's pointers (once); capture, so a handler that stops the event does not hide it. */
export function watchHeld(): void {
  if (watching || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  watching = true;
  const on = (type: string, kind: 'down' | 'up'): void =>
    window.addEventListener(type, (e) => (held = heldStep(held, kind, (e as PointerEvent).pointerId, performance.now())), { capture: true, passive: true });
  on('pointerdown', 'down');
  on('pointerup', 'up');
  on('pointercancel', 'up');
  window.addEventListener('blur', () => (held = heldStep(held, 'clear', 0, performance.now())));
}

export const heldNow = (): Held => held;
