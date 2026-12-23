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
  /** The lock was just placed: ask for the name of this world. */
  nameNew(id: number): void;
}

let links: WorldsLinks | null = null;
export const bindWorlds = (l: WorldsLinks): void => void (links = l);
export const worldsLinks = (): WorldsLinks | null => links;
