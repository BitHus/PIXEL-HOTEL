// PURE (voiceLimiter.test.ts): how many sound cues may ring at once (CPU and ear budget), and a per-cue minimum gap (no machine-gun).
// Time is passed in (ms). A cue holds one voice for its whole length; ambient one-shots (crackle, birds, wind) may only use the voices
// above the reserve, so a game event (a pour, a coin, a click) always finds a free voice.
import type { CuePart } from './cues3d.ts';

/** At most this many 3D sound cues ring at the same time (plus the two looping noise beds of the tavern murmur). */
export const MAX_VOICES = 12;
/** Voices kept free for game events: ambient one-shots start only while fewer than MAX_VOICES - AMBIENT_RESERVE ring. */
export const AMBIENT_RESERVE = 4;

export type VoicePriority = 'event' | 'ambient';

export interface StartOpts {
  /** Throttle key (a cue name); with gapMs a second start inside the gap is refused. */
  key?: string;
  gapMs?: number;
  priority?: VoicePriority;
}

export class VoiceLimiter {
  private ends: number[] = [];
  private readonly last = new Map<string, number>();

  constructor(
    readonly max = MAX_VOICES,
    readonly reserve = AMBIENT_RESERVE,
  ) {}

  /** Voices ringing at `nowMs`. */
  active(nowMs: number): number {
    this.ends = this.ends.filter((e) => e > nowMs);
    return this.ends.length;
  }

  /** True (and the voice is taken for `durMs`) when the cue may start now. */
  tryStart(nowMs: number, durMs: number, opts: StartOpts = {}): boolean {
    const { key, gapMs = 0, priority = 'event' } = opts;
    if (key !== undefined && nowMs - (this.last.get(key) ?? -1e12) < gapMs) return false;
    const cap = priority === 'ambient' ? this.max - this.reserve : this.max;
    if (this.active(nowMs) >= cap) return false;
    this.ends.push(nowMs + Math.max(1, durMs));
    if (key !== undefined) this.last.set(key, nowMs);
    return true;
  }
}

/** The length of a cue in ms: the latest end of its parts (start offset `at` or a tone's delay, plus its length). */
export function cueMs(parts: readonly CuePart[]): number {
  let end = 0;
  for (const p of parts) {
    const delay = (p.at ?? 0) + (p.t === 'tone' ? (p.delay ?? 0) : 0);
    end = Math.max(end, delay + p.s);
  }
  return Math.round(end * 1000);
}
