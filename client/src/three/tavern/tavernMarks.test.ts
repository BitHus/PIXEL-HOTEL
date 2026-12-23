import { describe, expect, it } from 'vitest';
import type { MaterialId, TavernView } from '@pixel-hotel/shared';
import { tapStandMugs, tavernMarks, type TavernMarkInput } from './tavernMarks.ts';
import { serviceTags, type ServiceTag } from './tavernLooks.ts';
import { markMotion, markSize } from '../core/worldMarks.ts';
import { stationRings } from './stationTimer.ts';

const ALE = 'root_ale' as MaterialId;
const tap = (standUid: number, slot: number, mugs: number) => ({ standUid, slot, drink: ALE, mugs }) as unknown as TavernView['taps'][number];
const tag = (uid: number, kind: ServiceTag['kind'], level: ServiceTag['level'], count: number): ServiceTag => ({ uid, kind, item: null, level, frac: 0.2, count });
const input = (over: Partial<TavernMarkInput>): TavernMarkInput => ({ rings: [], tags: [], taps: [], tapStands: [], near: () => false, orders: [], guideUid: null, ...over });
const looks = (i: TavernMarkInput) => tavernMarks(i).map((m) => `${m.thing}:${m.look}`);

describe('tapStandMugs', () => {
  it('the lowest loaded slot, 0 when nothing is loaded', () => {
    expect(tapStandMugs([tap(5, 0, 7), tap(5, 1, 2), tap(6, 0, 1)], 5)).toBe(2);
    expect(tapStandMugs([tap(5, 0, 0)], 5)).toBe(0);
    expect(tapStandMugs([], 5)).toBe(0);
  });
});

describe('tavernMarks', () => {
  it('distinguishes a ready drink and meal with the same single tappable tick, even during the guide', () => {
    const view = {
      brews: [{ barrelUid: 5, drink: 'root_ale' as const, readyAt: 100 }],
      cooks: [{ stoveUid: 6, food: 'potato_stew' as const, qty: 2, readyAt: 100 }],
    };
    const marks = (now: number) => tavernMarks(input({ rings: stationRings(view, now), guideUid: 6,
      tags: now < 100 ? [] : [tag(6, 'stove', 'ready', 2)] }));
    expect(marks(99).map(m => [m.look, m.vessel])).toEqual([['ring', undefined], ['ring', undefined]]);
    const ready = marks(100);
    expect(ready.map(m => [m.look, m.vessel])).toEqual([['tick', 'mug'], ['tick', 'pot']]);
    expect(marks(5000)).toEqual(ready);
    for (const m of ready) {
      expect(m.tappable).toBe(true);
      expect(markSize(m)).toEqual({ w: 20, h: 20 });
      expect(markMotion(m, true)).toBe('none');
      expect(markMotion(m, false)).toBe('pulse-once');
    }
    expect(tavernMarks(input({ tags: [tag(6, 'stove', 'ready', 2)] }))[0]?.vessel).toBe('pot');
  });
  it('a quiet tavern floats nothing', () => {
    expect(tavernMarks(input({ taps: [tap(5, 0, 7)], tapStands: [5] }))).toEqual([]);
  });
  it('brewing barrel = ring, cooking stove = ring, low tap = dot: one family, one each', () => {
    const i = input({ rings: [{ uid: 1, state: 'working', fill: 0.3 }, { uid: 2, state: 'working', fill: 0.6 }], tags: [tag(5, 'tap', 'low', 2)], taps: [tap(5, 0, 2)], tapStands: [5] });
    expect(looks(i)).toEqual(['item:1:ring', 'item:2:ring', 'item:5:dot']);
    expect(tavernMarks(i)[2]).toMatchObject({ warn: true, hollow: false, count: 2 });
  });
  it('pairs the lowest hatch count with its dish, reserving room for both', () => {
    const tags = serviceTags({
      cooks: [], taps: [], lastLoaded: {}, lowStock: [{ uid: 8, kind: 'stash', level: 'low' }],
      stash: [
        { pieceUid: 8, slot: 0, dish: 'roasted_turnip', plates: 4 },
        { pieceUid: 8, slot: 1, dish: 'grilled_perch', plates: 1 },
      ],
    }, 0, false, [8]);
    const mark = tavernMarks(input({ tags }))[0]!;
    expect(mark).toMatchObject({ look: 'dot', icon: 'grilled_perch', count: 1, label: 'Food counter low, Grilled perch, 1 left' });
    expect(markSize(mark).w).toBeGreaterThan(markSize({ look: 'dot', count: 1 }).w);
    expect(looks(input({ tags, guideUid: 8 }))).toEqual(['item:8:pointer']);
  });
  it('shows the lowest drink beside its low count on a mixed stand', () => {
    const taps = [tap(5, 0, 7), { ...tap(5, 1, 1), drink: 'carrot_cider' as const }];
    const tags = serviceTags({ cooks: [], taps, stash: [], lastLoaded: {}, lowStock: [{ uid: 5, kind: 'tap', level: 'low' }] }, 0, false, []);
    const mark = tavernMarks(input({ tags, taps, tapStands: [5] }))[0]!;
    expect(mark).toMatchObject({ look: 'dot', icon: 'carrot_cider', count: 1, label: 'Tap low, Carrot cider, 1 left' });
    expect(markSize(mark).w).toBeGreaterThan(markSize({ look: 'dot', count: 1 }).w);
    expect(looks(input({ tags, taps, guideUid: 5 }))).toEqual(['item:5:pointer']);
  });
  it('CALM SCREEN 20 DEC: a fine stand shows nothing, near or not; plain dots for one drink, hidden counts and dry taps', () => {
    const taps = [{ ...tap(5, 1, 5), drink: 'carrot_cider' as const }, tap(5, 0, 5)];
    const near = { taps, tapStands: [5], near: () => true };
    expect(tavernMarks(input(near))).toEqual([]);
    expect(tavernMarks(input({ taps, tapStands: [5] }))).toEqual([]);
    expect(tavernMarks(input({ ...near, taps: [tap(5, 0, 5), tap(5, 1, 3)] }))).toEqual([]);
    expect(tavernMarks(input({ taps, tags: [tag(5, 'tap', 'low', 3)] }))[0]!.icon).toBeUndefined();
    const dry = tavernMarks(input({ ...near, taps: [tap(5, 0, 5)], tags: [{ ...tag(5, 'tap', 'empty', 0), item: 'carrot_cider' }] }))[0]!;
    expect(dry.icon).toBeUndefined();
    expect(dry).toMatchObject({ hollow: true, count: null });
  });
  it('keeps remembered empty dishes, hidden counts and single tap drinks out of the stock icon', () => {
    const tags: ServiceTag[] = [
      { ...tag(8, 'hatch', 'empty', 0), item: 'grilled_perch' },
      { ...tag(9, 'hatch', 'low', 3), item: 'grilled_perch' },
      { ...tag(5, 'tap', 'low', 1), item: ALE },
    ];
    expect(tavernMarks(input({ tags })).map((m) => m.icon)).toEqual([undefined, undefined, undefined]);
  });
  it('a ready stove from the ring and from its service tag is still ONE tick', () => {
    const i = input({ rings: [{ uid: 2, state: 'ready', fill: 1 }], tags: [tag(2, 'stove', 'ready', 3)] });
    expect(looks(i)).toEqual(['item:2:tick']);
  });
  it('the guide keeps one progress ring or ready tick on a batch', () => {
    const i = input({ rings: [{ uid: 2, state: 'ready', fill: 1 }, { uid: 1, state: 'working', fill: 0.5 }], tags: [tag(2, 'stove', 'ready', 1)], guideUid: 2 });
    expect(looks(i)).toEqual(['item:2:tick', 'item:1:ring']);
    expect(looks({ ...i, guideUid: 1 })).toEqual(['item:2:tick', 'item:1:ring']);
    expect(looks(input({ guideUid: 1 }))).toEqual(['item:1:pointer']);
  });
  it('the guide on a low tap stand replaces its dot', () => {
    expect(looks(input({ tags: [tag(5, 'tap', 'low', 1)], tapStands: [5], guideUid: 5 }))).toEqual(['item:5:pointer']);
  });
  it('CALM SCREEN 20 DEC: a fine tap shows no count, also while the avatar stands at the taps', () => {
    const base = { taps: [tap(5, 0, 7)], tapStands: [5] };
    expect(tavernMarks(input(base))).toEqual([]);
    expect(tavernMarks(input({ ...base, near: (uid) => uid === 5 }))).toEqual([]);
  });
  it('an empty tap = the hollow dot (no number), an empty hatch too', () => {
    const out = tavernMarks(input({ tags: [tag(5, 'tap', 'empty', 0), tag(8, 'hatch', 'empty', 0)], tapStands: [5] }));
    expect(out.map((m) => [m.hollow, m.count, m.label])).toEqual([
      [true, null, 'Tap is empty'],
      [true, null, 'Food counter is empty'],
    ]);
  });
  it('guests: a wish = an order disc, served when the tray holds it', () => {
    const out = tavernMarks(input({ orders: [{ guestId: 3, item: ALE, served: false }, { guestId: 4, item: ALE, served: true }] }));
    expect(out.map((m) => [m.thing, m.tier, m.served])).toEqual([
      ['guest:3', 'info', false],
      ['guest:4', 'ready', true],
    ]);
  });
  it('SV1: a guest patience goes onto the order mark (rim fraction, amber when it calls out)', () => {
    const out = tavernMarks(input({ orders: [{ guestId: 3, item: ALE, served: false, patience: { frac: 0.2, warn: true } }, { guestId: 4, item: ALE, served: false }] }));
    expect(out[0]).toMatchObject({ thing: 'guest:3', patience: 0.2, warn: true });
    expect(out[1]!.patience).toBeUndefined();
  });
  it('never two marks on one thing', () => {
    const i = input({ rings: [{ uid: 2, state: 'working', fill: 0.5 }], tags: [tag(2, 'stove', 'ready', 1), tag(5, 'tap', 'low', 2)], tapStands: [5], near: () => true, guideUid: 5, taps: [tap(5, 0, 2)] });
    const things = tavernMarks(i).map((m) => m.thing);
    expect(new Set(things).size).toBe(things.length);
  });
});
