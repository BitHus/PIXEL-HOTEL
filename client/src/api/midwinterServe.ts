import { midwinterServeLine, ticketsForServe, type MaterialId, type MidwinterServeNote } from '@pixel-hotel/shared';

// Local handoffs carry the actual count from earnMidwinterTickets. No extra save or server field.
export type LocalServeNote = MidwinterServeNote & { streakCount?: number };

export function ticketLine(n: LocalServeNote, item: MaterialId): string {
  if (!n.streakCount || n.tickets !== ticketsForServe(item, n.streakCount)) return midwinterServeLine(n);
  const bonus = n.tickets - ticketsForServe(item, 0);
  if (bonus <= 0) return midwinterServeLine(n);
  const warm = n.warm === null ? '' : ` Warm orders served: ${n.warm} of ${n.need}${n.warm >= n.need ? ', done!' : '.'}`;
  return `+${n.tickets} Midwinter tickets: ${bonus} extra for ${n.streakCount} quick serves in a row.${warm}`;
}
