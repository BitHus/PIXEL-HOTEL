// Two small guards of the fishing line (lakePlay3d.ts).

/** Escape with nothing open runs `stop`. What was open is asked before any other listener closes it, so one press never does both. */
export function onFreeEscape(win: Pick<Window, 'addEventListener'>, free: () => boolean, stop: () => void): void {
  let was = true;
  win.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') was = free();
  }, true);
  win.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && was && !e.defaultPrevented) stop();
  });
}

/** 1 JAN: a cast asked for while the next one is still locked (right after a too early pull) is kept and goes the moment it may; the last one
 *  asked counts. `ready` = may a cast go now. */
export function createNextCast(ready: () => boolean) {
  let next: (() => void) | null = null;
  return {
    /** True = cast now. False = `go` runs when the lock is over. */
    now(go: () => void): boolean {
      next = ready() ? null : go;
      return next === null;
    },
    drop(): void {
      next = null;
    },
    frame(): void {
      if (!next || !ready()) return;
      const go = next;
      next = null;
      go();
    },
  };
}

/** One question to the GameAPI at a time. A failed one frees the way for the next; after `clear` a late answer counts for nothing. */
export function createOneAtATime() {
  let now: object | null = null;
  return {
    get busy(): boolean {
      return now !== null;
    },
    clear(): void {
      now = null;
    },
    run<T>(ask: () => Promise<T>, done: (answer: T) => void): void {
      const my = (now = {});
      const free = (): boolean => {
        if (now !== my) return false;
        now = null;
        return true;
      };
      void ask().then(
        (answer) => {
          if (free()) done(answer);
        },
        (err: unknown) => {
          free();
          console.error(err);
        },
      );
    },
  };
}
