// BIG-ALL-8 THE MAPS: one Map screen, two clear tabs (World / Town) everywhere the town exists.
import { describe, expect, it } from 'vitest';
import { TRAVEL_SHEET_TITLE, TRAVEL_TAB_NAMES, travelTabsShown } from './travelTabs.ts';

describe('one Map screen (BIG-ALL-8)', () => {
  it('World / Town while the town exists, World alone without it; titled Map', () => {
    expect(travelTabsShown(true).map((t) => TRAVEL_TAB_NAMES[t])).toEqual(['World', 'Town']);
    expect(travelTabsShown(false).map((t) => TRAVEL_TAB_NAMES[t])).toEqual(['World']);
    expect(TRAVEL_SHEET_TITLE).toBe('Map');
  });
});
