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

  it('tester 19 Dec D: with the town park on, every word shows and none sits right under another pin (412 and 360 px phones)', () => {
    // The travel map's park layout (travelMap3d.ts LAYOUT + PARK_PIN), in % of the board; word widths as measured in the pixel font.
    const pins = [
      { x: 50, y: 42, w: 80 }, // Your tavern (here: placed first)
      { x: 78, y: 12, w: 76 }, // Grand Hotel
      { x: 50, y: 18, w: 92 }, // Castle Square
      { x: 20, y: 58, w: 66 }, // Your land (moved while the park is on)
      { x: 78, y: 62, w: 76 }, // Mine tunnel
      { x: 24, y: 28, w: 72 }, // Town park
      { x: 52, y: 88, w: 66 }, // The crypt
    ];
    for (const bw of [356, 304]) {
      const board = { w: bw, h: 340 };
      const at = pins.map((p) => ({ x: (p.x / 100) * bw, y: (p.y / 100) * 340, w: p.w, h: 16 }));
      const out = placeTravelLabels(at, board);
      out.forEach((b, i) => {
        expect(b).not.toBeNull();
        if (!b) return;
        at.forEach((q, j) => {
          if (j === i) return;
          // The strip under another pin's dot (to its tip and a little air) stays free.
          expect(overlap(b, { x: q.x - 12, y: q.y, w: 24, h: 12 + 16 })).toBe(false);
        });
      });
    }
  });

  it('tester 19 Dec R3 M1: the town park word (two lines while locked) sits right under its own picture (412 and 360 px phones)', () => {
    // travelMap3d.ts with the park on: LAYOUT + PARK_PIN (24 / 28) + Your land moved to 20 / 58; pictures PIC_R 22, no tail.
    const pins = [
      { x: 50, y: 42, w: 80, h: 16 }, // Your tavern (here: placed first)
      { x: 78, y: 12, w: 76, h: 16 }, // Grand Hotel
      { x: 50, y: 18, w: 92, h: 16 }, // Castle Square
      { x: 20, y: 58, w: 66, h: 16 }, // Your land
      { x: 78, y: 62, w: 110, h: 32 }, // Mine tunnel (locked)
      { x: 24, y: 28, w: 110, h: 32 }, // Town park (locked)
      { x: 52, y: 88, w: 110, h: 32 }, // The crypt (locked)
    ];
    for (const bw of [356, 304]) {
      const bh = 430;
      const at = pins.map((p) => ({ x: (p.x / 100) * bw, y: (p.y / 100) * bh, w: p.w, h: p.h }));
      const out = placeTravelLabels(at, { w: bw, h: bh }, { r: 22, tail: 0, self: true });
      const park = out[5];
      expect(park).not.toBeNull();
      if (!park) return;
      const p = at[5]!;
      expect(park.y).toBeGreaterThan(p.y);
      expect(park.x).toBeLessThan(p.x);
      expect(park.x + park.w).toBeGreaterThan(p.x);
    }
  });

  it('never covers another pin and hides a word that fits nowhere', () => {
    const board = { w: 60, h: 60 };
    const out = placeTravelLabels([{ x: 30, y: 30, w: 50, h: 16 }, { x: 30, y: 30, w: 50, h: 16 }], board);
    expect(out[1]).toBeNull();
  });
  it('BIG-ALL-8: drawn pictures keep words off their box, off the doll, and off their own picture when there is room', () => {
    const board = { w: 300, h: 200 };
    // A place at the bottom edge: below would clamp onto its own picture, so the word goes above it.
    const [low] = placeTravelLabels([{ x: 150, y: 185, w: 80, h: 16 }], board, { r: 22, tail: 0, self: true });
    expect(low).not.toBeNull();
    expect(overlap(low!, { x: 150 - 18, y: 185 - 18, w: 36, h: 36 })).toBe(false);
    // The doll box is never covered.
    const doll = { x: 100, y: 120, w: 30, h: 40 };
    const [w] = placeTravelLabels([{ x: 110, y: 100, w: 60, h: 16 }], board, { r: 22, tail: 0, extra: [doll] });
    expect(w && overlap(w, doll)).toBe(false);
  });
});
