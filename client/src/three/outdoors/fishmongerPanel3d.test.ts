import { describe, expect, it } from 'vitest';
import { fishRows, getFishTrade, keepHearted } from '@pixel-hotel/shared';
import { saleQuestion, stayText, tradeQuestions } from './fishmongerPanel3d.ts';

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
  it('warns about an old catch without claiming to know its size', () => {
    const rows = fishRows({ materials: { mudfin: 2 }, biggest: { mudfin: 18 }, fishRecords: {} });
    expect(stayText(rows)).toContain('possible record');
    expect(saleQuestion(rows[0]!, 2)).toMatchObject({ risky: true, title: 'Sell a possible record?' });
  });
  it("'Sell all' says exactly what stays", () => {
    const rows = fishRows({ materials: { mudfin: 3, lantern_carp: 2 }, biggest: { mudfin: 13 }, fishRecords: {} } as never);
    expect(stayText(rows)).toBe('3 fish stay in your bag: your rare fish and one of your record size.');
    expect(stayText(keepHearted(rows, (id) => id === 'mudfin'))).toBe('5 fish stay in your bag: your rare fish and what you marked with a heart.');
    expect(stayText(rows.map((r) => ({ ...r, kept: 0 })))).toBe('Everything in the list.');
  });
});
