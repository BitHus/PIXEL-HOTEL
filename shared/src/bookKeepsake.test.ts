// EF16 KEEPSAKES OUTSIDE THE BOOK REWARD: limited / event-only pieces are shown in the Book but never count for a tab's 25-100% rewards,
// so a player who joins after Midwinter Lights can still finish every tab.
import { describe, expect, it } from 'vitest';
import { BOOK_KEEPSAKE_IDS, BOOK_TABS, bookEntries, bookProgress, bookRewards, bookTotal, isBookKeepsake } from './book.ts';
import { MIDWINTER_ITEM_IDS } from './events/midwinter.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { MATERIAL_TYPES } from './materials.ts';
import type { SeenMap } from './types.ts';

const seenAll = (keys: readonly string[]): SeenMap => Object.fromEntries(keys.map((k) => [k, { count: 1, firstSeenAt: 1 }]));
const countedTabs = BOOK_TABS.filter((t) => t !== 'splice' && t !== 'enemies');

describe('EF16 Book keepsakes', () => {
  it('every Midwinter piece (rewards, stamp, bough, recipe, ticket, stall decor) is a keepsake, and so are its ripened drink tiers', () => {
    for (const id of MIDWINTER_ITEM_IDS) expect(isBookKeepsake(id), id).toBe(true);
    for (const id of BOOK_KEEPSAKE_IDS) expect(isBookKeepsake(id), id).toBe(true);
    for (const tier of ['aged', 'vintage', 'reserve']) {
      const id = `pinewarm_cider_${tier}`;
      if (MATERIAL_TYPES.some((m) => m.id === id)) expect(isBookKeepsake(id), id).toBe(true);
    }
  });

  it('plain year-round things are never keepsakes', () => {
    for (const id of ['wood', 'turnip', 'root_ale', 'root_ale_aged', 'bar', 'stool', 'copper_ore']) expect(isBookKeepsake(id), id).toBe(false);
  });

  it('keepsakes are still SHOWN in their tab (the Book keeps the memory)', () => {
    const shown = new Set(countedTabs.flatMap((t) => bookEntries(t).map((e) => e.id)));
    for (const id of ['midwinter_lantern_string', 'midwinter_stamp_2026', 'pinewarm_cider', 'midwinter_banner']) expect(shown.has(id), id).toBe(true);
  });

  it('a late joiner who has every non-keepsake entry finishes every tab: 100% and every reward ready', () => {
    for (const tab of countedTabs) {
      const keys = bookEntries(tab).filter((e) => !isBookKeepsake(e.id)).map((e) => e.key);
      const p = bookProgress(seenAll(keys), tab);
      expect(p.found, tab).toBe(p.total);
      const rewards = bookRewards({ seen: seenAll(keys), bookRewards: [] }, tab);
      for (const r of rewards) expect(r.state, `${tab} ${r.percent}`).toBe('ready');
    }
  });

  it('having keepsakes changes neither found nor total of any tab', () => {
    const keepsakeKeys = countedTabs.flatMap((t) => bookEntries(t).filter((e) => isBookKeepsake(e.id)).map((e) => e.key));
    expect(keepsakeKeys.length).toBeGreaterThan(0);
    for (const tab of countedTabs) expect(bookProgress(seenAll(keepsakeKeys), tab).found, tab).toBe(0);
    expect(bookTotal(seenAll(keepsakeKeys)).found).toBe(0);
  });

  it('no keepsake furniture is sold in the catalog (limited = earned in play only)', () => {
    for (const f of FURNITURE_TYPES) if (isBookKeepsake(f.id)) expect(f.inCatalog, f.id).toBe(false);
  });
});
