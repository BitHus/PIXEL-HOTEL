// PK1 COURSE ON YOUR LAND (18 Dec; ROADMAP PK1 + F5-3, IDEAS J2): build a parkour course from blocks you already own and run it.
// Stand on a BANNER block = the clock starts (a pretend delivery: you carry a mug to the bell). Stand on a LANTERN block on the way =
// a checkpoint. Land COURSE_MISS_DROP levels below the last checkpoint = a miss: back onto that checkpoint, the clock runs on.
// Stand on a CALL BELL = done: your time, the checkpoints you passed, your misses. Nothing is used, saved or paid (the best time and
// the ghost live on the device, client). Pure: the clock is passed in.
import {
  COURSE_CHECK_IDS,
  COURSE_FINISH_IDS,
  COURSE_LEAVE_DIST,
  COURSE_MAX_MS,
  COURSE_MISS_DROP,
  COURSE_START_IDS,
  LAND_COURSE_ENABLED,
} from '../config/landCourse.ts';
import { kindOf, type RealmCell, type RealmGrid } from './grid.ts';
import { standable } from './walk.ts';

export type CourseMark = 'start' | 'check' | 'finish';

/** What a placed kind is on a course (a stairs or slab form of a marker block is a plain block), or null. */
export function courseMarkOfKind(kind: string): CourseMark | null {
  if (kind.includes('@') || kind.startsWith('t:')) return null;
  if (COURSE_START_IDS.includes(kind)) return 'start';
  if (COURSE_CHECK_IDS.includes(kind)) return 'check';
  if (COURSE_FINISH_IDS.includes(kind)) return 'finish';
  return null;
}

/** The course mark of the block a body standing in `stand` stands ON (the cell under it), or null. */
export function courseMarkUnder(g: RealmGrid, stand: RealmCell): CourseMark | null {
  return courseMarkOfKind(kindOf(g, stand.x, stand.y - 1, stand.z));
}

/** True if the land's palette knows a start AND a finish kind (cheap gate: no course without both). */
export function landHasCourse(g: RealmGrid): boolean {
  let start = false;
  let finish = false;
  for (const k of g.palette) {
    const m = courseMarkOfKind(k);
    if (m === 'start') start = true;
    else if (m === 'finish') finish = true;
  }
  return start && finish;
}

export interface CourseRun {
  phase: 'idle' | 'running';
  /** Game clock (ms) at the start. */
  startMs: number;
  /** The stand cell on the start banner. */
  start: RealmCell | null;
  /** The stand cell on the last checkpoint passed (null = none yet: a miss goes back to the start). */
  check: RealmCell | null;
  /** Keys of the checkpoints passed this run (each counts once). */
  checks: string[];
  misses: number;
  /** The key of the marker stand cell the body is on now (an arrival fires once, standing still fires nothing). */
  on: string | null;
}

export type CourseEvent =
  | { kind: 'start'; at: RealmCell }
  | { kind: 'restart'; at: RealmCell }
  | { kind: 'check'; at: RealmCell; n: number }
  | { kind: 'finish'; at: RealmCell; ms: number; checks: number; misses: number; start: RealmCell }
  | { kind: 'miss'; to: RealmCell; misses: number }
  | { kind: 'quit'; why: 'far' | 'time' | 'gone' };

const key = (c: RealmCell): string => `${c.x},${c.y},${c.z}`;
const cell = (c: RealmCell): RealmCell => ({ x: c.x, y: c.y, z: c.z });

export function courseIdle(): CourseRun {
  return { phase: 'idle', startMs: 0, start: null, check: null, checks: [], misses: 0, on: null };
}

/** Ends a run where the body stands: the marker under it counts as seen, so standing on a banner starts nothing until you step on one again. */
export function courseStop(run: CourseRun): CourseRun {
  return { ...courseIdle(), on: run.on };
}

/** Run time (ms) so far, 0 when idle. */
export function courseElapsed(run: CourseRun, nowMs: number): number {
  return run.phase === 'running' ? Math.max(0, nowMs - run.startMs) : 0;
}

/** "0:42.3" (m:ss.t). */
export function courseTime(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 100));
  const m = Math.floor(t / 600);
  const s = Math.floor((t % 600) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${t % 10}`;
}

/** The better of an old best and a new time (null = none yet). */
export function courseBest(old: number | null, ms: number): number {
  return old === null ? ms : Math.min(old, ms);
}

/** A course's name for the best time: its start and its finish (a moved banner or bell = a new course). */
export function courseSig(start: RealmCell, finish: RealmCell): string {
  return `${key(start)}>${key(finish)}`;
}

/**
 * One frame of a course run. `stand` = the body's stand cell, `grounded` = feet on a block (no event while in the air).
 * Events fire on ARRIVAL at a marker (standing on it fires once); a miss puts `on` onto the checkpoint, so landing there fires nothing.
 */
export function stepCourse(run: CourseRun, g: RealmGrid, stand: RealmCell, grounded: boolean, nowMs: number): { run: CourseRun; event: CourseEvent | null } {
  if (!LAND_COURSE_ENABLED) return { run: run.phase === 'idle' ? run : courseIdle(), event: null };
  if (run.phase === 'running') {
    if (nowMs - run.startMs > COURSE_MAX_MS) return { run: courseStop(run), event: { kind: 'quit', why: 'time' } };
    const base = run.check ?? run.start!;
    if (Math.hypot(stand.x - base.x, stand.z - base.z) > COURSE_LEAVE_DIST) return { run: courseIdle(), event: { kind: 'quit', why: 'far' } };
  }
  if (!grounded) return { run, event: null };
  const mark = courseMarkUnder(g, stand);
  const k = mark ? key(stand) : null;
  if (run.phase === 'running') {
    const base = run.check ?? run.start!;
    if (stand.y <= base.y - COURSE_MISS_DROP) {
      // A miss: back onto the last checkpoint (or the start). Broken meanwhile = the run ends.
      const baseMark = courseMarkUnder(g, base);
      if (!baseMark || baseMark === 'finish' || !standable(g, base.x, base.y, base.z)) return { run: courseIdle(), event: { kind: 'quit', why: 'gone' } };
      const misses = run.misses + 1;
      return { run: { ...run, misses, on: key(base) }, event: { kind: 'miss', to: cell(base), misses } };
    }
  }
  if (k === run.on) return { run, event: null };
  const arrived = { ...run, on: k };
  if (mark === 'start') {
    const next: CourseRun = { phase: 'running', startMs: nowMs, start: cell(stand), check: null, checks: [], misses: 0, on: k };
    return { run: next, event: { kind: run.phase === 'running' ? 'restart' : 'start', at: cell(stand) } };
  }
  if (run.phase !== 'running') return { run: arrived, event: null };
  if (mark === 'check' && k && !run.checks.includes(k)) {
    const checks = [...run.checks, k];
    return { run: { ...arrived, check: cell(stand), checks }, event: { kind: 'check', at: cell(stand), n: checks.length } };
  }
  if (mark === 'check' && k) return { run: { ...arrived, check: cell(stand) }, event: null }; // an old checkpoint again: it is the base now
  if (mark === 'finish') {
    const ev: CourseEvent = { kind: 'finish', at: cell(stand), ms: nowMs - run.startMs, checks: run.checks.length, misses: run.misses, start: cell(run.start!) };
    return { run: { ...courseIdle(), on: k }, event: ev };
  }
  return { run: arrived, event: null };
}
