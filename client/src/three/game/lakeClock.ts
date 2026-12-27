/** Lake durations use the same wall clock as the rules, even across device sleep. */
export function createLakeClock() {
  let readAt = 0;
  let spotsEnd = Infinity;
  return {
    read(endsInMs: number | undefined): void {
      readAt = Date.now();
      spotsEnd = endsInMs === undefined ? Infinity : readAt + endsInMs + 50;
    },
    regrowLeft(regrowInMs: number | null): number | null {
      if (regrowInMs === null) return null;
      const left = readAt + regrowInMs - Date.now();
      return left > 0 ? left : null;
    },
    /** Request just one refresh while waiting for the new lake view. */
    spotsDue(): boolean {
      if (Date.now() <= spotsEnd) return false;
      spotsEnd = Infinity;
      return true;
    },
  };
}
