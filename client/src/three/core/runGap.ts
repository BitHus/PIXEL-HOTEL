/** The real time (ms) one frame feeds a run, cut to `max`. Time in a hidden tab never counts: call back() when the page shows again. */
export class RunGap {
  private last: number | null = null;
  constructor(private readonly max: number) {}

  next(now: number, frameMs: number): number {
    const gap = this.last === null ? frameMs : Math.min(this.max, now - this.last);
    this.last = now;
    return gap;
  }

  /** A new run: the first frame counts its own time. */
  reset(): void {
    this.last = null;
  }

  back(now: number): void {
    if (this.last !== null) this.last = now;
  }
}
