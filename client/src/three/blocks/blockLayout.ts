// 3D blocks: where every block of Room.blocks stands (cell, level in the stack, crack stage) and the change keys that let the
// instanced layer rewrite only the block ids whose instances changed. Pure (no three.js): tested in Node.
import { BLOCK_HEAL_MS, blockList, crackStage, getBlockType, groundLevelAt, stairFacing, type Point, type Room } from '@pixel-hotel/shared';

/** Width of a block (a hair under the cell, so neighbours read as separate blocks). */
export const BLOCK_W = 0.96;
/** Height of one block in world units (1 unit = one 32 px cell). A FULL CUBE (owner 3 Dec: the old 0.6 read as "half blocks" and squashed
 * the square face texture to 62%, so the stone courses looked scrambled). Stacks sit flush (level * BLOCK_H); a stack of 3 is 2.88 units. */
export const BLOCK_H = BLOCK_W;
/** The soil tile's top (plants on soil stand on it). */
export const SOIL_TOP = 0.06;

export interface BlockInstance {
  c: number;
  r: number;
  /** 0 = bottom of the stack. */
  level: number;
  id: string;
  /** 0 (whole) to BLOCK_CRACK_STAGES - 1, from crackStage (it heals by itself after BLOCK_HEAL_MS). */
  crack: number;
  /** STYLE 7: a stairs block (its own stepped mesh) and the side it rises toward (0 north, 1 east, 2 south, 3 west). */
  stairs?: boolean;
  facing?: number;
}

/** Every block of the room with its crack stage at `now`, bottom first per cell. */
export function blockInstances(room: Room, now: number): BlockInstance[] {
  return blockList(room).map(({ c, r, level, block }) => {
    const type = getBlockType(block.id);
    const b: BlockInstance = { c, r, level, id: block.id, crack: crackStage(block, type.hardness, now) };
    return type.shape === 'stairs' ? { ...b, stairs: true, facing: stairFacing(block.facing) } : b;
  });
}

/** STYLE 7: the yaw (radians about +y) that turns the stair mesh (built rising toward -z = north) to its facing. */
export function stairYaw(facing: number | undefined): number {
  return -stairFacing(facing) * (Math.PI / 2);
}

/** STYLE 7 / ST3: the height (world units) of the ground under a room point in world px: block stacks and stair ramps (shared groundLevelAt). */
export function groundY(room: Room, p: Point): number {
  return groundLevelAt(room, p) * BLOCK_H;
}

/** The world-unit y of the bottom of a block at this stack level. */
export function blockY(level: number): number {
  return level * BLOCK_H;
}

/** The top of whatever stands in a cell: the top of its block stack, or the soil (0 when neither: a plant never stands on bare floor). */
export function cellTop(room: Room, c: number, r: number): number {
  const n = room.blocks[`${c},${r}`]?.length ?? 0;
  return n > 0 ? blockY(n) : SOIL_TOP;
}

/**
 * Instances grouped by a key (the LOOK key: blocks that look the same share one instanced mesh), each group with a change key that
 * changes only when one of its instances moved.
 */
export function groupBy<K>(list: readonly BlockInstance[], keyOf: (b: BlockInstance) => K): Map<K, { key: string; items: BlockInstance[] }> {
  const out = new Map<K, { key: string; items: BlockInstance[] }>();
  for (const b of list) {
    const k = keyOf(b);
    let g = out.get(k);
    if (!g) out.set(k, (g = { key: '', items: [] }));
    g.items.push(b);
  }
  for (const g of out.values()) g.key = g.items.map((b) => `${b.c},${b.r},${b.level}`).join(';');
  return out;
}

/** True for the block on top of its stack (its top face shows). */
export function isTopOfStack(room: Pick<Room, 'blocks'>, b: BlockInstance): boolean {
  return b.level === (room.blocks[`${b.c},${b.r}`]?.length ?? 0) - 1;
}

/** The cracked blocks grouped by crack stage (1..), with a change key per stage. */
export function groupByCrack(list: readonly BlockInstance[]): Map<number, { key: string; items: BlockInstance[] }> {
  return groupBy(list.filter((b) => b.crack > 0), (b) => b.crack);
}

/** The next time a crack heals by itself (ms), or null when nothing is cracked: the layer re-reads the cracks then. */
export function nextHealAt(room: Room, now: number): number | null {
  let next: number | null = null;
  for (const { block } of blockList(room)) {
    if (block.hits <= 0) continue;
    const at = block.hitAt + BLOCK_HEAL_MS + 1;
    if (at > now && (next === null || at < next)) next = at;
  }
  return next;
}
