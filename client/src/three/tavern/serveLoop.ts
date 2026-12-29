// SERVING LOOP 4 DEC, owner YES (docs/PLAN-SERVING-LOOP-4DEC.md section 5): the pure helpers of the client-side serving extras.
// ONE-TAP CARRY (trial, ?autocarry=1 or Settings, default off): the mug just poured for the guest you tapped is carried at once by the
// EXISTING carry action (GameAPI.carryHeld); no shared rule changes. The carry ARC (the mug flies from the orders chip to the guest),
// the PERFECT STREAK (a look-only counter by the gauge: the tip does not change). No DOM, no time, no randomness here.
import { getMaterialType, guestsTrayCanServe, riddleOpen, type Guest, type MaterialId, type TavernState } from '@pixel-hotel/shared';
import type { TableStop } from '../../api/apiShared.ts';

/** Use the departing guest's last visible order and the tray still in hand. */
export function spareTrayItem(guestId: number, view: Pick<TavernState, 'guests' | 'tray'>): MaterialId | null {
  const order = view.guests.find(g => g.id === guestId && g.phase === 'order')?.order;
  if (!order || riddleOpen(order) || !view.tray.some(m => m.item === order.item)) return null;
  return order.item;
}

/** SAVE THE ORDER (28 Dec, plan 625 point 8): who else waits for this thing on your tray, the least patient first. An unguessed riddle never tells. */
export function rescueGuest(item: MaterialId, view: Pick<TavernState, 'guests' | 'tray'>, gone?: number): number | null {
  const can = new Set(guestsTrayCanServe(view));
  const waiting = view.guests.filter((g) => g.id !== gone && can.has(g.id) && g.order?.item === item);
  return waiting.sort((a, b) => a.patienceMs - b.patienceMs || a.id - b.id)[0]?.id ?? null;
}

/** Suggest the least patient guest among the remaining eligible tables. */
export function secondStopHint(stops: readonly TableStop[], guests: readonly Guest[]): string | null {
  let best: TableStop | undefined;
  let remaining = Infinity;
  for (const stop of stops) {
    const guest = guests.find(g => g.id === stop.guestId);
    if (guest && guest.patienceMs < remaining) {
      best = stop;
      remaining = guest.patienceMs;
    }
  }
  return best ? `While walking, tap ${getMaterialType(best.item).name} at another table.` : null;
}

/** One-tap carry is on: the URL flag ?autocarry=1 (also 'true' / 'on') or the device pref. */
export function autoCarryOn(search: string, pref: boolean): boolean {
  const v = new URLSearchParams(search).get('autocarry');
  if (v === '0' || v === 'off' || v === 'false') return false;
  if (v === '1' || v === 'on' || v === 'true') return true;
  return pref;
}

/**
 * Who the just-poured mug is carried to at once, or null (the player taps as before). Only the guest the pour was FOR, only while
 * the tray can serve them (their order is still open and a matching mug is on the tray), and only when no further pour is queued
 * (a Grab all round keeps pouring back to back; Serve all carries those).
 */
export function autoCarryTarget(pouredFor: number | null, view: Pick<TavernState, 'guests' | 'tray' | 'serveQueue'>): number | null {
  if (pouredFor === null) return null;
  const open = new Set(view.guests.filter((g: Guest) => g.phase === 'order' && g.order !== null).map((g) => g.id));
  if (view.serveQueue.some((id) => id !== pouredFor && open.has(id))) return null;
  return guestsTrayCanServe(view).includes(pouredFor) ? pouredFor : null;
}

/** How long the carry arc flies (ms). */
export const CARRY_ARC_MS = 420;
/** How high the arc lifts over the straight line (CSS px, at least; a long flight lifts a quarter of its length). */
export const CARRY_ARC_LIFT = 48;

/** `n` + 1 points (n >= 1) of a quadratic arc from `a` to `b` (screen px), its top `lift` px above the midpoint (y down). */
export function arcPoints(a: { x: number; y: number }, b: { x: number; y: number }, n = 8, lift = CARRY_ARC_LIFT): { x: number; y: number }[] {
  const steps = Math.max(1, Math.floor(n));
  const h = Math.max(lift, Math.hypot(b.x - a.x, b.y - a.y) / 4);
  // Control point over the midpoint at 2h: the curve at t = 0.5 passes h above the midpoint (a quadratic reaches half the offset).
  const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 2 * h };
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push({ x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y });
  }
  return out;
}

/** PERFECT STREAK (look only): perfect pours in a row; any other grade resets it. */
export function nextStreak(streak: number, grade: 'under' | 'perfect' | 'over'): number {
  return grade === 'perfect' ? streak + 1 : 0;
}

/** The small counter by the gauge: shown from 2 perfect pours in a row ('x2'), capped in the text at 'x99'. Empty = hidden. */
export function streakLabel(streak: number): string {
  return streak >= 2 ? `x${Math.min(99, Math.floor(streak))}` : '';
}
