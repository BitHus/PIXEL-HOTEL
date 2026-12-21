import { describe, expect, it } from 'vitest';
import type { EveningGuestView } from '@pixel-hotel/shared';
import { eveningButton, eveningDoneLine, eveningGiftLines, eveningNeedLine, eveningPlaceLines, eveningRefusalText, eveningWant } from './eveningGuestText.ts';

const view = (over: Partial<EveningGuestView> = {}): EveningGuestView => ({
  regularId: 'nell_brackwater', name: 'Nell Brackwater', kind: 'mine', item: 'copper_ore' as EveningGuestView['item'], qty: 2, have: 1,
  text: 'wish', where: 'From the mine', done: false, missed: null, ...over,
});

describe('guest of the evening: card words', () => {
  it('names the thing, the place and the bag', () => {
    expect(eveningWant(view())).toBe('2 Copper ore');
    expect(eveningWant(view({ qty: 1 }))).toBe('Copper ore');
    expect(eveningNeedLine(view())).toBe('2 Copper ore · From the mine · In bag 1 / 2');
  });
  it('the button names the guest; done = no button and a quiet line', () => {
    expect(eveningButton(view())).toBe('Give to Nell');
    expect(eveningButton(view({ done: true }))).toBeNull();
    expect(eveningDoneLine(view())).toContain('Nell');
  });
  it('Worlds: one line per open place, none when done or already in the bag', () => {
    expect(eveningPlaceLines(null)).toEqual({});
    expect(eveningPlaceLines(view())).toEqual({ mine: 'Nell would love 2 copper ore.' });
    expect(eveningPlaceLines(view({ have: 2 }))).toEqual({});
    expect(eveningPlaceLines(view({ done: true }))).toEqual({});
    const hob = { ...view(), name: 'Hob Wicket', regularId: 'hob_wicket', missed: undefined };
    expect(eveningPlaceLines(view({ missed: { ...hob, kind: 'crop', item: 'turnip' as EveningGuestView['item'], have: 0 } }))).toEqual({ mine: 'Nell would love 2 copper ore.', realm: 'Hob would love 2 turnip.' });
    expect(eveningPlaceLines(view({ missed: hob }))).toEqual({ mine: 'Nell would love 2 copper ore.' });
    expect(eveningPlaceLines(view({ done: true, missed: hob }))).toEqual({ mine: 'Hob would love 2 copper ore.' });
  });
  it('refusals say what to do', () => {
    expect(eveningRefusalText('short', view())).toBe('You need 2 Copper ore. From the mine.');
    expect(eveningRefusalText('done', view())).toBeTruthy();
    expect(eveningRefusalText('none', null)).toBeTruthy();
  });
  it('the gift: thanks, the story, the keepsake by name', () => {
    const lines = eveningGiftLines({ regularId: 'nell_brackwater', item: 'copper_ore' as EveningGuestView['item'], qty: 2, thanks: 'Ta.', story: 'A tale.', step: 5, keepsake: 'keepsake_bottle_boat' });
    expect(lines.slice(0, 2)).toEqual(['Ta.', 'A tale.']);
    expect(lines[2]).toMatch(/^Keepsake: .+\. It is in your bag\. Place it/);
  });
});
