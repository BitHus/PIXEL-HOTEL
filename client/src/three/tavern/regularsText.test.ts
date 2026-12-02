import { regularOf, regularRows } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { regularArrivalText, regularRowText, regularsFoldTitle, regularTagText } from './regularsText.ts';

const hob = regularOf('hob_wicket')!;

describe('regulars text (G4)', () => {
  it('the toast introduces a first visit and welcomes a return', () => {
    expect(regularArrivalText(hob, 1)).toBe('A new regular: Hob Wicket, miller. Loves Root ale.');
    expect(regularArrivalText(hob, 3)).toBe('Hob Wicket is back. Keep Root ale on the menu!');
    expect(regularTagText(hob)).toBe('Hob Wicket');
  });

  it('the fold: met count, met and unmet rows, the on-the-menu mark', () => {
    const rows = regularRows({ 'regular:hob_wicket': { count: 2, firstSeenAt: 0 } }, ['root_ale']);
    expect(regularsFoldTitle(rows)).toBe('Regulars (1 / 6 met)');
    expect(regularRowText(rows[0]!)).toBe('Hob Wicket, miller: loves Root ale (on the menu)');
    expect(regularRowText(rows.find((r) => r.id === 'tam_rook')!)).toBe('???: loves Grilled perch');
  });
});
