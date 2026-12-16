const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** Compare against the floor record before the third light updated it. */
export function wispResult(elapsedMs: number, previousBestMs: number | undefined): string {
  const time = seconds(elapsedMs);
  if (previousBestMs === undefined) return `Wisps 3/3 · ${time}`;
  const delta = elapsedMs - previousBestMs;
  if (delta === 0) return `${time} · Tied best`;
  return `${time} · ${seconds(Math.abs(delta))} ${delta < 0 ? 'faster' : 'slower'}`;
}

export function wispFloorNote(floor: number, bestMs: number | undefined): string | null {
  return bestMs === undefined ? null : `Wisps · Floor ${floor} best ${seconds(bestMs)}`;
}
