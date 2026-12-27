// 2.7 NIGHT CARD WHY LINES (FB2, CR-1): the sentences, the recording during a night, and the card fields.
import { describe, expect, it } from 'vitest';
import { getMaterialType } from './materials.ts';
import { regularOf, REGULARS } from './regulars.ts';
import { nightCard, noteNightRanOut, noteNightServed, noteNightUnhappy, startNight } from './tavernNight.ts';
import { NIGHT_BEST_SOLD_MAX, nightBestSold, nightWhyLines } from './tavernNightWhy.ts';
import { menuOffers } from './tavern.ts';
import { withAle } from './tavernTest.ts';

const ALE = getMaterialType('root_ale').name;
const TURNIP = getMaterialType('roasted_turnip').name;

describe('nightWhyLines', () => {
  it('a quiet night (nothing recorded) gives no lines', () => {
    expect(nightWhyLines({})).toEqual([]);
    expect(nightWhyLines({ sold: {}, ranOut: [], leftUnhappy: {}, regulars: [] })).toEqual([]);
  });

  it('the best seller names the item and how many, ties go to the first id', () => {
    const [best] = nightWhyLines({ sold: { roasted_turnip: 3, root_ale: 7 } });
    expect(best).toEqual({ kind: 'best', text: `Best seller: ${ALE}, 7 served.` });
    expect(nightWhyLines({ sold: { roasted_turnip: 2, root_ale: 2 } })[0]!.text).toContain(TURNIP); // 'roasted_turnip' sorts first
    expect(nightWhyLines({ sold: { root_ale: 1 } })[0]!.text).toBe(`Best seller: ${ALE}, 1 served.`);
  });

  it('what ran out: one line for the taps, one for the stash, each with its fix', () => {
    const lines = nightWhyLines({ ranOut: [{ item: 'root_ale', where: 'tap' }, { item: 'roasted_turnip', where: 'stash' }] });
    expect(lines).toEqual([
      { kind: 'ran_out', text: `${ALE} ran dry on the taps: refill them before the rush.`, fix: 'refill_taps' },
      { kind: 'ran_out', text: `${TURNIP} ran out on the food counter: refill it before the rush.`, fix: 'refill_stash' },
    ]);
    const two = nightWhyLines({ ranOut: [{ item: 'root_ale', where: 'tap' }, { item: 'glowcap_tonic', where: 'tap' }] });
    expect(two).toHaveLength(1);
    expect(two[0]!.text).toBe(`${ALE} and ${getMaterialType('glowcap_tonic').name} ran dry on the taps: refill them before the rush.`);
  });

  it('who left unhappy: one line per reason with the count and a tip, most first', () => {
    expect(nightWhyLines({ leftUnhappy: { wait: 1 } })).toEqual([{ kind: 'unhappy', text: '1 guest waited too long. Tip: serve the longest wait first.' }]);
    expect(nightWhyLines({ leftUnhappy: { seat: 3, wait: 1 } })).toEqual([
      { kind: 'unhappy', text: '3 guests found no free seat. Tip: add a table or stools.', fix: 'add_seats' },
      { kind: 'unhappy', text: '1 guest waited too long. Tip: serve the longest wait first.' },
    ]);
    expect(nightWhyLines({ leftUnhappy: { stock: 2 } })[0]).toMatchObject({ fix: 'refill_taps', text: '2 guests found nothing in stock. Tip: refill taps and stash.' });
    expect(nightWhyLines({ leftUnhappy: { price: 2 } })[0]).not.toHaveProperty('fix'); // GUEST RAMP: no price to fix (L21, option A)
    expect(nightWhyLines({ leftUnhappy: { wait: 0 } })).toEqual([]);
  });

  it('the regulars line reuses the regulars rule', () => {
    const ids = REGULARS.slice(0, 2).map((r) => r.id);
    const lines = nightWhyLines({ regulars: ids });
    expect(lines).toEqual([{ kind: 'regulars', text: `Regulars tonight: ${ids.map((id) => regularOf(id)!.name).join(', ')}` }]);
  });

  it('the order is best seller, ran out, unhappy, regulars; every line is one short sentence', () => {
    const lines = nightWhyLines({ sold: { root_ale: 5 }, ranOut: [{ item: 'root_ale', where: 'tap' }], leftUnhappy: { wait: 2 }, regulars: [REGULARS[0]!.id] });
    expect(lines.map((l) => l.kind)).toEqual(['best', 'ran_out', 'unhappy', 'regulars']);
    for (const l of lines) expect(l.text.length).toBeLessThanOrEqual(90);
  });
});

describe('nightBestSold (R21-TR-4)', () => {
  it('most sold first, a tie by id, nothing for an empty night', () => {
    expect(nightBestSold(undefined)).toEqual([]);
    expect(nightBestSold({ root_ale: 0 })).toEqual([]);
    expect(nightBestSold({ root_ale: 2, carrot_soup: 5, roasted_turnip: 2 })).toEqual([
      { item: 'carrot_soup', count: 5 },
      { item: 'roasted_turnip', count: 2 },
      { item: 'root_ale', count: 2 },
    ]);
  });

  it('shows at most four and skips an id the game does not know, without losing a place', () => {
    const sold = { gone_drink: 99, root_ale: 5, carrot_soup: 4, roasted_turnip: 3, glowcap_tonic: 2, mistveil_soup: 1 };
    expect(NIGHT_BEST_SOLD_MAX).toBe(4);
    expect(nightBestSold(sold).map((b) => b.item)).toEqual(['root_ale', 'carrot_soup', 'roasted_turnip', 'glowcap_tonic']);
  });
});

describe('recording a night (2.7)', () => {
  const ring = () => {
    const s = withAle();
    const r = startNight(s, 0, menuOffers(s).length);
    if (!('state' in r)) throw new Error('refused');
    return r.state;
  };

  it('notes nothing without a running night', () => {
    const t = withAle().tavern;
    expect(noteNightServed(t, 'root_ale')).toBe(t);
    expect(noteNightRanOut(t, 'root_ale', 'tap')).toBe(t);
    expect(noteNightUnhappy(t, 'wait')).toBe(t);
  });

  it('counts served items, notes a ran-out item once and counts unhappy reasons; the card carries them', () => {
    let t = ring().tavern;
    t = noteNightServed(noteNightServed(noteNightServed(t, 'root_ale'), 'root_ale'), 'roasted_turnip');
    t = noteNightRanOut(noteNightRanOut(t, 'root_ale', 'tap'), 'root_ale', 'tap');
    t = noteNightUnhappy(noteNightUnhappy(t, 'seat'), 'seat');
    const ended = { ...t, night: { ...t.night!, ended: 'done' as const } };
    const card = nightCard(ended)!;
    expect(card.sold).toEqual({ root_ale: 2, roasted_turnip: 1 });
    expect(card.ranOut).toEqual([{ item: 'root_ale', where: 'tap' }]);
    expect(card.leftUnhappy).toEqual({ seat: 2 });
    expect(nightWhyLines(card).map((l) => l.kind)).toEqual(['best', 'ran_out', 'unhappy']);
  });

  it('an old night without the fields reads as empty', () => {
    const t = ring().tavern;
    const card = nightCard({ night: { ...t.night!, ended: 'left' } })!;
    expect(card.sold).toEqual({});
    expect(nightWhyLines(card)).toEqual([]);
  });
});
