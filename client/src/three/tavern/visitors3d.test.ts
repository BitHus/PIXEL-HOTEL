import { describe, expect, it } from 'vitest';
import { notableRows } from '@pixel-hotel/shared';
import { visitorLeaveText, visitorsFoldLines } from './visitors3d.ts';

describe('C6 visitors 3D texts', () => {
  it('leave toasts: signed (with the first gift), a notebook page, a review; nothing for a plain visit', () => {
    const base = { t: 'visitor' as const, guestId: -1, id: 'tobias_quill', name: 'Tobias Quill', hint: null, review: null, gift: null, renown: 0, met: false };
    expect(visitorLeaveText({ ...base, kind: 'notable' })).toBeNull();
    expect(visitorLeaveText({ ...base, kind: 'notable', met: true, renown: 60, gift: 'visitors_book' })).toBe("Tobias Quill signed your Visitors' Book (+60 renown). A gift: the Visitors' Book");
    expect(visitorLeaveText({ ...base, kind: 'botanist', name: 'Fern', hint: { a: 'x', b: 'y', result: 'z', text: 'A page.' } })).toBe('Fern left a page: A page.');
    expect(visitorLeaveText({ ...base, kind: 'angler', name: 'Dabney', met: true, renown: 15, tip: { fish: 'copper_trout', region: 'pine', text: 'Copper trout bite best in the pine heights.' } })).toBe('Dabney (+15 renown) told you: Copper trout bite best in the pine heights.');
    expect(visitorLeaveText({ ...base, kind: 'angler', name: 'Dabney', met: false })).toBeNull();
    expect(visitorLeaveText({ ...base, kind: 'critic', name: 'Sable', review: { at: 0, menu: 3, comfort: 3, service: 3, stars: 3, quote: 'Fine.' } })).toBe('Sable wrote a review: *** "Fine."');
  });

  it('the fold: a title with the count, the chalk line, 12 rows', () => {
    const rows = notableRows({}, { notable: { id: 'marrow_finch', week: 0, met: false } });
    const lines = visitorsFoldLines({ chalk: "This week's visitor: Marrow Finch, wants any root pot", open: true, fromRank: 4, rows, critic: null, hints: 0, tips: 0, groups: [], song: null });
    expect(lines[0]).toBe("Visitors' Book (0/12)");
    expect(lines[1]).toMatch(/Marrow Finch/);
    expect(lines).toHaveLength(14);
  });
});
