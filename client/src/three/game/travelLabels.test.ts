import { describe, expect, it } from 'vitest';
import { placeTravelLabels, TRAVEL_LABEL_EDGE } from './travelLabels.ts';

const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('placeTravelLabels', () => {
  it('puts a lone word under its pin', () => {
    const [b] = placeTravelLabels([{ x: 100, y: 50, w: 60, h: 16 }], { w: 300, h: 200 });
    expect(b).toEqual({ x: 70, y: 64, w: 60, h: 16 });
  });

  it('owner 4 Dec: Your land and Your tavern never overlap on a 300 px board (the old percent layout)', () => {
    const board = { w: 300, h: 340 };
    const pins = [
      { x: 0.5 * 300, y: 0.42 * 340, w: 90, h: 16 }, // Your tavern
      { x: 0.22 * 300, y: 0.36 * 340, w: 76, h: 16 }, // Your land
    ];
    const [a, b] = placeTravelLabels(pins, board);
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    if (a && b) expect(overlap(a, b)).toBe(false);
  });

  it('keeps every word inside the board', () => {
    const board = { w: 320, h: 300 };
    const out = placeTravelLabels([{ x: 2, y: 2, w: 80, h: 16 }, { x: 318, y: 298, w: 80, h: 16 }], board);
    for (const b of out) {
      expect(b).not.toBeNull();
      if (!b) continue;
      expect(b.x).toBeGreaterThanOrEqual(TRAVEL_LABEL_EDGE);
      expect(b.y).toBeGreaterThanOrEqual(TRAVEL_LABEL_EDGE);
      expect(b.x + b.w).toBeLessThanOrEqual(board.w - TRAVEL_LABEL_EDGE);
      expect(b.y + b.h).toBeLessThanOrEqual(board.h - TRAVEL_LABEL_EDGE);
    }
  });

  it('never covers another pin and hides a word that fits nowhere', () => {
    const board = { w: 60, h: 60 };
    const out = placeTravelLabels([{ x: 30, y: 30, w: 50, h: 16 }, { x: 30, y: 30, w: 50, h: 16 }], board);
    expect(out[1]).toBeNull();
  });
});
