// RB6 DOWSING LANTERN (docs/RESEARCH-RARE-BLOCKS-19DEC.md item 13, shared/src/dowsing.ts): how far it feels and how it brightens.

/** The bag item that dowses (made at the carpentry bench from 3 crystal + 1 lantern block; it is never used up). */
export const DOWSE_ITEM = 'dowsing_lantern';
/** The mine: the lantern starts to glow this many blocks from an unbroken rare node (crystal, gold vein, diamond). */
export const DOWSE_MINE_BLOCKS = 9;
/** The land: it starts to glow this many cells from a wild rock that can hold a hidden scarce agent (live cinder, gilt). */
export const DOWSE_LAND_CELLS = 6;
/** The glow below this counts as dark (the HUD lantern shows unlit; the strength is 1 - distance / reach, eased). */
export const DOWSE_MIN_GLOW = 0.05;
/** How often the client asks again (ms): the land scan is a few thousand cell reads. */
export const DOWSE_EVERY_MS = 350;
