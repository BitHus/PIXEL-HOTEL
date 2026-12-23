// Step K2b: the Cask panel's pure text and slot views.
import { describe, expect, it } from 'vitest';
import { CASK_SLOTS, getDrinkType, ripenMinutes, type Cask } from '@pixel-hotel/shared';
import { caskChoice, caskSlotViews, caskStatusText, caskWait, tierLabel } from './caskText.ts';

const cask: Cask = { rackUid: 5, slot: 1, drink: 'root_ale', mugs: 4, startedAt: 1000 };

describe('cask slot views', () => {
  it('switches the preview at the skilled cellar threshold', () => {
    const skills = { ripenMsPct: -10 };
    const at = cask.startedAt + ripenMinutes(cask.drink, skills).aged * 60_000;
    const slot = (now: number) => caskSlotViews([cask], 5, now, 'vintage', CASK_SLOTS, skills)[1]!;
    expect(slot(at - 1)).toMatchObject({ tier: 'fresh', nextInMs: 1 });
    expect(slot(at).tier).toBe('aged');
  });
  it('shows the standard slots and marks the free ones', () => {
    const v = caskSlotViews([cask], 5, 1000);
    expect(v).toHaveLength(CASK_SLOTS);
    expect(v[0]!.cask).toBeNull();
    expect(caskStatusText(v[0]!)).toBe('Free slot.');
    expect(v[1]!.cask).toBe(cask);
  });
  it('keeps the fourth batch collectible after a reset and removes its slot on collection', () => {
    const extra = { ...cask, slot: CASK_SLOTS };
    const now = extra.startedAt + ripenMinutes(extra.drink).vintage * 60_000;
    const reset = caskSlotViews([extra], 5, now);
    expect(reset[CASK_SLOTS]).toMatchObject({ slot: CASK_SLOTS, cask: extra, tier: 'vintage' });
    expect(reset.filter(v => !v.cask)).toHaveLength(CASK_SLOTS);
    expect(caskSlotViews([], 5, now)).toHaveLength(CASK_SLOTS);
    expect(caskSlotViews([], 5, now, 'vintage', CASK_SLOTS + 1)[CASK_SLOTS]!.cask).toBeNull();
  });
  it('never offers an empty slot above capacity or a batch from a different rack', () => {
    const other = { ...cask, rackUid: 6, slot: 2 };
    const extra = { ...cask, slot: 3 };
    const views = caskSlotViews([other, extra], 5, 1000, 'vintage', 2);
    expect(views.map(v => v.slot)).toEqual([0, 1, 3]);
    expect(views[2]!.cask).toBe(extra);
  });
  it('shows long waits in hours and rounds up without changing the last minute', () => {
    const slot = caskSlotViews([cask], 5, 1000)[1]!;
    const text = (nextInMs: number) => caskStatusText({ ...slot, nextInMs });
    expect(text(540 * 60_000)).toBe('Aged in 9 h.');
    expect(text(149 * 60_000 + 1)).toBe('Aged in 2 h 30 min.');
    expect(text(59_000)).toBe('Aged in 59 s.');
    expect(text(1)).toBe('Aged in 1 s.');
  });
  it('ignores casks of another rack', () => {
    expect(caskSlotViews([cask], 6, 1000).every((s) => s.cask === null)).toBe(true);
  });
  it('switches tier exactly at the boundary and counts down', () => {
    const m = ripenMinutes('root_ale');
    const before = caskSlotViews([cask], 5, 1000 + m.aged * 60_000 - 1)[1]!;
    const at = caskSlotViews([cask], 5, 1000 + m.aged * 60_000)[1]!;
    expect(before.tier).toBe('fresh');
    expect(before.nextInMs).toBe(1);
    expect(at.tier).toBe('aged');
    expect(caskStatusText(at)).toContain('Vintage in');
    const done = caskSlotViews([cask], 5, 1000 + m.vintage * 60_000)[1]!;
    expect(done.tier).toBe('vintage');
    expect(done.progress).toBe(1);
    expect(caskStatusText(done)).toContain('ready to collect');
    expect(tierLabel('vintage')).toBe('Vintage');
  });
});

describe('now or later on the cask card', () => {
  const m = ripenMinutes('root_ale');
  it('later is always the next stage, later in time and worth more than now', () => {
    for (const min of [0, m.aged - 1, m.aged, m.vintage]) {
      const c = caskChoice(cask, 1000 + min * 60_000, 'reserve');
      expect(c.now.inMs).toBe(0);
      expect(c.later!.inMs).toBeGreaterThan(0);
      expect(c.later!.each).toBeGreaterThan(c.now.each);
      expect(c.now.each).toBe(getDrinkType(c.now.item).baseValue);
    }
  });
  it('stops at the best this rack makes, however long you wait: nothing spoils', () => {
    const c = caskChoice(cask, 1000 + m.vintage * 60_000 * 50, 'vintage');
    expect(c).toMatchObject({ now: { tier: 'vintage' }, later: null });
  });
  it('waits read in minutes and hours', () => {
    expect([caskWait(1), caskWait(27.2 * 60_000), caskWait(120 * 60_000), caskWait(149 * 60_000)]).toEqual(['in 1 min', 'in 28 min', 'in 2 h', 'in 2 h 29 min']);
  });
});
