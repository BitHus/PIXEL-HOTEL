// C3 CALM SCREEN (22 Dec): toasts and cards of the crypt wait while a fight is on (fightCam.ts fightOn); nothing slides over it. After the
// last foe the screen stays empty CALM_MS more, then the waiting ones come one by one, SPACE_MS apart, so each can be read. A message that
// waited longer than its own time says nothing useful any more and is dropped. Pure: the clock (ms) is passed in.
export const CALM_MS = 700;
export const SPACE_MS = 2200;
/** At most this many wait; the oldest goes first. */
export const GATE_MAX = 4;
export const WAIT_MAX_MS = 25_000;

interface Waiting {
  run: () => void;
  until: number;
}

export class PopupGate {
  private readonly queue: Waiting[] = [];
  /** Calm from this time on (Infinity while a fight is on). */
  private calmAt = -Infinity;
  private nextAt = -Infinity;

  /** True when nothing may show now. */
  busy(now: number): boolean {
    return now < this.calmAt;
  }

  get waiting(): number {
    return this.queue.length;
  }

  /** Shows it now when the screen is calm, else it waits (at most `waitMs`). */
  say(run: () => void, now: number, waitMs = WAIT_MAX_MS): void {
    if (!this.busy(now) && this.queue.length === 0) {
      this.nextAt = now + SPACE_MS;
      run();
      return;
    }
    this.later(run, now, waitMs);
  }

  /** Always in the row: several lines said at the same moment (the first words of a run) come one by one, none wipes the one before. */
  later(run: () => void, now: number, waitMs = WAIT_MAX_MS): void {
    this.queue.push({ run, until: now + waitMs });
    if (this.queue.length > GATE_MAX) this.queue.shift();
  }

  /** Every frame. */
  update(now: number, fight: boolean): void {
    if (fight) this.calmAt = Infinity;
    else if (this.calmAt === Infinity) this.calmAt = now + CALM_MS;
    if (this.busy(now) || now < this.nextAt) return;
    while (this.queue.length > 0) {
      const w = this.queue.shift()!;
      if (now > w.until) continue;
      this.nextAt = now + SPACE_MS;
      w.run();
      return;
    }
  }

  clear(): void {
    this.queue.length = 0;
    this.calmAt = -Infinity;
    this.nextAt = -Infinity;
  }
}
