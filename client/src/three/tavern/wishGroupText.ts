// A GROUP WITH A WISH: the words on the card (pure; wishGroup3d.ts draws them).
import { getFurnitureType, getStall, goodsPrice, isDrinkId, stallOfItem, wishGroupOf, type WishGroupRefusal, type WishGroupView, type WishNeedView } from '@pixel-hotel/shared';

/** The line under a row: what is still to do (null = done). */
export function needHint(v: WishGroupView, n: WishNeedView): string | null {
  if (n.ok) return null;
  if (n.kind === 'wish') {
    const g = wishGroupOf(v.id);
    const drink = !!g && isDrinkId(g.wish.icon);
    if (!drink && (n.inBag ?? 0) > 0) return `${n.inBag} in your bag. Put them on the food counter.`;
    return `${(g?.wish.items.length ?? 1) > 1 ? 'Any kind will do. ' : ''}${drink ? 'Brew it and fill a tap.' : 'Cook it and put it on the food counter.'}`;
  }
  if (n.crowded && n.buy === 'chair') return 'Too close together. Spread the chairs around the table.';
  if (n.bag) return n.kind !== 'seats' && n.bag === n.buy ? 'In your bag.' : `${getFurnitureType(n.bag).name} is in your bag.`;
  const stall = n.buy ? stallOfItem('furniture', n.buy) : null;
  const where = n.buy && stall ? `${getFurnitureType(n.buy).name === n.label ? '' : `${getFurnitureType(n.buy).name}: `}${goodsPrice('furniture', n.buy)} gems at ${getStall(stall)!.sign}.` : '';
  return n.kind === 'seats' && n.buy === 'chair' ? `Put chairs around it. ${where}` : where;
}

/** The count at the right of a row. */
export const needCount = (n: WishNeedView): string => (n.crowded && n.buy === 'chair' ? 'Too close' : n.want === 1 ? (n.ok ? 'Ready' : 'Missing') : `${n.have} of ${n.want}`);

/** The quiet line above the buttons. */
export function groupLine(v: WishGroupView): string {
  if (v.here) return v.served === 0 ? 'Serve all three, there is no hurry.' : `${v.served} of ${v.size} served. There is no hurry.`;
  if (v.coming) return v.ready ? 'They are on their way. They come in as soon as a table is free.' : 'They are on their way, but something is missing now.';
  if (!v.ready) return 'Get this ready when it suits you. The note stays here.';
  return v.tableFree ? 'All set. They pay as usual.' : 'All set. They come in as soon as a table is free.';
}

export function groupRefusalText(r: WishGroupRefusal): string {
  switch (r) {
    case 'none':
      return 'The note is gone.';
    case 'here':
      return 'They are already here.';
    case 'needs':
      return 'Something is still missing.';
    case 'blocked':
      return 'They cannot reach three seats at one table. Clear the way first.';
    case 'away':
      return 'Go to your tavern first.';
  }
}
