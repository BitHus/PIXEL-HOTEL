// AD4 NO SILENT CRASH (audit 9 Dec): the pure part of the crash guard (core/crashGuard3d.ts). Which errors are worth the calm Reload
// card, the short in-memory list of the last errors (never sent anywhere: privacy rule; Settings 'Copy a problem report' copies it),
// and the frame-loop rule (one bad frame is noted, a frame that keeps failing means a frozen game).

/** How many errors the problem report keeps (newest last). */
export const CRASH_LOG_MAX = 20;
/** Frames in a row that must throw before the frame loop counts as broken (one odd frame is only noted). */
export const CRASH_FRAMES_IN_A_ROW = 3;
/** The longest message kept per error (the report stays short). */
const MESSAGE_MAX = 300;

export interface CrashEntry {
  /** ms since the page opened (performance.now), whole. */
  at: number;
  where: 'error' | 'promise' | 'frame';
  message: string;
}

/** A short one-line text for any thrown value. */
export function crashMessage(reason: unknown): string {
  let s: string;
  if (reason instanceof Error) s = `${reason.name}: ${reason.message}${reason.stack ? ` | ${reason.stack.split('\n').slice(1, 4).map((l) => l.trim()).join(' | ')}` : ''}`;
  else if (typeof reason === 'string') s = reason;
  else {
    try {
      s = JSON.stringify(reason) ?? String(reason);
    } catch {
      s = String(reason);
    }
  }
  return s.length > MESSAGE_MAX ? `${s.slice(0, MESSAGE_MAX)}...` : s;
}

/**
 * True for errors that never freeze the game and must not raise the card: a browser that blocks sound or a vibration until a tap,
 * an aborted or failed network call (online, cloud save, sounds: each has its own quiet handling), a ResizeObserver loop note,
 * a cross-origin 'Script error.' without details, a failed image / resource load (no error object).
 */
export function isBenignCrash(reason: unknown, message = ''): boolean {
  if (reason === undefined || reason === null) return message === '' || /^Script error\.?$/i.test(message) || /ResizeObserver loop/i.test(message);
  const name = typeof reason === 'object' && reason !== null && 'name' in reason ? String((reason as { name: unknown }).name) : '';
  if (name === 'NotAllowedError' || name === 'AbortError' || name === 'NetworkError' || name === 'NotSupportedError' || name === 'QuotaExceededError') return true;
  const text = reason instanceof Error ? reason.message : typeof reason === 'string' ? reason : message;
  if (/ResizeObserver loop|Failed to fetch|NetworkError|Load failed|WebSocket|play\(\) (request|failed)|The user aborted/i.test(text)) return true;
  // A failed lazy chunk (offline, or a new deploy removed the old file): the next place that needs it says so itself; the game goes on.
  if (/dynamically imported module|Importing a module script failed|error loading dynamically/i.test(text)) return true;
  return false;
}

/** The kept list: adds one entry, drops the oldest past CRASH_LOG_MAX. Returns the same array. */
export function pushCrash(log: CrashEntry[], e: CrashEntry): CrashEntry[] {
  log.push(e);
  while (log.length > CRASH_LOG_MAX) log.shift();
  return log;
}

/** The problem report text the player may copy (nothing is sent by the game). */
export function crashReport(log: readonly CrashEntry[], build: string, agent: string): string {
  const head = [`PocketBarrel problem report`, `build: ${build}`, `browser: ${agent}`, `errors: ${log.length === 0 ? 'none' : log.length}`];
  return [...head, ...log.map((e) => `[${Math.round(e.at / 1000)} s] ${e.where}: ${e.message}`)].join('\n');
}

/** Frame-loop rule: counts frames that threw in a row; true once it reaches CRASH_FRAMES_IN_A_ROW. A good frame resets it. */
export function frameStreak(): { bad(): boolean; good(): void } {
  let n = 0;
  return {
    bad: () => ++n >= CRASH_FRAMES_IN_A_ROW,
    good: () => {
      n = 0;
    },
  };
}
