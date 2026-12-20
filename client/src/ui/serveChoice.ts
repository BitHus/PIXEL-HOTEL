import { regularOf, riddleOpen, type Guest, type OrderChip } from '@pixel-hotel/shared';

/** Separate identical open tickets without exposing the answer to another guest's riddle. */
export function serveChoice(g: Guest, orders: readonly Guest[], chips: readonly OrderChip[], queued: readonly number[]) {
  if (g.phase !== 'order' || !g.order || riddleOpen(g.order)) return null;
  const { item, request } = g.order;
  const others = orders.filter(o => o.id !== g.id && o.phase === 'order' && o.order?.item === item && !riddleOpen(o.order));
  if (!others.length) return null;
  const chip = chips.find(c => c.guestId === g.id && c.item === item);
  const name = regularOf(g.regular)?.name.split(' ')[0];
  const bar = g.kind2 === 'bar';
  const place = bar ? 'Bar' : 'Table';
  let who = name ? name + ' · ' + place : place;
  if (!name) {
    // Only compare anonymous orders at the same place. A tie stays a tie.
    const peers = others.filter(o => (o.kind2 === 'bar') === bar && !regularOf(o.regular));
    if (peers.length && peers.every(o => o.patienceMs > g.patienceMs)) who += ' · Less time';
    if (peers.length && peers.every(o => o.patienceMs < g.patienceMs)) who += ' · More time';
  }
  const ready = chip?.state === 'ready';
  const taken = !ready && queued.includes(g.id);
  // The ready chip points to one guest. The actual held item can go to any matching
  // guest, including one already queued. Never queue that guest a second time.
  const canRedirect = taken && chips.some(c => c.item === item && !c.riddle && c.state === 'ready');
  const state = ready ? 'Ready' : taken ? 'Queued' : g.warned ? 'Urgent' : 'Waiting';
  const status = [request && 'Request', state, (ready || taken) && g.warned && 'Urgent'].filter(Boolean).join(' · ');
  return { who, status, canRedirect };
}
