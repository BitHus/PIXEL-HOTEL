// A drawn close look that fills the whole screen (the tap on a phone): the world behind it need not be drawn meanwhile (core/frameLoop3d.ts).
let covered = false;
export const setWorldCovered = (on: boolean): void => void (covered = on);
export const worldCovered = (): boolean => covered;
