import { describe, expect, it } from 'vitest';
import type { Guest } from '@pixel-hotel/shared';
import { LANTERN_MAX, lanternMarks, type NeedsView } from './lanternEye.ts';
import type { ServiceTag } from './tavernLooks.ts';

const guest = (id: number, patienceMs: number, item = 'root_ale', phase: Guest['phase'] = 'order'): Guest =>
  ({ id, phase, patienceMs, order: phase === 'order' ? { item, price: 5, coins: 5 } : null }) as unknown as Guest;
const tag = (uid: number, kind: ServiceTag['kind'], level: ServiceTag['level'], item: string | null = null): ServiceTag =>
  ({ uid, kind, level, item, frac: 0, count: 0 }) as ServiceTag;
const view = (o: Partial<NeedsView> = {}): NeedsView => ({ guests: [], brews: [], mess: [], craved: [], ...o });

describe('lanternMarks', () => {
  it('shows nothing when nothing needs you', () => {
    expect(lanternMarks(view(), [], 0)).toEqual([]);
  });
  it('only guests under the warn mark, only in the order phase', () => {
    const m = lanternMarks(view({ guests: [guest(-1, 80_000), guest(-2, 10_000), guest(-3, 5_000, 'root_ale', 'eat')] }), [], 0);
    expect(m.map((x) => x.ref)).toEqual([-2]);
  });
  it('orders: leaving guest, wanted empty tap, low tap, ready stove and brew, mess', () => {
    const v = view({
      guests: [guest(-1, 5_000, 'root_ale')],
      mess: [{ id: 9, seatUid: 1, seatIndex: 0, x: 0, y: 0, coins: 3, gems: 0, dish: null }],
      brews: [{ barrelUid: 40, drink: 'root_ale', readyAt: 10 } as never],
    });
    const tags = [tag(5, 'tap', 'low', 'root_ale'), tag(6, 'stove', 'ready', 'roasted_turnip'), tag(7, 'tap', 'empty', 'root_ale')];
    const kinds = lanternMarks(v, tags, 100).map((m) => `${m.kind}:${m.ref}`);
    expect(kinds).toEqual(['guest:-1', 'tap:7', 'tap:5', 'barrel:40', 'stove:6', 'mess:9']);
  });
  it('an unready brew is not shown', () => {
    expect(lanternMarks(view({ brews: [{ barrelUid: 1, drink: 'root_ale', readyAt: 500 } as never] }), [], 100)).toEqual([]);
  });
  it('a craved item moves up and is flagged', () => {
    const m = lanternMarks(view({ craved: ['roasted_turnip'] }), [tag(1, 'stove', 'ready', 'stew'), tag(2, 'stove', 'ready', 'roasted_turnip')], 0);
    expect(m[0]).toMatchObject({ ref: 2, craved: true });
  });
  it('caps the count and is stable', () => {
    const tags = Array.from({ length: 20 }, (_, i) => tag(i + 1, 'tap', 'low'));
    const a = lanternMarks(view(), tags, 0);
    expect(a).toHaveLength(LANTERN_MAX);
    expect(lanternMarks(view(), [...tags].reverse(), 0).map((x) => x.key)).toEqual(a.map((x) => x.key));
    expect(lanternMarks(view(), tags, 0, 3)).toHaveLength(3);
  });
});
