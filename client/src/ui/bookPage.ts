// Which Book page and card holds this thing? (R21-PW-D 'See in Book' in a pack's closing row.) Pure. The 'Jewels' and 'Block works' pages
// have their own card keys (bookPanel.ts); clothes have no page (the wardrobe shows them) and the raw work blocks none either.
import { BOOK_TABS, bookEntries, isBugId, jewelBook, worksGrids, type BookTab } from '@pixel-hotel/shared';

export interface BookPage {
  tab: BookTab | 'jewels' | 'works' | 'insects';
  /** The card's key on that page. */
  key: string;
}

export function bookPageOf(id: string): BookPage | null {
  for (const tab of BOOK_TABS) {
    if (tab === 'splice' || tab === 'enemies') continue;
    const e = bookEntries(tab).find((x) => x.id === id);
    if (e) return { tab, key: e.key };
  }
  if (isBugId(id)) return { tab: 'insects', key: `bug:${id}` };
  if (jewelBook({}).some((e) => e.id === id)) return { tab: 'jewels', key: `jewel:${id}` };
  if (worksGrids({}).some((g) => g.rows.some((r) => r.cells.some((c) => c?.id === id)))) return { tab: 'works', key: `works:${id}` };
  return null;
}
