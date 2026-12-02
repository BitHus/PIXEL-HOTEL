// 2.1 STEP TIMINGS (DP17): how long into a session each first-steps guide step ticked, and the first pour. A debug aid for the tester and
// the owner (is the start too slow?): a device key (not the save), shown in Menu > Settings > Debug. The logger is pure (time is passed in).
import type { SaveStorage } from '../../api/saveStorage.ts';

export const STEP_TIMINGS_KEY = 'stepTimings';

export interface TimingsData {
  /** Guide step id -> ms since the session start. First tick only. */
  steps: Record<string, number>;
  /** ms since the session start of the first poured mug, or null. */
  pour: number | null;
}

export const emptyTimings = (): TimingsData => ({ steps: {}, pour: null });

export function parseTimings(text: string | null): TimingsData {
  if (!text) return emptyTimings();
  try {
    const raw = JSON.parse(text) as Partial<TimingsData>;
    const steps: Record<string, number> = {};
    if (raw.steps && typeof raw.steps === 'object') for (const [k, v] of Object.entries(raw.steps)) if (typeof v === 'number' && Number.isFinite(v) && v >= 0) steps[k] = v;
    const pour = typeof raw.pour === 'number' && Number.isFinite(raw.pour) && raw.pour >= 0 ? raw.pour : null;
    return { steps, pour };
  } catch {
    return emptyTimings();
  }
}

/** The records of ONE session. `startMs` and every `nowMs` come from the same clock (the caller's). */
export class StepTimings {
  data: TimingsData = emptyTimings();
  constructor(private readonly startMs: number) {}

  /** A step ticked: kept if it is the first time. True = new. */
  step(id: string, nowMs: number): boolean {
    if (id in this.data.steps) return false;
    this.data.steps[id] = Math.max(0, Math.round(nowMs - this.startMs));
    return true;
  }
  /** Steps that are in `after` but not in `before` (done lists) are recorded. True = something new. */
  diff(before: readonly string[], after: readonly string[], nowMs: number): boolean {
    let any = false;
    for (const id of after) if (!before.includes(id) && this.step(id, nowMs)) any = true;
    return any;
  }
  /** The first poured mug. True = new. */
  pourDone(nowMs: number): boolean {
    if (this.data.pour !== null) return false;
    this.data.pour = Math.max(0, Math.round(nowMs - this.startMs));
    return true;
  }
  /** Lines for the debug list, in time order: "1:05  walk". */
  lines(): string[] {
    const rows: { ms: number; label: string }[] = Object.entries(this.data.steps).map(([id, ms]) => ({ ms, label: id }));
    if (this.data.pour !== null) rows.push({ ms: this.data.pour, label: 'first pour' });
    rows.sort((a, b) => a.ms - b.ms);
    return rows.map((r) => `${fmtMs(r.ms)}  ${r.label}`);
  }
}

export function fmtMs(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ---------- The one session logger of the page ----------
let session: StepTimings | null = null;
let store: SaveStorage | null = null;

/** Called once from main: starts the session clock (`nowMs` = performance.now()) and picks the device storage. */
export function startStepTimings(storage: SaveStorage, nowMs: number): void {
  store = storage;
  session = new StepTimings(nowMs);
}
const persist = (): void => {
  if (session && store) store.set(STEP_TIMINGS_KEY, JSON.stringify(session.data));
};
export function recordGuideSteps(before: readonly string[], after: readonly string[]): void {
  if (session?.diff(before, after, performance.now())) persist();
}
export function recordFirstPour(): void {
  if (session?.pourDone(performance.now())) persist();
}
/** The text for the Debug row: this session, else the last stored one. */
export function timingsText(): string {
  const mine = session?.lines() ?? [];
  if (mine.length > 0) return mine.join('\n');
  const last = new StepTimings(0);
  last.data = store ? parseTimings(store.get(STEP_TIMINGS_KEY)) : emptyTimings();
  const l = last.lines();
  return l.length > 0 ? `Last session:\n${l.join('\n')}` : 'Nothing recorded yet.';
}
