import { describe, expect, it } from 'vitest';
import { TIDY_BONUS_GAP_MS, TIDY_CRUMB_LIFE_MS, TIDY_FRESH_LIFE_MS, TIDY_FRESH_RENOWN, TIDY_MAX_MARKS, TIDY_REACH_PX, TIDY_TAP_PX } from './config.ts';
import { crumbAt, crumbsInReach, isFresh, leaveCrumbs, liveCrumbs, takeFresh, wipeCrumbs, wipeText } from './tableTidy.ts';

describe('D-TR4 wipe-down (tableTidy.ts)', () => {
  it('a guest leaving makes ONE crumb mark per seat, never a pile', () => {
    let t = leaveCrumbs(undefined, '5:0', 100, 200, 1000);
    t = leaveCrumbs(t, '5:0', 101, 201, 2000);
    expect(liveCrumbs(t, 2000)).toEqual([{ key: '5:0', x: 101, y: 201, at: 2000 }]);
    t = leaveCrumbs(t, '6:1', 300, 200, 2000);
    expect(liveCrumbs(t, 2000).length).toBe(2);
  });

  it('crumbs fade by themselves (skipping costs nothing) and the list is capped', () => {
    const t = leaveCrumbs(undefined, '5:0', 0, 0, 0);
    expect(liveCrumbs(t, TIDY_CRUMB_LIFE_MS - 1).length).toBe(1);
    expect(liveCrumbs(t, TIDY_CRUMB_LIFE_MS).length).toBe(0);
    let many = undefined as ReturnType<typeof leaveCrumbs>;
    for (let k = 0; k < TIDY_MAX_MARKS + 5; k++) many = leaveCrumbs(many, `${k}:0`, k, 0, 10);
    expect(liveCrumbs(many, 10).length).toBe(TIDY_MAX_MARKS);
  });

  it('a wipe makes the seat fresh; no crumbs = refused', () => {
    const t = leaveCrumbs(undefined, '5:0', 0, 0, 0);
    expect(wipeCrumbs(t, '9:0', 10)).toBeNull();
    const w = wipeCrumbs(t, '5:0', 10)!;
    expect(liveCrumbs(w, 10)).toEqual([]);
    expect(isFresh(w, '5:0', 10)).toBe(true);
    expect(isFresh(w, '5:0', 10 + TIDY_FRESH_LIFE_MS)).toBe(false);
    expect(wipeCrumbs(w, '5:0', 20)).toBeNull();
  });

  it('the next guest served at a fresh seat brings the renown once, then the seat is plain', () => {
    const w = wipeCrumbs(leaveCrumbs(undefined, '5:0', 0, 0, 0), '5:0', 10)!;
    const a = takeFresh(w, '5:0', 1000);
    expect(a.renown).toBe(TIDY_FRESH_RENOWN);
    expect(isFresh(a.tidy, '5:0', 1000)).toBe(false);
    expect(takeFresh(a.tidy, '5:0', 1100).renown).toBe(0);
    expect(takeFresh(w, '6:0', 1000)).toEqual({ tidy: w, renown: 0 });
  });

  it('one bonus per seat per TIDY_BONUS_GAP_MS, however fast you wipe', () => {
    let t = wipeCrumbs(leaveCrumbs(undefined, '5:0', 0, 0, 0), '5:0', 1)!;
    const first = takeFresh(t, '5:0', 2);
    expect(first.renown).toBe(TIDY_FRESH_RENOWN);
    t = wipeCrumbs(leaveCrumbs(first.tidy, '5:0', 0, 0, 3), '5:0', 4)!;
    const soon = takeFresh(t, '5:0', 5);
    expect(soon.renown).toBe(0);
    expect(isFresh(soon.tidy, '5:0', 5)).toBe(false);
    t = wipeCrumbs(leaveCrumbs(soon.tidy, '5:0', 0, 0, 6), '5:0', 7)!;
    expect(takeFresh(t, '5:0', 2 + TIDY_BONUS_GAP_MS).renown).toBe(TIDY_FRESH_RENOWN);
  });

  it('new crumbs at a fresh seat end its fresh mark (the bonus was for the next guest only)', () => {
    const w = wipeCrumbs(leaveCrumbs(undefined, '5:0', 0, 0, 0), '5:0', 10)!;
    const again = leaveCrumbs(w, '5:0', 0, 0, 20);
    expect(isFresh(again, '5:0', 20)).toBe(false);
  });

  it('a tap picks the nearest crumbs within the tap radius; reach finds what the avatar can wipe', () => {
    let t = leaveCrumbs(undefined, 'a', 100, 100, 0);
    t = leaveCrumbs(t, 'b', 110, 100, 0);
    expect(crumbAt(t, { x: 108, y: 100 }, 1)?.key).toBe('b');
    expect(crumbAt(t, { x: 100 + TIDY_TAP_PX + 20, y: 100 }, 1)).toBeNull();
    expect(crumbsInReach(t, { x: 100, y: 100 + TIDY_REACH_PX }, 1).map((c) => c.key)).toEqual(['a']);
  });

  it('the wipe toast names the bonus', () => {
    expect(wipeText()).toContain(`+${TIDY_FRESH_RENOWN} renown`);
  });
});
