import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { CHEER_FLOOR, CHEER_MAX, CHEER_RING } from './config.ts';
import { cheerOf, cheerText, cheerTier, nightCheerLine, noteCheer, paidMark, pushCheer, type CheerMark } from './houseCheer.ts';
import { houseView } from './houseView.ts';
import { menuOffers } from './tavern.ts';
import { endNight, nightCard, startNight } from './tavernNight.ts';
import { nightWhyLines } from './tavernNightWhy.ts';
import { withAle } from './tavernTest.ts';

const mark = fc.constantFrom<CheerMark>(0, 1, 2);

describe('D-TR2 house cheer', () => {
  it('an empty ring rests at the floor; all delighted = the top; all plain = half', () => {
    expect(cheerOf(undefined)).toBe(CHEER_FLOOR);
    expect(cheerOf([])).toBe(CHEER_FLOOR);
    expect(cheerOf(Array(CHEER_RING).fill(2))).toBe(CHEER_MAX);
    expect(cheerOf(Array(CHEER_RING).fill(1))).toBe(50);
  });

  it('never under the floor (a sad house never hurts), never over the cap', () => {
    expect(cheerOf(Array(CHEER_RING).fill(0))).toBe(CHEER_FLOOR);
    fc.assert(
      fc.property(fc.array(mark, { maxLength: 40 }), (ring) => {
        const v = cheerOf(ring);
        return v >= CHEER_FLOOR && v <= CHEER_MAX && Number.isInteger(v);
      }),
    );
  });

  it('the ring keeps only the last CHEER_RING marks', () => {
    let r: CheerMark[] = [];
    for (let k = 0; k < CHEER_RING; k++) r = pushCheer(r, 0);
    r = pushCheer(r, 2);
    expect(r.length).toBe(CHEER_RING);
    expect(r[r.length - 1]).toBe(2);
    fc.assert(fc.property(fc.array(mark, { maxLength: 40 }), mark, (ring, m) => pushCheer(ring, m).length === Math.min(CHEER_RING, ring.length + 1)));
  });

  it('more delight never lowers the gauge', () => {
    fc.assert(fc.property(fc.array(mark, { maxLength: 30 }), (ring) => cheerOf(pushCheer(ring, 2)) >= cheerOf(pushCheer(ring, 0))));
  });

  it('a paying guest is delighted with a perfect pour or a house bonus, else plain', () => {
    expect(paidMark({})).toBe(1);
    expect(paidMark({ perfect: true })).toBe(2);
    expect(paidMark({ extra: 2 })).toBe(2);
  });

  it('noteCheer touches only the cheer field', () => {
    const t = { a: 1, cheer: [1 as CheerMark] };
    expect(noteCheer(t, 2)).toEqual({ a: 1, cheer: [1, 2] });
  });

  it('tiers, words and the night card line', () => {
    expect(cheerTier(30)).toBe('calm');
    expect(cheerTier(50)).toBe('warm');
    expect(cheerTier(80)).toBe('roaring');
    expect(cheerText(64)).toBe('House cheer 64 / 100: the room is warm.');
    expect(nightCheerLine(90)).toContain('roaring');
    expect(nightWhyLines({ cheer: 90 }).map((l) => l.kind)).toEqual(['cheer']);
    expect(nightWhyLines({}).some((l) => l.kind === 'cheer')).toBe(false);
  });

  it('the view: gauge, tier and every mark (none earned at first)', () => {
    const v = houseView({});
    expect(v.cheer).toBe(CHEER_FLOOR);
    expect(v.tier).toBe('calm');
    expect(v.marks.every((m) => !m.earned)).toBe(true);
    expect(v.best).toBe(0);
  });

  it('a night that ends keeps the cheer for its card (only once a guest left a mark)', () => {
    const r = startNight(withAle(), 0, menuOffers(withAle()).length);
    if (!('state' in r)) throw new Error('refused');
    expect(nightCard(endNight(r.state, 'done').tavern)?.cheer).toBeUndefined();
    const marked = { ...r.state, tavern: noteCheer(noteCheer(r.state.tavern, 2), 2) };
    const card = nightCard(endNight(marked, 'done').tavern)!;
    expect(card.cheer).toBe(cheerOf([2, 2]));
    expect(nightWhyLines(card).some((l) => l.kind === 'cheer')).toBe(true);
  });
});
