// DOLLS BUILT A FEW AT A TIME: a square full of people or a party at the tavern door never builds all its dolls in one frame. Each waits its
// turn; a frame spends BUILD_MS on them and always finishes at least one.
const BUILD_MS = 4;
const waiting: (() => void)[] = [];
let running = false;

/** Runs `build` in one of the next frames (at once where there are no frames: tests, tools). Gives back how to call it off. */
export function buildSoon(build: () => void): () => void {
  if (typeof requestAnimationFrame === 'undefined') {
    build();
    return () => {};
  }
  waiting.push(build);
  if (!running) {
    running = true;
    requestAnimationFrame(turn);
  }
  return () => {
    const i = waiting.indexOf(build);
    if (i >= 0) waiting.splice(i, 1);
  };
}

function turn(): void {
  const end = performance.now() + BUILD_MS;
  do {
    try {
      waiting.shift()?.();
    } catch (e) {
      console.warn('[3D avatar] a doll could not be built', e); // one bad doll never stops the others
    }
  } while (waiting.length > 0 && performance.now() < end);
  if (waiting.length > 0) requestAnimationFrame(turn);
  else running = false;
}
