import { describe, expect, it } from 'vitest';
import { DOUBT_PX, tapSide } from './tapSide.ts';

const a = { x: 100, y: 200 };
const b = { x: 116, y: 200 };
const at = (off: number, y = 200) => ({ x: 108 + off, y });

describe('which of the two taps', () => {
  it('both filled and nobody waits, or both asked for: the nearest side', () => {
    for (const asked of [[false, false], [true, true]] as const) {
      expect(tapSide(at(-2), a, b, [true, true], asked)).toBe(0);
      expect(tapSide(at(2, 215), a, b, [true, true], asked)).toBe(1);
    }
  });
  it('a fingertip off the middle gets the drink a guest waits for; clearly on a side it gets that side', () => {
    expect(tapSide(at(-DOUBT_PX + 1), a, b, [true, true], [false, true])).toBe(1);
    expect(tapSide(at(-DOUBT_PX - 1), a, b, [true, true], [false, true])).toBe(0);
    expect(tapSide(at(DOUBT_PX - 1), a, b, [true, true], [true, false])).toBe(0);
  });
  it('one filled tap wins only close to the middle, so the empty one can still be filled', () => {
    expect(tapSide(at(-3), a, b, [false, true], [false, false])).toBe(1);
    expect(tapSide(at(-8), a, b, [false, true], [false, false])).toBe(0);
  });
  it('seen from the side the two taps lie on one spot: the one that pours', () => {
    expect(tapSide(at(9), a, a, [false, true], [false, false])).toBe(1);
    expect(tapSide(at(0), a, a, [false, false], [false, false])).toBe(0);
  });
});
