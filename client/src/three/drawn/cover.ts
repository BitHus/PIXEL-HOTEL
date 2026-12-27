// A drawn close look that fills the whole screen (the tap, the fishing box on a phone): the world behind it need not be drawn meanwhile (core/frameLoop3d.ts).
const over = new Set<string>();
export function setWorldCovered(by: string, on: boolean): void {
  if (on) over.add(by);
  else over.delete(by);
}
export const worldCovered = (): boolean => over.size > 0;
// A side panel fills the screen (core/framePace.ts panelRest, asked by the frame loop): this frame the world behind it is not drawn.
let resting = false;
export const setWorldResting = (on: boolean): void => void (resting = on);
export const worldResting = (): boolean => resting;
