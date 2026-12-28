// Sliding-window rate limiter. Time is passed in (tests drive it). A hit is counted only when allowed.
// OPEN PUBLIC USE (7 Dec): the key map is capped (maxKeys); a flood of new keys first triggers a sweep and is then refused, so memory
// on the small VPS cannot grow without bound between the minute sweeps.

/** Keys one limiter keeps at most (each holds at most `max` numbers). */
export const RATE_KEYS_MAX = 50_000;

export class RateLimiter {
  private readonly hits = new Map<string, number[]>();
  constructor(
    readonly max: number,
    readonly windowMs: number,
    readonly maxKeys: number = RATE_KEYS_MAX,
  ) {}

  /** True and counts the hit if the key is under its limit; false (not counted) otherwise. */
  take(key: string, now: number): boolean {
    if (!this.hits.has(key) && this.hits.size >= this.maxKeys) {
      this.sweep(now);
      if (this.hits.size >= this.maxKeys) return false;
    }
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }

  /** Takes back one hit counted at `at` (a place kept before slow work that then failed). */
  giveBack(key: string, at: number): void {
    const hits = this.hits.get(key);
    const i = hits?.lastIndexOf(at) ?? -1;
    if (i >= 0) hits!.splice(i, 1);
  }

  /** True when the key is at its limit right now (nothing is counted). */
  blocked(key: string, now: number): boolean {
    return (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs).length >= this.max;
  }

  /** How long (ms) until the key may go again; 0 = now (nothing is counted). */
  waitMs(key: string, now: number): number {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    return recent.length < this.max ? 0 : recent[recent.length - this.max]! + this.windowMs - now;
  }

  /** Forgets keys with no recent hit (call now and then). */
  sweep(now: number): void {
    for (const [k, v] of this.hits) if (v.every((t) => now - t >= this.windowMs)) this.hits.delete(k);
  }

  get keys(): number {
    return this.hits.size;
  }
}
