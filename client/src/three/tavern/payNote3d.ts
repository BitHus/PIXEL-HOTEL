// K1 slices 1 + 2 look: the pay popup shows WHY a guest paid more ("+9 coins (+2 menu, +1 seat)"). The 'collected' event does not carry the
// split, but the guest's order does (GuestOrder.extra, shared guests.ts makeOrder) and it is read while the guest still sits. This memo keeps the
// split per seat from every guest list the client sees, so the later payment (the mess left at that seat) can be explained. No rule is repeated.
import type { Guest, Point } from '@pixel-hotel/shared';

export interface PayExtra {
  menu: number;
  seat: number;
}

/** A guest's table spot is at most this far (px) from where they sit. */
const SPOT_REACH_PX = 56;

/** The popup text for a split, or '' when there is none. */
export function payNoteText(x: PayExtra | undefined): string {
  if (!x) return '';
  const parts = [x.menu > 0 ? `+${x.menu} menu` : '', x.seat > 0 ? `+${x.seat} seat` : ''].filter(Boolean);
  return parts.length > 0 ? `(${parts.join(', ')})` : '';
}

export class PayNoteMemo {
  private readonly bySeat = new Map<string, PayExtra & { x: number; y: number }>();

  /** Every guest list the client gets: remember (or forget) the split of each seated guest's open order. */
  observe(guests: readonly Guest[]): void {
    for (const g of guests) {
      if (!g.seat || !g.order) continue;
      const k = `${g.seat.uid}:${g.seat.index}`;
      const e = g.order.extra;
      if (e && (e.menu > 0 || e.seat > 0)) this.bySeat.set(k, { ...e, x: g.x, y: g.y });
      else this.bySeat.delete(k);
    }
  }

  /** The note for the payment left at this table spot (the nearest remembered seat within reach; taken once). */
  take(spot: Point): string {
    let best: string | null = null;
    let bestD = SPOT_REACH_PX;
    for (const [k, v] of this.bySeat) {
      const d = Math.hypot(v.x - spot.x, v.y - spot.y);
      if (d <= bestD) {
        bestD = d;
        best = k;
      }
    }
    if (best === null) return '';
    const x = this.bySeat.get(best);
    this.bySeat.delete(best);
    return payNoteText(x);
  }
}
