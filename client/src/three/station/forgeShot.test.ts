import { describe, expect, it } from 'vitest';
import { BAR, BAR_MS, BLOW_MS, BLOWS, barSize, beatAt, FETCH_MS, HAMMER, headAt, HIT_MS, inTheWay, LUMP, SMITH, swingAt, TOP } from './forgeShot.ts';

describe('the forge close by', () => {
  it('a bar comes out of the fire, gets its two blows and is done', () => {
    expect(beatAt(0)).toMatchObject({ there: 0, blow: null, hits: 0, done: false });
    expect(beatAt(FETCH_MS + 1).there).toBe(1);
    expect(beatAt(FETCH_MS + HIT_MS - 1).hits).toBe(0);
    expect(beatAt(FETCH_MS + HIT_MS).hits).toBe(1);
    expect(beatAt(FETCH_MS + BLOW_MS + HIT_MS).hits).toBe(BLOWS);
    expect(beatAt(BAR_MS - 1).done).toBe(false);
    expect(beatAt(BAR_MS)).toEqual({ there: 1, blow: null, hits: BLOWS, done: true });
  });
  it('who walks between the eye and the anvil is not drawn; who passes further off is', () => {
    expect(inTheWay({ x: 0.6, z: 1.6 })).toBe(true);
    expect(inTheWay({ x: 1, z: 2.8 })).toBe(true);
    expect(inTheWay({ x: SMITH.x, z: SMITH.z + 0.9 })).toBe(true);
    expect(inTheWay({ x: -3, z: 1 })).toBe(false);
    expect(inTheWay({ x: 0.5, z: 5 })).toBe(false);
    expect(inTheWay({ x: 3, z: 0 })).toBe(false);
  });
  it('the lump gets longer and flatter with every blow and ends as the bar', () => {
    expect(barSize(0)).toEqual(LUMP);
    expect(barSize(BLOWS).w).toBeCloseTo(BAR.w);
    expect(barSize(1).h).toBeLessThan(barSize(0).h);
    expect(barSize(1).w).toBeGreaterThan(barSize(0).w);
  });
  it('the face of the hammer lands on the top of the bar, and never goes through it', () => {
    for (const hits of [0, 1]) {
      const { h } = barSize(hits);
      const [x, y, z] = headAt(swingAt(HIT_MS, h));
      expect(x).toBeCloseTo(BAR.x);
      expect(z).toBeCloseTo(BAR.z);
      expect(y - HAMMER.face).toBeCloseTo(TOP + h);
      for (let ms = 0; ms < BLOW_MS; ms += 5) expect(headAt(swingAt(ms, h))[1] - HAMMER.face).toBeGreaterThan(TOP + h - 0.001);
    }
  });
  it('the blow starts and ends where the hammer rests, without a jump, and passes beside the head of the doll', () => {
    const rest = swingAt(null, 0.1);
    expect(swingAt(0, 0.1)).toEqual(rest);
    swingAt(BLOW_MS, 0.1).fist.forEach((v, i) => expect(v).toBeCloseTo(rest.fist[i]!));
    for (let ms = 0; ms <= BLOW_MS; ms += 5) {
      const s = swingAt(ms, 0.1);
      // half a head is 0.33 wide; the hammer's own head 0.12
      expect(headAt(s)[0] - SMITH.x).toBeGreaterThan(0.45);
    }
  });
  it('with reduced motion it is a small nudge', () => {
    const [a, b] = [headAt(swingAt(null, 0.1))[1], headAt(swingAt(HIT_MS, 0.1, 0.22))[1]];
    expect(a - b).toBeLessThan(0.2);
  });
});
