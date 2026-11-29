// J5 cave types of the dig mine (docs/PLAN-OB-REWORK.md 3.2). Data: shared/data/mineCaves.json. Pure helpers.
// A cave type sets a chamber's size range (blocks), how open it starts (fill), extra veins in its walls (blockMix: kind -> veins),
// its mobs and cave-in tiles (min..max), and a light hint for the client (no rule reads light).

import caveData from '../../data/mineCaves.json';
import type { EnemyKind } from '../config.ts';
import type { MineBlockId } from './mineBlocks.ts';

export type CaveLight = 'dark' | 'dim' | 'normal' | 'glow';

export interface MineCaveType {
  id: string;
  name: string;
  minDepth: number;
  /** Pick weight among the caves of a depth; 0 = never picked (the entry cave is always the spawn cave). */
  weight: number;
  /** Chamber width range in blocks (the height is about three quarters of it). */
  size: [number, number];
  /** Chance a cell inside the chamber's oval starts open (default DIG_CAVE_FILL). */
  fill?: number;
  blockMix: Partial<Record<MineBlockId, number>>;
  mobs: [number, number];
  /** The mob kinds (default MINE_ENEMIES). */
  mobKinds?: EnemyKind[];
  caveins: [number, number];
  light: CaveLight;
}

export const MINE_CAVES = caveData as MineCaveType[];
export const ENTRY_CAVE = MINE_CAVES.find((c) => c.id === 'entry')!;

export function getMineCave(id: string): MineCaveType {
  const c = MINE_CAVES.find((x) => x.id === id);
  if (!c) throw new Error(`unknown mine cave ${id}`);
  return c;
}

/** The cave types that can be rolled at a depth (weight above 0, from their minDepth). */
export function caveTypesAt(depth: number): MineCaveType[] {
  return MINE_CAVES.filter((c) => c.weight > 0 && depth >= c.minDepth);
}
