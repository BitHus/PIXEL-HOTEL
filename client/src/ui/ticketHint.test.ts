import { MIDWINTER_START_MS, midwinterTicketsOpen } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { TICKET_SPEND_LINE, ticketSpendLine } from './ticketHint.ts';

describe('18E-6 ticket spend line', () => {
  it('names the Midwinter stall only for the ticket and only while the stall is open', () => {
    const open = MIDWINTER_START_MS + 1000;
    const shut = Date.UTC(2026, 6, 1);
    expect(midwinterTicketsOpen(open)).toBe(true);
    expect(ticketSpendLine('midwinter_ticket', open)).toBe(TICKET_SPEND_LINE);
    expect(ticketSpendLine('midwinter_ticket', shut)).toBeNull();
    expect(ticketSpendLine('wood', open)).toBeNull();
  });
});
