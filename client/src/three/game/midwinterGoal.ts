import type { MidwinterStallView } from '@pixel-hotel/shared';

/** A shortcut to the cheapest available tavern decoration. Keep the player's savings goal. */
export function firstWinterDecor(stall: Pick<MidwinterStallView, 'open' | 'rows' | 'tickets'>) {
  if (!stall.open) return;
  return stall.rows.filter(r => r.kind === 'furniture' && r.canBuy && r.left > 0 && r.price <= stall.tickets)
    .sort((a, b) => a.price - b.price)[0];
}

/** A target for one trade, independent of how many copies remain in stock. */
export function midwinterGoal(stall: Pick<MidwinterStallView, 'open' | 'rows' | 'tickets'> & { earning?: boolean }, preferred?: string) {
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
      ? stall.earning === false ? `${-balance} ${tickets} short. The festival is over: no new tickets.` : `${-balance} more ${tickets}. Serve warm orders for extra tickets.`
      : `Ready to trade. You'd have ${balance} ${tickets} left.`,
  };
}
