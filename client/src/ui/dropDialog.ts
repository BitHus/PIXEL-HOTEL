// ROOM DROPS: the Drop dialog of the bag (owner 30 Nov; docs/RESEARCH-DROPS-RARITY.md idea 6). An amount stepper (minus, the number,
// plus, All) in the confirm panel; a ranked item (rare and up) or more than DROP_CONFIRM_OVER at once asks a second time. Resolves the
// amount to drop, or 0 = cancelled. No rules here: the GameAPI dropItem decides.
import { DROP_CONFIRM_OVER, RANK_NAMES, type Rank } from '@pixel-hotel/shared';
import { confirmBuy } from './confirmBuy.ts';
import { el, textButton } from './dom.ts';

/** True when dropping this asks a second time. */
export function dropNeedsConfirm(rank: Rank, qty: number): boolean {
  return rank !== 'common' || qty > DROP_CONFIRM_OVER;
}

export async function askDrop(parent: HTMLElement, q: { name: string; rank: Rank; have: number; image?: string }): Promise<number> {
  if (q.have < 1) return 0;
  let n = 1;
  const num = el('span', 'drop-count', '1');
  const set = (v: number): void => {
    n = Math.max(1, Math.min(q.have, v));
    num.textContent = String(n);
  };
  const row = el('div', 'drop-stepper');
  row.append(textButton('-', () => set(n - 1), 'small'), num, textButton('+', () => set(n + 1), 'small'), textButton('All', () => set(q.have), 'small'));
  const ok = await confirmBuy(parent, {
    name: q.name,
    detail: `Drops on the floor at your feet. You have ${q.have}. It comes back to your bag after 2 minutes if nobody takes it.`,
    price: null,
    noPrice: true,
    title: 'Drop how many?',
    yes: 'Drop',
    extra: row,
    ...(q.image ? { image: q.image } : {}),
  });
  if (ok !== true) return 0;
  if (!dropNeedsConfirm(q.rank, n)) return n;
  const sure = await confirmBuy(parent, {
    name: `${n} x ${q.name}`,
    detail: q.rank !== 'common' ? `This is ${RANK_NAMES[q.rank]}. Drop it on the floor?` : `That is a big stack. Drop all ${n}?`,
    price: null,
    noPrice: true,
    title: 'Are you sure?',
    yes: 'Drop',
  });
  return sure === true ? n : 0;
}
