// R21-TR-7: the lift list's signs come from Player.seen alone (no SAVE field) and from the same odds bands as the roll.
import { describe, expect, it } from 'vitest';
import { SURPRISE_TIERS } from '../config/surprise.ts';
import { addSeen } from '../seen.ts';
import { surpriseSeenKey, surpriseTierSeenKey } from '../surpriseGrant.ts';
import type { SeenMap } from '../types.ts';
import { liftLockedLine, liftStopLine, liftStops } from './liftFinds.ts';

const opened = (seen: SeenMap, source: 'mine_pouch' | 'mine_chest', ...tiers: (typeof SURPRISE_TIERS)[number][]): SeenMap =>
  tiers.reduce((s, t) => addSeen(addSeen(s, surpriseSeenKey('mine'), 1, 5), surpriseTierSeenKey(source, t), 1, 5), seen);

describe('lift stops (R21-TR-7)', () => {
  it('a new miner: one open stop with the first pouch as a sure find, the next stop locked', () => {
    const stops = liftStops({ mineDeepest: 1, seen: {} });
    expect(stops.map((s) => [s.depth, s.to, s.open])).toEqual([[1, 3, true], [4, 6, false]]);
    expect(stops[0]!.signs).toHaveLength(1);
    expect(stops[0]!.signs[0]).toMatchObject({ source: 'mine_pouch', carrier: 'pouch', tier: 'bronze', first: true });
    expect(liftStopLine(stops[0]!)).toBe('Depth 1 to 3: your first pouch waits, within 12 ore rocks.');
    expect(liftStopLine(stops[1]!)).toBeNull();
    expect(liftLockedLine(stops[1]!)).toBe('Depth 4: walk down to it once');
  });

  it('a stop only shows tiers its depths can give: no diamond pouch above depth 4, a chest only from depth 4', () => {
    const seen = opened({}, 'mine_pouch', 'bronze');
    const stops = liftStops({ mineDeepest: 8, seen });
    expect(stops.map((s) => s.depth)).toEqual([1, 4, 7]);
    expect(stops.every((s) => s.open)).toBe(true);
    expect(stops[0]!.signs.map((s) => s.source)).toEqual(['mine_pouch']);
    expect(stops[0]!.signs[0]).toMatchObject({ tier: 'silver', tiers: ['silver', 'gold'], first: false });
    expect(stops[1]!.signs.map((s) => [s.source, s.tier])).toEqual([['mine_pouch', 'silver'], ['mine_chest', 'bronze']]);
    expect(stops[1]!.signs[0]!.tiers).toContain('diamond');
    expect(liftStopLine(stops[1]!)).toBe('Depth 4 to 6: not opened yet: a Silver pouch or better and a Bronze chest or better.');
    expect(stops[2]!.to).toBe(10);
  });

  it('a sign goes when every tier was opened; the last one names its tier alone', () => {
    let seen = opened({}, 'mine_pouch', 'bronze', 'silver', 'gold');
    seen = opened(seen, 'mine_chest', ...SURPRISE_TIERS);
    const stops = liftStops({ mineDeepest: 10, seen });
    expect(stops[0]!.signs).toEqual([]);
    expect(liftStopLine(stops[0]!)).toBeNull();
    expect(stops[1]!.signs.map((s) => [s.source, s.tier, s.tiers.length])).toEqual([['mine_pouch', 'diamond', 1]]);
    expect(liftStopLine(stops[2]!)).toBe('Depth 7 to 10: not opened yet: a Diamond pouch.');
  });

  it('the ladder switched off: stops without signs', () => {
    const stops = liftStops({ mineDeepest: 8, seen: {} }, false);
    expect(stops.map((s) => s.signs.length)).toEqual([0, 0, 0]);
  });

  it('reads only: the same input gives the same stops', () => {
    const p = { mineDeepest: 5, seen: opened({}, 'mine_pouch', 'bronze') };
    expect(liftStops(p)).toEqual(liftStops(p));
    expect(liftStops(p).map((s) => [s.depth, s.open])).toEqual([[1, true], [4, true], [7, false]]);
  });
});
