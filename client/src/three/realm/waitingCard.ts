// FARM 1 JAN: after a harvest one offer at a time. The stove card waits while the harvest goes on and while "Replant" is offered;
// it shows once the way has been clear for a moment. Pure: the clock and the card are passed in.
export function waitingCard(now: () => number, settleMs: number) {
  let show: (() => void) | null = null;
  let clearSince: number | null = null;
  return {
    offer(next: () => void): void {
      show = next;
      clearSince = null;
    },
    drop(): void {
      show = null;
    },
    /** Each frame. `blocked` is only asked while a card waits. */
    tick(blocked: () => boolean): void {
      if (!show) return;
      if (blocked()) clearSince = null;
      else if (clearSince === null) clearSince = now();
      else if (now() - clearSince >= settleMs) {
        const run = show;
        show = null;
        run();
      }
    },
  };
}
