// D9 FURNITURE THAT DOES THINGS (IDEAS E1 / D11): which placed pieces answer a tap with a small look + sound. ONE data table
// (shared/data/interactiveFurniture.json, one line per furniture id): add a piece there and give it an act. The client plays it
// (client/src/three/room/interactive3d.ts). Look only: no gold, gems or items, nothing saved (a drawn curtain or a snuffed lamp resets).
// A piece WITH a `use` (clock, music box, fireplace) keeps its use; the act plays on top of the use's answer.

import table from '../data/interactiveFurniture.json';

/** door: a front door swings open and shut; curtain: drawn / opened (stays until tapped again); light / snuff: a look-only on and off of
 * its flame; chime: the clock strikes the hour; lid: the lid lifts while the tune plays; chest: the lid lifts with a glint; chomp: the
 * lid snaps shut; flare: the fire flares with embers; book: one book slides out and back; squish (MI-9 plush slime): it squashes flat and
 * springs back; rattle (MI-9 Rattles the plush skeleton): it shakes and its bones rattle;
 * work (24 Dec): a workstation does its work for a moment (the pump pumps, the hammer hits, the cleaver chops). */
export type InteractiveAct = 'door' | 'curtain' | 'light' | 'snuff' | 'chime' | 'lid' | 'chest' | 'chomp' | 'flare' | 'book' | 'squish' | 'rattle' | 'work';

export const INTERACTIVE_ACTS: readonly InteractiveAct[] = ['door', 'curtain', 'light', 'snuff', 'chime', 'lid', 'chest', 'chomp', 'flare', 'book', 'squish', 'rattle', 'work'];

export interface InteractivePiece {
  id: string;
  act: InteractiveAct;
}

export const INTERACTIVE_FURNITURE = table as InteractivePiece[];

const ACT_BY_ID = new Map(INTERACTIVE_FURNITURE.map((p) => [p.id, p.act]));

/** The act of a furniture type, or null when a tap on it does nothing of this kind. */
export function interactiveAct(typeId: string): InteractiveAct | null {
  return ACT_BY_ID.get(typeId) ?? null;
}
