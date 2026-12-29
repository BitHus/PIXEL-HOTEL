import { describe, expect, it } from 'vitest';
import { fishRows, getFishTrade, keepHearted } from '@pixel-hotel/shared';
import { saleQuestion, tradeQuestions } from './fishmongerPanel3d.ts';

describe('the questions of the fishmonger', () => {
  it('every question before the star rod, the last one too, names all it takes', () => {
    const qs = tradeQuestions(getFishTrade('star_rod')!);
    expect(qs).toHaveLength(2);
    for (const q of qs) expect(q.otherPrice).toMatch(/Drowned Star.*6 merrow scales/);
    expect(qs[1]!.detail).toMatch(/6 merrow scales/);
  });
  it('a fish with a heart asks in its own words', () => {
    const [row] = keepHearted(fishRows({ materials: { mudfin: 2 }, biggest: {}, fishRecords: {} } as never), () => true);
    expect(saleQuestion(row!, 1)).toMatchObject({ title: 'Sell one you marked?', risky: true, no: 'Keep it' });
  });
});
