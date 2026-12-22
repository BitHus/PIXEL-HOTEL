// ONE MOMENT AT A TIME (F2, 22 Dec): while a catch card is up, other toasts wait; they show one after the other when it closes. The queue
// is pure (tested); ui/toast.ts asks `toastsHeld()` and drains it. A newer copy of a waiting line replaces the older one.

/** Waiting lines at most: past this the oldest one without a button goes. */
export const HOLD_MAX = 4;

export interface HeldToast<T> {
  key: string;
  hasAction: boolean;
  item: T;
}

export function holdPush<T>(q: readonly HeldToast<T>[], t: HeldToast<T>): HeldToast<T>[] {
  const next = [...q.filter((x) => x.key !== t.key), t];
  if (next.length <= HOLD_MAX) return next;
  const drop = Math.max(0, next.findIndex((x) => !x.hasAction));
  return next.filter((_, i) => i !== drop);
}

const holders = new Set<object>();
const listeners = new Set<(held: boolean) => void>();

export const toastsHeld = (): boolean => holders.size > 0;

/** `who` holds the toasts back (true) or lets go (false); they show again when nobody holds them. */
export function holdToasts(who: object, on: boolean): void {
  const was = toastsHeld();
  if (on) holders.add(who);
  else holders.delete(who);
  if (was !== toastsHeld()) for (const l of listeners) l(toastsHeld());
}

export function onToastHold(l: (held: boolean) => void): void {
  listeners.add(l);
}
