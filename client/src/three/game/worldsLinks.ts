// OWN WORLDS (vault 'Eigen werelden en wereldslot'): how the Travel map card and the land's corner button reach the Worlds panel
// (worldsPanel3d.ts), which main.ts makes last. Null until then; no rules here.
export interface WorldsLinks {
  /** The button shows: the worlds are on and their staged step is open. */
  shown(): boolean;
  /** The name of the wild or kept world the avatar stands in (null = at home or elsewhere). */
  hereName(): string | null;
  /** The player entered or left a land: read hereName again. */
  look(): void;
  open(): void;
  /** Frawg's tour: to the wild world you have, else to a new one (never in place of another). False = the worlds are off. */
  goWild(): boolean;
  /** The lock was just placed: ask for the name of this world. */
  nameNew(id: number): void;
}

/** True while the avatar stands in a wild or kept world (not at home): the home land's cards wait. Set by runs3d.ts as a land is entered or left. */
let inOther = false;
export const setOtherWorld = (on: boolean): void => void (inOther = on);
export const inOtherWorld = (): boolean => inOther;

let links: WorldsLinks | null = null;
export const bindWorlds = (l: WorldsLinks): void => void (links = l);
export const worldsLinks = (): WorldsLinks | null => links;
