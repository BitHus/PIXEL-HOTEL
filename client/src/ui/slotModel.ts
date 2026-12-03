// ST3-5 SLOT GRAMMAR (R17), the pure part: what a slot shows in each corner. Top-left = state mark (new, worn check, heart),
// top-right = flag (rank pip, only for ranked items), bottom-right = count (cap "99+"), border = rank. No DOM here.

import { RANKS, type Rank } from '@pixel-hotel/shared';

export const SLOT_COUNT_CAP = 99;
/** The smallest touch target of a slot, in px (CLAUDE.md UI LAYOUT). */
export const SLOT_MIN_PX = 44;

/** The count corner text: '' hides it. A stack of 1 shows no number unless `always` (materials, where 1 is still a count). */
export function slotCountText(count: number, always = false): string {
  const n = Math.floor(count);
  if (!Number.isFinite(n) || n < 1) return '';
  if (n === 1 && !always) return '';
  return n > SLOT_COUNT_CAP ? `${SLOT_COUNT_CAP}+` : String(n);
}

/** Only ranked items (not common) get a rank pip in the top-right flag corner. */
export function slotShowsPip(rank: Rank | null | undefined): boolean {
  return rank != null && rank !== 'common' && RANKS.includes(rank);
}

/** The accessible name of a slot: 'Iron ore (rare), 12'. */
export function slotLabel(name: string, count: number, rank: Rank | null | undefined): string {
  const r = slotShowsPip(rank) ? ` (${String(rank).replace('_', ' ')})` : '';
  const n = count > 1 ? `, ${count}` : '';
  return `${name}${r}${n}`;
}
