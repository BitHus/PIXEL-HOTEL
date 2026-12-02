import { describe, expect, it } from 'vitest';
import { approachPoint, chestApproach, pushOut, RenderClock, TickTrail, TickTrails } from './tickTrail.ts';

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

describe('RenderClock (RUN 3D-4 #5)', () => {
  it('never passes the newest tick and moves at a steady speed when the run is a frame late', () => {
    const tr = new TickTrail();
    const clock = new RenderClock();
    // The run is advanced by the previous frame's time (the request resolves after the frame), 60 fps, 80 px/s.
    let known = 0;
    const xs: number[] = [];
    for (let f = 0; f < 120; f++) {
      const timeMs = Math.floor(known / 100) * 100;
      for (let t = 0; t <= timeMs; t += 100) tr.push(t, t * 0.08, 0);
      const rt = clock.step(16.7, timeMs, known - timeMs, 100);
      expect(rt).toBeLessThanOrEqual(timeMs);
      xs.push(tr.at(rt)!.x);
      known += 16.7;
    }
    const steps = xs.slice(30).map((x, i, a) => (i === 0 ? null : x - a[i - 1]!)).filter((s): s is number => s !== null);
    for (const s of steps) expect(Math.abs(s - 1.336)).toBeLessThan(0.35);
  });

  it('snaps after a long gap', () => {
    const clock = new RenderClock();
    clock.step(16, 0, 0, 100);
    expect(clock.step(16, 5000, 50, 100)).toBe(4950);
  });
});

describe('approachPoint (RUN 3D-4 #10)', () => {
  it('stops short of the chest on the near side', () => {
    expect(approachPoint({ x: 100, y: 0 }, { x: 0, y: 0 }, 16)).toEqual({ x: 16, y: 0 });
    expect(approachPoint({ x: 0, y: -50 }, { x: 0, y: 0 }, 16)).toEqual({ x: 0, y: -16 });
  });
  it('already close: stay', () => {
    expect(approachPoint({ x: 5, y: 5 }, { x: 0, y: 0 }, 16)).toEqual({ x: 5, y: 5 });
  });
});

describe('chestApproach (1.9c)', () => {
  it('ends outside the chest model (over 16 px) and still inside the open reach (20)', () => {
    for (const from of [{ x: 120, y: 3 }, { x: -2, y: -90 }, { x: 60, y: 60 }]) {
      const p = chestApproach(from, { x: 0, y: 0 }, 20);
      const d = Math.hypot(p.x, p.y);
      expect(d).toBeGreaterThan(16);
      expect(d).toBeLessThanOrEqual(20);
    }
  });
});
