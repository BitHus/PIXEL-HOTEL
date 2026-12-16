import type { RealmDrop } from '@pixel-hotel/shared';

type Pickup = Pick<RealmDrop, 'from' | 'item' | 'qty'>;

/** Only physical pickups from the three starter block crosses, once per material each session.
 * A single bonus block from a non-block splice is not a building harvest. */
export function crossNext(picked: readonly Pickup[], shown: ReadonlySet<string>) {
  for (const { from, item, qty } of picked) {
    if (from !== 'splice' || qty < 2 || shown.has(item)) continue;
    if (item !== 'brick' && item !== 'mossy_stone' && item !== 'clay') continue;
    const total = picked.reduce((sum, d) => d.from === 'splice' && d.item === item ? sum + d.qty : sum, 0);
    const label = item === 'brick' ? 'bricks for posts' : item === 'clay' ? 'clay blocks' : 'mossy stones';
    return { item, text: `${total} ${label}` };
  }
  return null;
}
