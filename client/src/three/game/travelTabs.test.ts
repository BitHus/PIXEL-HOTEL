// P4 ONE TRAVEL SHEET: the same tab names everywhere; Town only on the square.
import { describe, expect, it } from 'vitest';
import { TRAVEL_SHEET_TITLE, TRAVEL_TAB_NAMES, travelTabsShown } from './travelTabs.ts';

describe('one travel sheet (P4)', () => {
  it('Town / Places / Rooms on the square, Places / Rooms elsewhere', () => {
    expect(travelTabsShown(true).map((t) => TRAVEL_TAB_NAMES[t])).toEqual(['Town', 'Places', 'Rooms']);
    expect(travelTabsShown(false).map((t) => TRAVEL_TAB_NAMES[t])).toEqual(['Places', 'Rooms']);
    expect(TRAVEL_SHEET_TITLE).toBe('Travel');
  });
});
