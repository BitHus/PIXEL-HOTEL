import { describe, expect, it } from 'vitest';
import {
  MARK,
  MARK_FAR_OPACITY,
  MARK_FAR_PX,
  MARK_LOW_COUNT,
  MARK_NUDGE_MAX,
  guideMark,
  markHit,
  markMotion,
  markOpacity,
  markSize,
  markTouchBox,
  oneMarkPerThing,
  orderMark,
  patienceStep,
  placeMark,
  stationMark,
  stockMark,
  withTouchBox,
  type Rect,
} from './worldMarks.ts';

const stock = (level: 'ok' | 'low' | 'empty', count: number, near: boolean) => stockMark({ uid: 7, level, count, near, name: 'Tap' });

describe('tokens', () => {
  it('the badge is about 60% of the old 34 px ring and the touch box is 44 px', () => {
    expect(MARK.size / 34).toBeGreaterThan(0.5);
    expect(MARK.size / 34).toBeLessThan(0.7);
    expect(MARK.order).toBeGreaterThanOrEqual(28); // LOOK 21 DEC: the order disc is at least 28 px
    expect(MARK.touch).toBe(44);
  });
});

describe('stationMark', () => {
  it('working = a filling ring (busy tier), fill clamped', () => {
    expect(stationMark(3, 'working', 0.4)).toMatchObject({ thing: 'item:3', tier: 'busy', look: 'ring', fill: 0.4 });
    expect(stationMark(3, 'working', 7)!.fill).toBe(1);
    expect(stationMark(3, 'working', Number.NaN)!.fill).toBe(0);
  });
  it('ready = the tick (ready tier); needs = nothing', () => {
    expect(stationMark(3, 'ready', 1)).toMatchObject({ tier: 'ready', look: 'tick', tappable: true });
    expect(stationMark(3, 'needs', 0)).toBeNull();
  });
});

describe('stockMark', () => {
  it('fine and away = nothing', () => expect(stock('ok', 7, false)).toBeNull());
  it('fine and the avatar stands there = a plain dot with the count', () => {
    expect(stock('ok', 7, true)).toMatchObject({ look: 'dot', warn: false, hollow: false, count: 7 });
  });
  it('low = a filled amber dot; the count only when <= MARK_LOW_COUNT or near', () => {
    expect(stock('low', MARK_LOW_COUNT, false)).toMatchObject({ warn: true, hollow: false, count: MARK_LOW_COUNT });
    expect(stock('low', MARK_LOW_COUNT + 1, false)).toMatchObject({ warn: true, count: null });
    expect(stock('low', MARK_LOW_COUNT + 1, true)).toMatchObject({ warn: true, count: MARK_LOW_COUNT + 1 });
  });
  it('empty = a HOLLOW amber dot with 0 (shape, not colour only)', () => {
    expect(stock('empty', 0, false)).toMatchObject({ warn: true, hollow: true, count: null });
  });
  it('every stock mark is the info tier', () => {
    for (const m of [stock('ok', 7, true), stock('low', 2, false), stock('empty', 0, false)]) expect(m!.tier).toBe('info');
  });
});

describe('oneMarkPerThing', () => {
  it('guide > ready > busy > info on the same thing', () => {
    const ring = stationMark(1, 'working', 0.5)!;
    const tick = stationMark(1, 'ready', 1)!;
    const dot = stock('low', 1, false)!;
    expect(oneMarkPerThing([{ ...dot, thing: 'item:1' }, ring]).map((m) => m.look)).toEqual(['ring']);
    expect(oneMarkPerThing([ring, tick]).map((m) => m.look)).toEqual(['tick']);
    expect(oneMarkPerThing([tick, ring, guideMark(1)]).map((m) => m.look)).toEqual(['pointer']);
  });
  it('the guide mark REPLACES the station mark, other things keep theirs', () => {
    const out = oneMarkPerThing([guideMark(1), stationMark(1, 'ready', 1)!, stationMark(2, 'working', 0.2)!, orderMark(9, 'root_ale', false)]);
    expect(out.map((m) => `${m.thing}:${m.look}`)).toEqual(['item:1:pointer', 'item:2:ring', 'guest:9:order']);
  });
  it('equal tier: the first stays', () => {
    const a = stationMark(1, 'working', 0.1)!;
    const b = stationMark(1, 'working', 0.9)!;
    expect(oneMarkPerThing([a, b])[0]!.fill).toBe(0.1);
  });
});

describe('orderMark', () => {
  it('a wish = info; the tray holds it = ready', () => {
    expect(orderMark(4, 'root_ale', false)).toMatchObject({ thing: 'guest:4', tier: 'info', served: false, icon: 'root_ale' });
    expect(orderMark(4, 'root_ale', true)).toMatchObject({ tier: 'ready', served: true });
  });
  it('SV1 patience: no patience = the plain disc; a rim fraction (clamped) and amber + its own words once the guest calls out', () => {
    expect(orderMark(4, 'root_ale', false).patience).toBeUndefined();
    expect(orderMark(4, 'root_ale', false, { frac: 0.6, warn: false })).toMatchObject({ patience: 0.6, warn: false, label: 'Wants an order' });
    expect(orderMark(4, 'root_ale', false, { frac: -1, warn: true })).toMatchObject({ patience: 0, warn: true, label: 'Waiting too long' });
    expect(orderMark(4, 'root_ale', true, { frac: 2, warn: true })).toMatchObject({ patience: 1, tier: 'ready', label: 'Tap to serve: waiting too long' });
  });
  it('SV1 the rim is written in 100 steps (a 90 s wait = about one DOM write per 0.9 s)', () => {
    expect(patienceStep(0.5)).toBe(50);
    expect(patienceStep(0.004)).toBe(0);
    expect(patienceStep(1.5)).toBe(100);
    expect(patienceStep(Number.NaN)).toBe(0);
  });
});

describe('motion and opacity', () => {
  it('ready pulses once, the guide bobs, the rest is still', () => {
    expect(markMotion({ tier: 'ready', look: 'tick' }, false)).toBe('pulse-once');
    expect(markMotion({ tier: 'guide', look: 'pointer' }, false)).toBe('bob');
    expect(markMotion({ tier: 'busy', look: 'ring' }, false)).toBe('none');
    expect(markMotion({ tier: 'info', look: 'dot' }, false)).toBe('none');
  });
  it('reduced motion = nothing moves', () => {
    for (const tier of ['guide', 'ready', 'busy', 'info'] as const) expect(markMotion({ tier, look: 'tick' }, true)).toBe('none');
  });
  it('a busy ring fades when the avatar is far', () => {
    expect(markOpacity({ tier: 'busy' }, MARK_FAR_PX + 1)).toBe(MARK_FAR_OPACITY);
    expect(markOpacity({ tier: 'busy' }, MARK_FAR_PX)).toBe(1);
    expect(markOpacity({ tier: 'busy' }, null)).toBe(1);
    expect(markOpacity({ tier: 'ready' }, 9999)).toBe(1);
  });
  it('CALM SCREEN 20 DEC: a far info dot fades too; orders and the guide stay full', () => {
    expect(markOpacity({ tier: 'info', look: 'dot' }, MARK_FAR_PX + 1)).toBe(MARK_FAR_OPACITY);
    expect(markOpacity({ tier: 'info', look: 'dot' }, MARK_FAR_PX)).toBe(1);
    expect(markOpacity({ tier: 'info', look: 'order' }, 9999)).toBe(1);
    expect(markOpacity({ tier: 'guide', look: 'pointer' }, 9999)).toBe(1);
  });
});

describe('markSize', () => {
  it('no visible mark is larger than 30 px high; digits widen a dot', () => {
    for (const look of ['ring', 'tick', 'dot', 'order', 'pointer'] as const) expect(markSize({ look, count: null }).h).toBeLessThanOrEqual(30);
    expect(markSize({ look: 'dot', count: 2 }).w).toBeGreaterThan(markSize({ look: 'dot', count: null }).w);
  });
  it('SV1 the patience rim keeps the order mark within 30 px (the rim sits on the disc edge)', () => {
    const s = markSize({ look: 'order', count: null, patience: 0.3 });
    expect(s.h).toBeLessThanOrEqual(30);
    expect(s.w).toBe(MARK.orderRim);
    expect(MARK.orderRim).toBeGreaterThanOrEqual(MARK.order);
  });
});

describe('placeMark', () => {
  const screen = { w: 412, h: 915 };
  const size = { w: 20, h: 20 };
  const topBar: Rect = { x: 0, y: 0, w: 412, h: 60 };
  const compass: Rect = { x: 356, y: 320, w: 40, h: 40 };
  it('floats MARK.gap above the top of its thing', () => {
    expect(placeMark({ x: 200, y: 500 }, size, screen, [])).toEqual({ x: 200, y: 500 - MARK.gap - 10 });
  });
  it('off the screen = hidden', () => {
    expect(placeMark({ x: -30, y: 500 }, size, screen, [])).toBeNull();
    expect(placeMark({ x: 200, y: 10 }, size, screen, [])).toBeNull();
  });
  it('a small overlap with the compass is nudged clear of it', () => {
    const at = placeMark({ x: 348, y: 366 }, size, screen, [topBar, compass])!;
    expect(at).not.toBeNull();
    const b = { x: at.x - 10, y: at.y - 10, w: 20, h: 20 };
    expect(b.x + b.w <= compass.x || b.x >= compass.x + compass.w || b.y + b.h <= compass.y || b.y >= compass.y + compass.h).toBe(true);
    expect(Math.abs(at.x - 348) + Math.abs(at.y - (366 - MARK.gap - 10))).toBeLessThanOrEqual(MARK_NUDGE_MAX);
  });
  it('deep under the HUD = hidden (never drawn under the compass, corner stack or top bar)', () => {
    expect(placeMark({ x: 376, y: 356 }, size, screen, [topBar, compass])).toBeNull();
    expect(placeMark({ x: 200, y: 50 }, size, screen, [topBar])).toBeNull();
  });
  it('a nudge that lands under another HUD piece hides the mark', () => {
    const a: Rect = { x: 100, y: 100, w: 40, h: 40 };
    const b: Rect = { x: 60, y: 100, w: 36, h: 40 };
    expect(placeMark({ x: 106, y: 140 }, size, screen, [a, b])).toBeNull();
  });
});

describe('touch boxes', () => {
  it('a tappable mark answers inside its 44 px box, the nearest wins, a silent one never', () => {
    const placed = [
      { thing: 'item:1', x: 100, y: 100, tappable: true },
      { thing: 'item:2', x: 130, y: 100, tappable: true },
      { thing: 'item:3', x: 300, y: 300, tappable: false },
    ];
    expect(markTouchBox({ x: 100, y: 100 })).toEqual({ x: 78, y: 78, w: 44, h: 44 });
    expect(markHit(placed, 80, 120)!.thing).toBe('item:1');
    expect(markHit(placed, 118, 100)!.thing).toBe('item:2');
    expect(markHit(placed, 300, 300)).toBeNull();
    expect(markHit(placed, 100, 130)).toBeNull();
  });
  it('withTouchBox grows the thing box to hold the mark box', () => {
    const r = withTouchBox({ x: 90, y: 120, w: 20, h: 40 }, { x: 100, y: 100 });
    expect(r).toEqual({ x: 78, y: 78, w: 44, h: 82 });
    expect(withTouchBox({ x: 1, y: 2, w: 3, h: 4 }, null)).toEqual({ x: 1, y: 2, w: 3, h: 4 });
  });
});
