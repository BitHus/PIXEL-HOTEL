import { describe, expect, it } from 'vitest';
import { applyChange, carnivalTickets, createNewPlayer, DART_SWEET_POWER, startCarnivalGame, swipeToDart, throwDartsAimed } from '@pixel-hotel/shared';
import { dartMark } from './carnivalDarts3d.ts';
import { clawBlock, clawTriesLine } from './carnivalText.ts';
import { mayRestart, offerPaidAgain, restartOf } from './minigameBus.ts';

describe('carnival booth feedback', () => {
  it('checking a bowling replay leaves the bag alone until the paid button accepts', () => {
    let state = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { carnival_ticket: 2 } }, 0)!;
    offerPaidAgain('bowling', () => {
      const next = startCarnivalGame(state, 'bowling', 1, null, true, true);
      if (next.ok) state = next.state;
    });
    try {
      expect(restartOf('bowling', true)).toBe('ticket');
      expect(carnivalTickets(state)).toBe(2);
      expect(mayRestart('bowling', true)).toBe(false);
      expect(carnivalTickets(state)).toBe(1);
    } finally {
      offerPaidAgain('bowling', null);
    }
    expect(restartOf('bowling', true)).toBe('free');
  });

  it('counts both types of try and blocks an exhausted claw', () => {
    const claw = { enabled: true, free: 0, tokens: 0, prizes: [] };
    expect(clawTriesLine(claw)).toContain('0 claw tries');
    expect(clawBlock(claw)).toContain('no tries');
    expect(clawTriesLine({ ...claw, tokens: 1 })).toBe('1 claw try left.');
    expect(clawTriesLine({ ...claw, tokens: 1, free: 2 })).toBe('3 claw tries left.');
  });

  it('keeps a perfectly aimed swipe off centre when the roll scores only 30', () => {
    const { aim, power } = swipeToDart(0, -140)!;
    const { score } = throwDartsAimed(aim, power, () => 0);
    expect(score).toBe(30);
    const { left, top } = dartMark(aim, power, score);
    expect(Math.hypot(left - 50, top - 50)).toBeCloseTo(16.8);
  });

  it('places weak throws low, strong throws high and angled throws on the correct side', () => {
    const mark = (x: number, y: number) => {
      const { aim, power } = swipeToDart(x, y)!;
      return dartMark(aim, power, 20);
    };
    expect(mark(0, -60).top).toBeGreaterThan(50);
    expect(mark(0, -200).top).toBeLessThan(50);
    expect(mark(-70, -120).left).toBeLessThan(50);
    expect(mark(70, -120).left).toBeGreaterThan(50);
    expect(dartMark({ x: 0, y: 1 }, DART_SWEET_POWER, 50)).toEqual({ left: 50, top: 50 });
  });
});
