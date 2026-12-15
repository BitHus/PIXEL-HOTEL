// D15. The map is a first-visit gesture, before either guest needs service.
import type { Guest } from '@pixel-hotel/shared';
import { hash01 } from './tableLife.ts';

function canReadMap(g: Guest): boolean {
  return g.seated && !!g.seat && g.kind2 !== 'bar' && g.phase === 'settle' && g.waitMs > 0 &&
    !g.warned && !g.order && !g.reaction && !g.again && !g.song && !g.regular && !g.visitor && !g.odd;
}

/** One in three parties of two. Placement must also verify a shared table, since pickSeats can split a party. */
export function mapPair(guests: readonly Guest[]): readonly [Guest, Guest] | null {
  for (const lead of guests) {
    if (lead.id !== lead.groupId || !canReadMap(lead) || hash01(lead.groupId, 15) >= 1 / 3) continue;
    const others = guests.filter((g) => g.groupId === lead.groupId && g.id !== lead.id);
    const mate = others[0];
    if (others.length === 1 && mate && canReadMap(mate)) return [lead, mate];
  }
  return null;
}
