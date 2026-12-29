// Did the database refuse a write lately (a full or broken disk, a lock that stays)? /api/health says it in one word; the error itself
// stays in the log. One count for the process: requests (http.ts) and timers (safely.ts) both note here.

/** A failed write counts this long; the sweep writes something every time, so a disk that stays broken keeps counting. */
export const DB_FAILURE_RECENT_MS = 15 * 60_000;

let failures: { code: string; at: number }[] = [];

/** Notes `e` when it is SQLite saying the storage does not work. A refused row (constraint) or a bad query is not. */
export function noteDbFailure(e: unknown, at: number = Date.now()): void {
  const code = (e as { code?: unknown } | null)?.code;
  if (typeof code !== 'string' || !/^SQLITE_(FULL|IOERR|READONLY|CORRUPT|CANTOPEN|NOTADB|BUSY|LOCKED)/.test(code)) return;
  failures = [...failures.slice(-99), { code, at }];
}

/** The failures of the last 15 minutes (at most 100). */
export function recentDbFailures(now: number = Date.now()): readonly { code: string; at: number }[] {
  return failures.filter((f) => now - f.at < DB_FAILURE_RECENT_MS);
}

/** Tests only. */
export const forgetDbFailures = (): void => void (failures = []);
