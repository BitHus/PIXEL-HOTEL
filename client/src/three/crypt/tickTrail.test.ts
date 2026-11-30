import { describe, expect, it } from 'vitest';
import { pushOut, TickTrail, TickTrails } from './tickTrail.ts';

describe('TickTrail', () => {
  it('interpolates between ticks so the drawn speed is constant', () => {
    const tr = new TickTrail();
    tr.push(0, 0, 0);
    tr.push(100, 8, 0);
    tr.push(200, 16, 0);
    const xs = [100, 116.7, 133.3, 150, 166.7, 183.3].map((rt) => tr.at(rt - 100)!.x);
    const steps = xs.slice(1).map((x, i) => x - xs[i]!);
    for (const s of steps) expect(s).toBeCloseTo(8 / 6, 1);
  });

  it('clamps outside the samples and spreads a multi-tick update evenly', () => {
    const tr = new TickTrail();
    expect(tr.at(0)).toBeNull();
    tr.push(0, 0, 0);
    tr.push(300, 24, 0);
    expect(tr.at(-50)).toEqual({ x: 0, y: 0 });
    expect(tr.at(150)!.x).toBeCloseTo(12);
    expect(tr.at(999)).toEqual({ x: 24, y: 0 });
  });

  it('a jump starts a new trail (no glide across the floor)', () => {
    const tr = new TickTrail();
    tr.push(0, 0, 0);
    tr.push(100, 400, 400);
    expect(tr.at(50)).toEqual({ x: 400, y: 400 });
  });

  it('a sample at the same time replaces the last one; time going back resets', () => {
    const tr = new TickTrail();
    tr.push(100, 0, 0);
    tr.push(100, 4, 0);
    expect(tr.at(100)).toEqual({ x: 4, y: 0 });
    tr.push(0, 9, 9);
    expect(tr.at(100)).toEqual({ x: 9, y: 9 });
  });

  it('TickTrails forgets ids that are gone', () => {
    const t = new TickTrails();
    t.push(0, [{ id: 1, x: 0, y: 0 }, { id: 2, x: 5, y: 5 }]);
    t.push(100, [{ id: 1, x: 8, y: 0 }]);
    expect(t.at(1, 50)!.x).toBeCloseTo(4);
    expect(t.at(2, 50)).toBeNull();
  });
});

describe('pushOut', () => {
  it('keeps far bodies and pushes near ones to the minimum distance', () => {
    expect(pushOut(2, 0, 0, 0, 0.6)).toEqual({ x: 2, z: 0 });
    const p = pushOut(0.2, 0, 0, 0, 0.6);
    expect(p.x).toBeCloseTo(0.6);
    expect(pushOut(0, 0, 0, 0, 0.6)).toEqual({ x: 0, z: 0.6 });
  });
});
