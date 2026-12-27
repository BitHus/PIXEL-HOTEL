import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { COURSE_LEAVE_DIST, COURSE_MAX_MS, COURSE_MISS_DROP } from '../config/landCourse.ts';
import { kindIndex, R_AIR, type RealmCell, type RealmGrid, setCell } from './grid.ts';
import {
  courseBest,
  courseElapsed,
  courseIdle,
  courseMarkOfKind,
  courseMarkUnder,
  courseSig,
  courseTime,
  type CourseEvent,
  type CourseRun,
  landHasCourse,
  stepCourse,
} from './landCourse.ts';
import { flat } from './testKit.ts';

/** flat() (stand level 4) with a tower of `h` extra blocks under (x, z) topped by `top`: the stand cell is (x, 4 + h, z). */
function tower(g: RealmGrid, x: number, z: number, h: number, top: string): RealmCell {
  for (let y = 4; y < 4 + h; y++) setCell(g, x, y, z, kindIndex(g, 'stone'));
  setCell(g, x, 3 + h, z, kindIndex(g, top));
  return { x, y: 4 + h, z };
}

function course() {
  const g = flat(20, 20);
  const start = tower(g, 1, 1, 0, 'banner_block');
  const check = tower(g, 4, 1, 4, 'lantern_block');
  const finish = tower(g, 8, 1, 4, 'call_bell');
  return { g, start, check, finish };
}

/** Steps a list of (stand, grounded, t) frames and returns the events and the last run. */
function play(g: RealmGrid, frames: readonly [RealmCell, boolean, number][], run0: CourseRun = courseIdle()) {
  let run = run0;
  const events: CourseEvent[] = [];
  for (const [c, gr, t] of frames) {
    const r = stepCourse(run, g, c, gr, t);
    run = r.run;
    if (r.event) events.push(r.event);
  }
  return { run, events };
}

describe('PK1 course marks', () => {
  it('banner = start, lanterns = checkpoints, call bell = finish; stairs, terrain and plain blocks are nothing', () => {
    expect(courseMarkOfKind('banner_block')).toBe('start');
    expect(courseMarkOfKind('lantern_block')).toBe('check');
    expect(courseMarkOfKind('star_lantern')).toBe('check');
    expect(courseMarkOfKind('call_bell')).toBe('finish');
    expect(courseMarkOfKind('banner_block@1')).toBeNull();
    expect(courseMarkOfKind('t:stone')).toBeNull();
    expect(courseMarkOfKind('planks')).toBeNull();
    const { g, start } = course();
    expect(courseMarkUnder(g, start)).toBe('start');
    expect(courseMarkUnder(g, { x: 2, y: 4, z: 2 })).toBeNull();
  });

  it('a land is a course only with a start and a finish', () => {
    const g = flat();
    expect(landHasCourse(g)).toBe(false);
    tower(g, 1, 1, 0, 'banner_block');
    expect(landHasCourse(g)).toBe(false);
    tower(g, 3, 1, 0, 'call_bell');
    expect(landHasCourse(g)).toBe(true);
  });

  it('times read m:ss.t; the best only ever goes down; a moved marker is a new course', () => {
    expect(courseTime(0)).toBe('0:00.0');
    expect(courseTime(42_345)).toBe('0:42.3');
    expect(courseTime(61_000)).toBe('1:01.0');
    expect(courseBest(null, 5000)).toBe(5000);
    expect(courseBest(5000, 7000)).toBe(5000);
    expect(courseBest(5000, 4000)).toBe(4000);
    expect(courseSig({ x: 1, y: 4, z: 1 }, { x: 8, y: 8, z: 1 })).not.toBe(courseSig({ x: 1, y: 4, z: 1 }, { x: 8, y: 8, z: 2 }));
  });
});

describe('PK1 a run', () => {
  it('start, checkpoint, finish: one event each, standing still fires nothing', () => {
    const { g, start, check, finish } = course();
    const { run, events } = play(g, [
      [start, true, 1000],
      [start, true, 1100],
      [{ x: 2, y: 4, z: 1 }, true, 1500],
      [check, true, 3000],
      [check, true, 3100],
      [finish, true, 9000],
      [finish, true, 9100],
    ]);
    expect(events.map((e) => e.kind)).toEqual(['start', 'check', 'finish']);
    const fin = events[2]!;
    expect(fin.kind === 'finish' && fin.ms).toBe(8000);
    expect(fin.kind === 'finish' && fin.checks).toBe(1);
    expect(fin.kind === 'finish' && fin.misses).toBe(0);
    expect(run.phase).toBe('idle');
  });

  it('nothing happens in the air, and a bell or lantern without a start is just a block', () => {
    const { g, start, check, finish } = course();
    expect(play(g, [[start, false, 0]]).events).toEqual([]);
    expect(play(g, [[check, true, 0], [finish, true, 10]]).events).toEqual([]);
  });

  it('a fall of COURSE_MISS_DROP below the last checkpoint is a miss back onto it; the clock runs on', () => {
    const { g, start, check, finish } = course();
    const low = { x: 5, y: check.y - COURSE_MISS_DROP, z: 1 };
    setCell(g, 5, low.y - 1, 1, kindIndex(g, 'stone'));
    const { events, run } = play(g, [
      [start, true, 0],
      [check, true, 2000],
      [low, true, 2500],
      [check, true, 2600], // the client put the body back: no second checkpoint event
      [finish, true, 6000],
    ]);
    expect(events.map((e) => e.kind)).toEqual(['start', 'check', 'miss', 'finish']);
    const miss = events[2]!;
    expect(miss.kind === 'miss' && miss.to).toEqual(check);
    const fin = events[3]!;
    expect(fin.kind === 'finish' && fin.ms).toBe(6000);
    expect(fin.kind === 'finish' && fin.misses).toBe(1);
    expect(run.phase).toBe('idle');
  });

  it('a drop smaller than COURSE_MISS_DROP is no miss; with no checkpoint a miss goes back to the start', () => {
    const { g, start, check } = course();
    const near = { x: 5, y: check.y - COURSE_MISS_DROP + 1, z: 1 };
    expect(play(g, [[start, true, 0], [check, true, 10], [near, true, 20]]).events.map((e) => e.kind)).toEqual(['start', 'check']);
    // A start up high: the ground is a miss back onto the banner.
    const g2 = flat(20, 20);
    const high = tower(g2, 2, 2, 4, 'banner_block');
    const r = play(g2, [[high, true, 0], [{ x: 3, y: 4, z: 2 }, true, 500]]);
    expect(r.events.map((e) => e.kind)).toEqual(['start', 'miss']);
    const m = r.events[1]!;
    expect(m.kind === 'miss' && m.to).toEqual(high);
  });

  it('a checkpoint broken meanwhile ends the run on a miss', () => {
    const { g, start, check } = course();
    const r1 = play(g, [[start, true, 0], [check, true, 10]]);
    setCell(g, check.x, check.y - 1, check.z, R_AIR);
    const r2 = play(g, [[{ x: 2, y: 4, z: 1 }, true, 20]], r1.run);
    expect(r2.events).toEqual([{ kind: 'quit', why: 'gone' }]);
    expect(r2.run.phase).toBe('idle');
  });

  it('back on the banner restarts the clock; walking far away or a very long run ends it', () => {
    const { g, start } = course();
    const r = play(g, [[start, true, 0], [{ x: 2, y: 4, z: 1 }, true, 100], [start, true, 5000]]);
    expect(r.events.map((e) => e.kind)).toEqual(['start', 'restart']);
    expect(courseElapsed(r.run, 6000)).toBe(1000);
    const g2 = flat(60, 4);
    const s2 = tower(g2, 1, 1, 0, 'banner_block');
    const far = play(g2, [[s2, true, 0], [{ x: 1 + COURSE_LEAVE_DIST + 1, y: 4, z: 1 }, true, 100]]);
    expect(far.events.at(-1)).toEqual({ kind: 'quit', why: 'far' });
    const slow = play(g, [[start, true, 0], [{ x: 2, y: 4, z: 1 }, false, COURSE_MAX_MS + 1]]);
    expect(slow.events.at(-1)).toEqual({ kind: 'quit', why: 'time' });
  });

  it('a run that ends by its time while you stand on the banner does not start again by itself', () => {
    const { g, start } = course();
    const r = play(g, [[start, true, 0], [start, true, COURSE_MAX_MS + 1], [start, true, COURSE_MAX_MS + 100]]);
    expect(r.events.map((e) => e.kind)).toEqual(['start', 'quit']);
  });

  it('property: a finish only ever follows a start, its time is the clock since the last (re)start, checkpoints count once', () => {
    const { g, start, check, finish } = course();
    const spots: RealmCell[] = [start, check, finish, { x: 2, y: 4, z: 1 }, { x: 6, y: 4, z: 1 }];
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: 0, max: spots.length - 1 }), fc.boolean(), fc.integer({ min: 1, max: 2000 })), { maxLength: 60 }), (steps) => {
        let run = courseIdle();
        let t = 0;
        let startedAt: number | null = null;
        for (const [i, gr, dt] of steps) {
          t += dt;
          const r = stepCourse(run, g, spots[i]!, gr, t);
          const e = r.event;
          if (e?.kind === 'start' || e?.kind === 'restart') startedAt = t;
          if (e?.kind === 'finish') {
            expect(startedAt).not.toBeNull();
            expect(e.ms).toBe(t - startedAt!);
            expect(e.checks).toBeLessThanOrEqual(1);
            startedAt = null;
          }
          if (e?.kind === 'quit') startedAt = null;
          if (r.run.phase === 'idle') expect(r.run.checks).toEqual([]);
          run = r.run;
        }
      }),
    );
  });
});
