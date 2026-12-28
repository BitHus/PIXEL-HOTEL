// CALM SCREEN (play test 28 Dec): a seller's name plate lay over somebody's speech bubble. The town's bubbles say here how many show now;
// the sellers' plates wait while one does (one text at a time). A store of its own: the plates load with the game, the town does not.
let shown = 0;
export const bubbleUp = (): boolean => shown > 0;
export function setBubblesUp(n: number): void {
  shown = n;
}
