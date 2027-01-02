// THE CRYPT'S MADE PIECES COME LATER THAN YOU (2 Jan): the furniture and the walls are two files. The floor stands with plain shapes until
// then, and is drawn again ONCE, when both have come in or failed (before: once for each, two stutters while you walk).
export interface LateKit {
  /** Fetches the file; never throws (a failed one is simply not in). */
  load(): Promise<void>;
  isIn(): boolean;
}

/** Call the result at each way in, before the floor is drawn. Only the last way in redraws. */
export function createLateKits(kits: readonly LateKit[]): (redraw: () => void) => void {
  let asked = 0;
  return (redraw) => {
    const mine = ++asked;
    const late = kits.filter((k) => !k.isIn());
    if (late.length === 0) return;
    void Promise.all(late.map((k) => k.load())).then(() => {
      if (mine === asked && late.some((k) => k.isIn())) redraw();
    });
  };
}
