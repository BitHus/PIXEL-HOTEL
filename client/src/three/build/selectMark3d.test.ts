import { describe, expect, it } from 'vitest';
import { MARK_MARGIN, markFrame } from './selectMark3d.ts';

describe('markFrame (build mode selection ring)', () => {
  const box = { min: { x: 1, y: 0.8, z: 2 }, max: { x: 3, y: 1.6, z: 3 } };
  it('lies flat just above the item bottom, around its footprint', () => {
    const f = markFrame(box, false);
    expect(f.wall).toBe(false);
    expect(f.x).toBe(2);
    expect(f.z).toBe(2.5);
    expect(f.y).toBeGreaterThan(0.8);
    expect(f.y).toBeLessThan(0.9);
    expect(f.w).toBeCloseTo(2 + 2 * MARK_MARGIN);
    expect(f.h).toBeCloseTo(1 + 2 * MARK_MARGIN);
  });
  it('stands on the wall plane behind a wall item, around its face', () => {
    const f = markFrame(box, true);
    expect(f.wall).toBe(true);
    expect(f.y).toBeCloseTo(1.2);
    expect(f.z).toBeGreaterThan(2);
    expect(f.z).toBeLessThan(2.1);
    expect(f.h).toBeCloseTo(0.8 + 2 * MARK_MARGIN);
  });
});
