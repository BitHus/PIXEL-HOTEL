// VOXEL PROTOTYPE: what a tap does and the block changes (pure, plain data; the prototype keeps no save).
import { type Cell, inReach } from './path.ts';
import { AIR, DROPS, HITS, LAVA, type BlockId, type Realm, solid } from './world.ts';

export interface Hit extends Cell {
  /** The face normal the ray entered through. */
  n: readonly [number, number, number];
}

export type Intent = 'punch' | 'place' | 'walk';

/**
 * Fist: a block in reach is punched, EXCEPT the floor you walk on more than one cell away (a top face at your feet level): that walks,
 * so short walks still work. A block tool: a face in reach builds on it. Anything else walks.
 */
export function intentOf(feet: Cell, hit: Hit, tool: 'fist' | BlockId): Intent {
  if (!inReach(feet, hit)) return 'walk';
  if (tool !== 'fist') return 'place';
  const floor = hit.n[1] === 1 && hit.y === feet.y - 1;
  if (floor && Math.max(Math.abs(hit.x - feet.x), Math.abs(hit.z - feet.z)) > 1) return 'walk';
  return 'punch';
}

/** The cell a block placed on this face fills. */
export function placeCell(hit: Hit): Cell {
  return { x: hit.x + hit.n[0], y: hit.y + hit.n[1], z: hit.z + hit.n[2] };
}

/** Why a block cannot go into `c` (null = it can): off the realm, not empty (lava may be filled), or where the avatar stands. */
export function placeProblem(r: Realm, c: Cell, body: readonly Cell[]): 'outside' | 'taken' | 'avatar' | null {
  if (!r.inside(c.x, c.y, c.z)) return 'outside';
  const id = r.get(c.x, c.y, c.z);
  if (id !== AIR && id !== LAVA) return 'taken';
  for (const b of body) if (b.x === c.x && b.z === c.z && (c.y === b.y || c.y === b.y + 1)) return 'avatar';
  return null;
}

/** One punch on block b after `done` earlier hits: the new hit count, and the drop when it broke (the block is gone then). */
export function punch(r: Realm, b: Cell, done: number): { hits: number; broke: boolean; drop: BlockId | null } | null {
  const id = r.get(b.x, b.y, b.z) as BlockId;
  if (!solid(id) || b.y === 0) return null;
  const hits = done + 1;
  if (hits < HITS[id]) return { hits, broke: false, drop: null };
  r.set(b.x, b.y, b.z, AIR);
  return { hits, broke: true, drop: DROPS[id] };
}
