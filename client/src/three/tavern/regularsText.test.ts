import { regularOf, regularRows } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { heartsUpText, keepsakeText, regularArrivalText, regularRowEveningText, regularRowText, regularsFoldTitle, regularTagText, storyStepText, tagLeft, USUAL_HOW, USUAL_TITLE, usualChipTitle, usualGuessText } from './regularsText.ts';

const hob = regularOf('hob_wicket')!;

describe('regulars text (G4)', () => {
  it('the toast introduces a first visit and welcomes a return', () => {
    expect(regularArrivalText(hob, 1)).toBe('A new regular: Hob Wicket, miller. Loves Root ale.');
    expect(regularArrivalText(hob, 3)).toBe('Hob Wicket is back. Keep Root ale on the menu!');
    expect(regularTagText(hob)).toBe('Hob Wicket');
  });

  it('the fold: met count, met and unmet rows, the on-the-menu mark', () => {
    const rows = regularRows({ 'regular:hob_wicket': { count: 2, firstSeenAt: 0 } }, ['root_ale']);
    expect(regularsFoldTitle(rows)).toBe('Regulars (1 / 10 met)');
    expect(regularRowText(rows[0]!)).toBe('Hob Wicket, miller: loves Root ale (on the menu)');
    expect(regularRowText(rows.find((r) => r.id === 'tam_rook')!)).toBe('???: loves Grilled perch');
    // Slice B: a met row names the evenings, an unmet row never does.
    expect(regularRowEveningText(rows[0]!, 'Mon, Thu')).toBe('Hob Wicket, miller: loves Root ale (on the menu). Evenings: Mon, Thu');
    expect(regularRowEveningText(rows.find((r) => r.id === 'tam_rook')!, 'Mon, Wed')).toBe('???: loves Grilled perch');
  });
});

describe('RG2 + F5-1 texts', () => {
  it('hearts, story steps, keepsake and the usual read plainly', () => {
    expect(heartsUpText(hob, 2)).toBe('Hob Wicket likes you more: 2 of 5 hearts.');
    expect(heartsUpText(hob, 5)).toBe('Hob Wicket is a true friend now: 5 of 5 hearts.');
    expect(storyStepText(hob, 2, 5)).toBe('Hob Wicket told you a bit more (2 of 5). Read it in the Book.');
    expect(storyStepText(hob, 5, 5)).toBe('Hob Wicket told you the end of their story. Read it in the Book.');
    expect(storyStepText(hob, 1, 5, false)).toBe('Hob Wicket told you a bit more (1 of 5).'); // no Book in the Menu yet
    expect(keepsakeText(hob, hob.keepsake!)).toBe("Hob Wicket gave you a keepsake: Hob's flour barrel. It is in your bag. Place it in your tavern: Hob Wicket will sit by it.");
    expect(usualChipTitle('Hob Wicket')).toBe('Hob Wicket wants the usual. Tap to pick it.');
    expect(usualGuessText('Spot on.', true, 'root_ale')).toBe('"Spot on." Root ale it is.');
    expect(usualGuessText('Ha!', false, 'root_ale')).toBe('"Ha!" They want Root ale.');
    for (const t of [USUAL_TITLE, USUAL_HOW]) expect(t.length).toBeLessThanOrEqual(64);
  });
});

describe('18E-7 name tag clamp', () => {
  it('keeps the whole tag on screen near an edge and leaves it alone in the middle', () => {
    expect(tagLeft(5, 80, 360)).toBe(44);
    expect(tagLeft(355, 80, 360)).toBe(316);
    expect(tagLeft(180, 80, 360)).toBe(180);
    expect(tagLeft(10, 400, 360)).toBe(180);
  });
});
