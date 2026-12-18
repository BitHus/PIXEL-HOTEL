// 18E-6 (tester 18 Dec E): the Midwinter ticket's item card said 'Not used in anything yet' while the Midwinter stall spends it. While the
// stall is open (shared midwinterTicketsOpen: the event runs and the ticket switch is on) the card says where to spend it; otherwise nothing.
import { midwinterTicketsOpen } from '@pixel-hotel/shared';

export const TICKET_SPEND_LINE = 'Spend them at the Midwinter stall: Menu, then Midwinter.';

/** The card's 'Used in' line for an event ticket, or null (another item, or the stall is shut). */
export function ticketSpendLine(id: string, at: number): string | null {
  return id === 'midwinter_ticket' && midwinterTicketsOpen(at) ? TICKET_SPEND_LINE : null;
}
