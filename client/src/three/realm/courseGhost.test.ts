import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { COURSE_GHOST_STEP_MS } from '@pixel-hotel/shared';
import { COURSE_BESTS_CHARS, COURSE_BESTS_MAX, decodeBest, decodeBests, encodeBest, encodeBests, putBest, GHOST_MAX_POINTS, GhostRecorder, ghostAt, ghostYaw } from './courseGhost.ts';

describe('PK1 best-run ghost track', () => {
  it('records one point a step, repeats on a long frame, never past the cap', () => {
    const r = new GhostRecorder(1000);
    r.feed(1000, { x: 0, y: 4, z: 0 });
    r.feed(1000 + COURSE_GHOST_STEP_MS, { x: 1, y: 4, z: 0 });
    r.feed(1000 + 4 * COURSE_GHOST_STEP_MS, { x: 4, y: 5, z: 0 });
    expect(r.points.map((p) => p.x)).toEqual([0, 1, 4, 4, 4]);
    const big = new GhostRecorder(0);
    big.feed(GHOST_MAX_POINTS * COURSE_GHOST_STEP_MS * 2, { x: 0, y: 0, z: 0 });
    expect(big.points.length).toBe(GHOST_MAX_POINTS);
  });

  it('plays back between samples and stays at the end', () => {
    const track = [
      { x: 0, y: 4, z: 0 },
      { x: 1, y: 5, z: 0 },
    ];
    expect(ghostAt(track, COURSE_GHOST_STEP_MS / 2)).toEqual({ x: 0.5, y: 4.5, z: 0 });
    expect(ghostAt(track, 99_999)).toEqual({ x: 1, y: 5, z: 0 });
    expect(ghostAt([], 0)).toBeNull();
    expect(ghostYaw(track, 0)).toBeCloseTo(Math.PI / 2);
    expect(ghostYaw(track, 99_999)).toBeNull();
  });

  it('the list keeps one best per course, the newest first, inside its room', () => {
    const rec = (sig: string, n = 2) => ({ sig, ms: 1000, track: Array.from({ length: n }, () => ({ x: 12.34, y: 4, z: 56.78 })) });
    let list = [rec('w0:a>b')];
    for (let i = 0; i < COURSE_BESTS_MAX + 3; i++) list = putBest(list, rec(`w0:${i}>b`));
    list = putBest(list, { ...rec('w0:9>b'), ms: 900 });
    expect(list).toHaveLength(COURSE_BESTS_MAX);
    expect(list[0]).toMatchObject({ sig: 'w0:9>b', ms: 900 });
    expect(decodeBests(encodeBests(list))).toEqual(list);
    const long = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((s) => rec(s, GHOST_MAX_POINTS));
    const raw = encodeBests(long);
    expect(raw.length).toBeLessThan(COURSE_BESTS_CHARS + 100);
    expect(decodeBests(raw)[0]!.sig).toBe('a');
  });

  it('the one record of before 27 Dec stays, as a course at home', () => {
    expect(decodeBests(encodeBest({ sig: 'a>b', ms: 5, track: [] }))).toEqual([{ sig: 'w0:a>b', ms: 5, track: [] }]);
    for (const bad of [null, '{', 'null', '{"v":2}', '{"v":2,"list":[null,3]}']) expect(decodeBests(bad)).toEqual([]);
  });

  it('a stored best reads back to the hundredth; broken memory reads as none', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ x: fc.integer({ min: -9999, max: 9999 }), y: fc.integer({ min: 0, max: 3000 }), z: fc.integer({ min: -9999, max: 9999 }) }), { maxLength: 40 }), fc.integer({ min: 1, max: 600_000 }), (pts, ms) => {
        const track = pts.map((p) => ({ x: p.x / 100, y: p.y / 100, z: p.z / 100 }));
        const back = decodeBest(encodeBest({ sig: 'a>b', ms, track }));
        expect(back?.sig).toBe('a>b');
        expect(back?.ms).toBe(ms);
        expect(back?.track.length).toBe(track.length);
        back?.track.forEach((p, i) => {
          expect(p.x).toBeCloseTo(track[i]!.x, 5);
          expect(p.y).toBeCloseTo(track[i]!.y, 5);
        });
      }),
    );
    expect(decodeBest(null)).toBeNull();
    expect(decodeBest('{')).toBeNull();
    expect(decodeBest(JSON.stringify({ v: 1, sig: 'x', ms: 10, t: [1, 2] }))).toBeNull();
    expect(decodeBest(JSON.stringify({ v: 2, sig: 'x', ms: 10, t: [] }))).toBeNull();
  });
});
