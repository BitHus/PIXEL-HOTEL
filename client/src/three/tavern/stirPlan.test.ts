import { describe, expect, it } from 'vitest';
import { cookMs, getFoodType, STIR_MAX_TURN, type Cook, type SeenMap } from '@pixel-hotel/shared';
import { STIR_CUE, STIR_GREEN, STIR_SHOW_PX, stirDeg, stirPhase, stirPop, stirTarget } from './stirPlan.ts';

const LEN = cookMs(getFoodType('potato_stew'));
const pan = (stoveUid: number, more: Partial<Cook> = {}): Cook => ({ stoveUid, food: 'potato_stew', qty: 1, readyAt: LEN, ...more });
const seen = { potato_stew: { at: 1, n: 1 } } as unknown as SeenMap;
const at = (uid: number) => (uid === 9 ? null : { x: uid * 50, y: 0 });
const me = { x: 0, y: 0 };

describe('stirTarget', () => {
  it('takes the nearest pan in the middle of its cooking time', () => {
    expect(stirTarget([pan(2), pan(1)], LEN / 2, seen, me, at)?.stoveUid).toBe(1);
  });
  it('nothing too early, too late, stirred, far away or without a stove', () => {
    expect(stirTarget([pan(1)], LEN * 0.1, seen, me, at)).toBeNull();
    expect(stirTarget([pan(1)], LEN * 0.95, seen, me, at)).toBeNull();
    expect(stirTarget([pan(1, { stirred: true })], LEN / 2, seen, me, at)).toBeNull();
    expect(stirTarget([pan(1)], LEN / 2, seen, { x: 51 + STIR_SHOW_PX, y: 0 }, at)).toBeNull();
    expect(stirTarget([pan(9)], LEN / 2, seen, me, at)).toBeNull();
  });
  it('leaves a new player alone until a first dish was cooked', () => {
    expect(stirTarget([pan(1)], LEN / 2, {} as SeenMap, me, at)).toBeNull();
  });
});

describe('the gauge', () => {
  it('fits the whole hold in one circle with the green near its end', () => {
    expect(stirDeg(0)).toBe(0);
    expect(stirDeg(STIR_MAX_TURN * 2)).toBe(360);
    expect(STIR_GREEN[0]).toBeGreaterThan(180);
    expect(STIR_GREEN[1]).toBeLessThan(330);
  });
  it('says what happened', () => {
    expect(stirPop('good', 12_000)).toMatchObject({ sub: 'Ready 12 s sooner', tone: 'perfect' });
    expect(stirPop('good', 0).sub).toBe('Ready now');
    expect(stirPop('short', 0).word).toBe('Hold longer');
    expect(stirPop('long', 0).word).toBe('Let go sooner');
  });
});

it('one line says what to do now, for every state of the hold', () => {
  expect([null, 'short', 'good', 'long'].map((g) => STIR_CUE[stirPhase(g as Parameters<typeof stirPhase>[0])])).toEqual(['Hold to stir', 'Let go in the green', 'Let go!', 'Too long!']);
});
