import type { MidwinterStallView } from '@pixel-hotel/shared';

/** A target for one trade, independent of how many copies remain in stock. */
export function midwinterGoal(stall: Pick<MidwinterStallView, 'open' | 'rows' | 'tickets'>, preferred?: string) {
  if (!stall.open) return null;
  const stock = stall.rows.filter(row => row.left > 0);
  const target = stock.find(row => row.id === preferred) ?? stock.sort((a, b) => a.price - b.price)[0];
  if (!target) return null;

  const balance = stall.tickets - target.price;
  const tickets = Math.abs(balance) === 1 ? 'ticket' : 'tickets';
  return {
    id: target.id,
    progress: Math.min(1, stall.tickets / target.price),
    text: balance < 0
      ? `${-balance} more ${tickets}. Serve warm orders for extra tickets.`
      : `Ready to trade. You'd have ${balance} ${tickets} left.`,
  };
}
