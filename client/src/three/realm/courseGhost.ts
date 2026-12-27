// PK1 BEST-RUN GHOST (IDEAS J9, RESEARCH-FIVE-9DEC 4): your best run on your land's course plays back as a see-through you, so a course
// has someone to race even when nobody is online. A track = the feet every COURSE_GHOST_STEP_MS. Device memory only (localStorage), never
// the save. No THREE here: plain numbers (tested in courseGhost.test.ts); the doll is drawn by landCourse3d.ts.
import { COURSE_GHOST_STEP_MS, COURSE_MAX_MS } from '@pixel-hotel/shared';

export interface GhostPoint {
  x: number;
  y: number;
  z: number;
}

/** The longest track kept (one sample a step for the longest run). */
export const GHOST_MAX_POINTS = Math.ceil(COURSE_MAX_MS / COURSE_GHOST_STEP_MS) + 1;
/** The device memory key: a short list, one best per course (its sig: world, start and finish). */
export const COURSE_BEST_KEY = 'ph3d:landCourseBest';

/** Records feet positions at a fixed step from the run's start time. */
export class GhostRecorder {
  readonly points: GhostPoint[] = [];
  private nextMs = 0;

  constructor(private readonly startMs: number) {}

  /** Feed the feet each frame; a sample is kept every step (a long frame repeats the point so time stays true). */
  feed(nowMs: number, p: GhostPoint): void {
    const t = nowMs - this.startMs;
    while (t >= this.nextMs && this.points.length < GHOST_MAX_POINTS) {
      this.points.push({ x: p.x, y: p.y, z: p.z });
      this.nextMs += COURSE_GHOST_STEP_MS;
    }
  }
}

/** The ghost's spot `ms` after the start (linear between samples; past the end it stays at the last point; null = empty track). */
export function ghostAt(track: readonly GhostPoint[], ms: number): GhostPoint | null {
  if (track.length === 0) return null;
  const f = Math.max(0, ms) / COURSE_GHOST_STEP_MS;
  const i = Math.floor(f);
  if (i >= track.length - 1) return track[track.length - 1]!;
  const a = track[i]!;
  const b = track[i + 1]!;
  const u = f - i;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
}

/** The facing (yaw, radians, +z = 0) of the ghost at `ms` (from its next step), or null when standing still. */
export function ghostYaw(track: readonly GhostPoint[], ms: number): number | null {
  const a = ghostAt(track, ms);
  const b = ghostAt(track, ms + COURSE_GHOST_STEP_MS);
  if (!a || !b) return null;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  return Math.hypot(dx, dz) < 1e-3 ? null : Math.atan2(dx, dz);
}

export interface CourseBestRecord {
  sig: string;
  ms: number;
  track: GhostPoint[];
}

/** The bests kept, the newest first, and the room they may take together (characters): the same browser memory holds the game's save. */
export const COURSE_BESTS_MAX = 12;
export const COURSE_BESTS_CHARS = 120_000;
/** The start of every sig in this world (0 = home). */
export const courseWorld = (world: number): string => `w${world}:`;

/** This course's new best goes first; the oldest go when the list is full. */
export function putBest(list: readonly CourseBestRecord[], r: CourseBestRecord): CourseBestRecord[] {
  return [r, ...list.filter((x) => x.sig !== r.sig)].slice(0, COURSE_BESTS_MAX);
}

export function encodeBests(list: readonly CourseBestRecord[]): string {
  const out: string[] = [];
  let room = COURSE_BESTS_CHARS;
  for (const r of list) {
    const s = encodeBest(r);
    room -= s.length;
    if (room < 0 && out.length > 0) break;
    out.push(s);
  }
  return `{"v":2,"list":[${out.join(',')}]}`;
}

/** Reads the list; a memory from before it (27 Dec: one record without a world) becomes a course at home. */
export function decodeBests(raw: string | null): CourseBestRecord[] {
  if (!raw) return [];
  try {
    const o = JSON.parse(raw) as { v?: unknown; list?: unknown } | null;
    if (o?.v === 2) return Array.isArray(o.list) ? o.list.flatMap((x) => decodeBest(JSON.stringify(x)) ?? []) : [];
  } catch {
    return [];
  }
  const old = decodeBest(raw);
  return old ? [{ ...old, sig: courseWorld(0) + old.sig }] : [];
}

/** One record: whole hundredths in one flat list (small, and a broken entry reads as none). */
export function encodeBest(r: CourseBestRecord): string {
  const flat: number[] = [];
  for (const p of r.track.slice(0, GHOST_MAX_POINTS)) flat.push(Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.z * 100));
  return JSON.stringify({ v: 1, sig: r.sig, ms: Math.round(r.ms), t: flat });
}

export function decodeBest(raw: string | null): CourseBestRecord | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as { v?: unknown; sig?: unknown; ms?: unknown; t?: unknown };
    if (o.v !== 1 || typeof o.sig !== 'string' || typeof o.ms !== 'number' || !(o.ms > 0) || !Array.isArray(o.t) || o.t.length % 3 !== 0) return null;
    const track: GhostPoint[] = [];
    for (let i = 0; i < o.t.length; i += 3) {
      const [x, y, z] = [o.t[i], o.t[i + 1], o.t[i + 2]];
      if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number') return null;
      track.push({ x: x / 100, y: y / 100, z: z / 100 });
    }
    return { sig: o.sig, ms: o.ms, track };
  } catch {
    return null;
  }
}
