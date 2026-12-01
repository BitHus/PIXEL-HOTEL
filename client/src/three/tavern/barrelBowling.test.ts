import { describe, expect, it } from 'vitest';
import {
  FRAMES,
  MAX_AIM,
  MAX_TOTAL,
  PIN_COUNT,
  addRoll,
  bestLine,
  frameViews,
  isDone,
  newBowl,
  pathBend,
  pinSpots,
  position,
  recordBest,
  rollKind,
  simulateRoll,
  swipeToInput,
  totalOf,
} from './barrelBowling.ts';

const ALL = [true, true, true, true, true, true];
const play = (rolls: number[]) => rolls.reduce((s, r) => addRoll(s, r), newBowl());

describe('knock-over physics', () => {
  it('a straight roll down the middle is a strike', () => {
    const r = simulateRoll(ALL, { angle: 0, power: 0.7, curve: 0 });
    expect(r.knocked.length).toBe(PIN_COUNT);
    expect(r.gutter).toBe(false);
  });
  it('is deterministic', () => {
    const a = simulateRoll(ALL, { angle: 0.07, power: 0.6, curve: 0.3 });
    const b = simulateRoll(ALL, { angle: 0.07, power: 0.6, curve: 0.3 });
    expect(a).toEqual(b);
  });
  it('a roll far to the side misses every tankard', () => {
    const r = simulateRoll(ALL, { angle: MAX_AIM, power: 0.8, curve: 0 });
    expect(r.knocked).toEqual([]);
  });
  it('a roll at the edge knocks some but not all (chain, partial)', () => {
    const r = simulateRoll(ALL, { angle: 0.1, power: 0.7, curve: 0 });
    expect(r.knocked.length).toBeGreaterThan(0);
    expect(r.knocked.length).toBeLessThan(PIN_COUNT);
  });
  it('a hard bend carries the barrel into the gutter', () => {
    const r = simulateRoll(ALL, { angle: -MAX_AIM, power: 0.5, curve: -1 });
    expect(r.gutter).toBe(true);
    expect(r.knocked).toEqual([]);
  });
  it('a bend moves where the barrel ends up', () => {
    const left = simulateRoll(ALL, { angle: 0, power: 0.6, curve: -0.4 }).frames[40]!.ball.x;
    const right = simulateRoll(ALL, { angle: 0, power: 0.6, curve: 0.4 }).frames[40]!.ball.x;
    expect(right).toBeGreaterThan(left + 2);
  });
  it('only tankards that stood can be knocked', () => {
    const r = simulateRoll([false, false, false, false, true, false], { angle: 0, power: 0.7, curve: 0 });
    expect(r.knocked.every((i) => i === 4)).toBe(true);
  });
  it('the frames end with the pins at rest and have the six tankards', () => {
    const r = simulateRoll(ALL, { angle: 0, power: 0.7, curve: 0 });
    expect(r.frames.length).toBeGreaterThan(20);
    expect(r.frames[0]!.pins).toHaveLength(PIN_COUNT);
    expect(pinSpots()).toHaveLength(PIN_COUNT);
  });
});

describe('the swipe', () => {
  it('turns an upward swipe into aim and power', () => {
    const i = swipeToInput(20, -100, 0, 160)!;
    expect(i.angle).toBeGreaterThan(0);
    expect(i.power).toBeCloseTo(100 / 160 + 0.0, 0);
  });
  it('refuses a short or downward swipe', () => {
    expect(swipeToInput(2, -5, 0, 160)).toBeNull();
    expect(swipeToInput(0, 60, 0, 160)).toBeNull();
  });
  it('clamps the aim', () => {
    expect(swipeToInput(500, -20, 0, 160)!.angle).toBe(MAX_AIM);
  });
  it('a straight path has no bend, a bowed one has', () => {
    const straight = [{ x: 0, y: 0 }, { x: 0, y: -50 }, { x: 0, y: -100 }];
    expect(pathBend(straight)).toBe(0);
    const bowLeft = [{ x: 0, y: 0 }, { x: -20, y: -50 }, { x: 0, y: -100 }];
    expect(pathBend(bowLeft)).toBeGreaterThan(0.5);
    const bowRight = [{ x: 0, y: 0 }, { x: 20, y: -50 }, { x: 0, y: -100 }];
    expect(pathBend(bowRight)).toBeLessThan(-0.5);
  });
});

describe('scoring', () => {
  it('an open frame scores the pins', () => {
    const f = frameViews([2, 3]);
    expect(f[0]!.marks).toEqual(['2', '3']);
    expect(f[0]!.total).toBe(5);
  });
  it('a strike waits for the next two rolls', () => {
    expect(frameViews([6])[0]!.total).toBeNull();
    expect(frameViews([6, 4])[0]!.total).toBeNull();
    const f = frameViews([6, 4, 1]);
    expect(f[0]!.total).toBe(11);
    expect(f[0]!.marks).toEqual(['', 'X']);
  });
  it('a spare waits for the next roll', () => {
    expect(frameViews([4, 2])[0]!.marks).toEqual(['4', '/']);
    expect(frameViews([4, 2])[0]!.total).toBeNull();
    expect(frameViews([4, 2, 3])[0]!.total).toBe(9);
  });
  it('a perfect game is MAX_TOTAL and 5 strikes long', () => {
    const s = play([6, 6, 6, 6, 6, 6]);
    expect(s.rolls).toHaveLength(FRAMES + 2);
    expect(isDone(s.rolls)).toBe(true);
    expect(totalOf(s.rolls)).toBe(MAX_TOTAL);
    expect(MAX_TOTAL).toBe(54);
    expect(frameViews(s.rolls).at(-1)!.marks).toEqual(['X', 'X', 'X']);
  });
  it('the last frame gives a fill roll after a spare but none after an open frame', () => {
    expect(isDone(play([1, 1, 1, 1, 2, 3]).rolls)).toBe(true);
    const s = play([1, 1, 1, 1, 2, 4]);
    expect(isDone(s.rolls)).toBe(false);
    expect(position(s.rolls).up).toBe(PIN_COUNT);
    const t = addRoll(s, 3);
    expect(isDone(t.rolls)).toBe(true);
    expect(totalOf(t.rolls)).toBe(2 + 2 + 6 + 3);
    expect(frameViews(t.rolls)[2]!.marks).toEqual(['2', '/', '3']);
  });
  it('after a last-frame strike the next set-up has all tankards, a fill after a partial leaves the rest', () => {
    const s = play([1, 1, 1, 1, 6, 2]);
    expect(position(s.rolls).up).toBe(4);
    expect(totalOf(addRoll(s, 4).rolls)).toBe(2 + 2 + 6 + 2 + 4);
  });
  it('the next roll can never knock more than stood', () => {
    expect(addRoll(newBowl(), 99).rolls).toEqual([6]);
    expect(addRoll(play([2]), 99).rolls).toEqual([2, 4]);
  });
  it('a finished game ignores more rolls', () => {
    const s = play([1, 1, 1, 1, 1, 1]);
    expect(isDone(s.rolls)).toBe(true);
    expect(addRoll(s, 3)).toBe(s);
  });
  it('totals run while bonuses are open', () => {
    expect(totalOf([6, 2])).toBe(10);
    expect(totalOf([])).toBe(0);
  });
  it('position tracks frame and roll', () => {
    expect(position([])).toMatchObject({ frame: 0, roll: 0, up: 6 });
    expect(position([2])).toMatchObject({ frame: 0, roll: 1, up: 4 });
    expect(position([6])).toMatchObject({ frame: 1, roll: 0, up: 6 });
  });
});

describe('cheer and best', () => {
  it('names the roll', () => {
    expect(rollKind(6, 6, true)).toBe('strike');
    expect(rollKind(4, 4, false)).toBe('spare');
    expect(rollKind(6, 3, true)).toBe('plain');
    expect(rollKind(6, 0, true)).toBe('miss');
  });
  it('keeps the best', () => {
    expect(recordBest(10, 12)).toEqual({ best: 12, isNewBest: true });
    expect(recordBest(10, 10)).toEqual({ best: 10, isNewBest: false });
    expect(recordBest(0, 0).isNewBest).toBe(false);
    expect(bestLine(0)).toMatch(/No game/);
    expect(bestLine(14)).toBe('Best game: 14 points');
  });
});
