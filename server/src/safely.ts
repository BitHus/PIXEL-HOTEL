// D5 (audit 27 Dec): work that runs outside a request (timers, a socket that closes) must never end the server for everyone: a locked
// database or a full disk throws there and nothing catches it. Logs the name of the step and the error code only.

import { noteDbFailure } from './dbFailures.ts';

export function safely(name: string, fn: () => void): void {
  try {
    fn();
  } catch (e) {
    noteDbFailure(e);
    const code = (e as { code?: unknown } | null)?.code;
    console.error('step failed', name, typeof code === 'string' ? code : e instanceof Error ? e.name : 'unknown');
  }
}
