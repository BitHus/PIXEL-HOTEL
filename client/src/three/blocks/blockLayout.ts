// 3D blocks: where every block of Room.blocks stands (cell, level in the stack, crack stage) and the change keys that let the
// instanced layer rewrite only the block ids whose instances changed. Pure (no three.js): tested in Node.
import { BLOCK_HEAL_MS, blockList, crackStage, getBlockType, groundLevelAt, shapeAxis, stairFacing, type Point, type Room } from '@pixel-hotel/shared';
import { placedFindModel } from '../realm/wildFindsPlan.ts';

/** Width of a block: one whole cell (24 Dec, owner: a true cube), so the faces of a wall run on without a gap. */
export const BLOCK_W = 1;
/** Height of one block in world units (1 unit = one 32 px cell). A FULL CUBE (owner 3 Dec: the old 0.6 read as "half blocks" and squashed
 * the square face texture to 62%, so the stone courses looked scrambled). Stacks sit flush (level * BLOCK_H); a stack of 3 is 3 units. */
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
  /** D16: a fence, slab or window pane (its own mesh, blocks/shapeGeo.ts); a fence or pane is turned by facing (0 east-west, 1 north-south). */
  shape?: 'trellis' | 'fence' | 'slab' | 'pane' | 'post';
  /** D7 TOY BLOCKS: the tap toy it is (its own proportions in blocks3d: a low fire, a smaller ball, a door slab when open). */
  toy?: 'door' | 'ball' | 'campfire';
  /** D7: a toy door that stands open. */
  open?: boolean;
  /** FARM 19 DEC B: a placed wild find (bush, reeds, ice crystal ...) with NOTHING on top: drawn as its find model (blocks/findModels3d.ts),
   *  like on the land (BIG-LAND-4). One under another block keeps its cube (nothing floats). */
  find?: true;
}

/** Every block of the room with its crack stage at `now`, bottom first per cell. */
export function blockInstances(room: Room, now: number): BlockInstance[] {
  return blockList(room).map(({ c, r, level, block }) => {
    const type = getBlockType(block.id);
    const b: BlockInstance = { c, r, level, id: block.id, crack: crackStage(block, type.hardness, now) };
    if (placedFindModel(type.id) && level === (room.blocks[`${c},${r}`]?.length ?? 0) - 1) return { ...b, find: true };
    if (type.use === 'door' || type.use === 'ball' || type.use === 'campfire') return block.open === true ? { ...b, toy: type.use, open: true } : { ...b, toy: type.use };
    if (type.shape === 'fence' || type.shape === 'pane') return { ...b, shape: roomMeshKind(type.id, type.shape), facing: shapeAxis(block.facing) };
    if (type.shape === 'slab' || type.shape === 'post') return { ...b, shape: type.shape }; // S4: a post has no facing
    return type.shape === 'stairs' ? { ...b, stairs: true, facing: stairFacing(block.facing) } : b;
  });
}

/**
 * D7: the box of a tap toy inside its cell (fractions of a block): sx / sy / sz = size, ox / oz = offset of its middle. DB-3 (15 Dec):
 * the sizes keep the proportions of the toy's real model (blocks/toyModels3d.ts): an arched door a little taller than a block and thin,
 * a round ball, a fire ring with its flame. The door's sizes are in ITS OWN frame (front to +z): shut it stands in the middle; OPEN it
 * is turned a quarter (blocks3d doorSwing) and stands against the cell's west side (the player walks past it).
 */
export function toyBox(b: Pick<BlockInstance, 'toy' | 'open'>): { sx: number; sy: number; sz: number; ox: number; oz: number } {
  if (b.toy === 'ball') return { sx: 0.62, sy: 0.62, sz: 0.62, ox: 0, oz: 0 };
  if (b.toy === 'campfire') return { sx: 0.8, sy: 0.76, sz: 0.8, ox: 0, oz: 0 };
  if (b.toy === 'door') return { sx: 0.86, sy: 1.2, sz: 0.32, ox: b.open ? -0.34 : 0, oz: 0 };
  return { sx: 1, sy: 1, sz: 1, ox: 0, oz: 0 };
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
  for (const g of out.values()) g.key = g.items.map((b) => `${b.c},${b.r},${b.level}${b.facing === undefined ? '' : '@' + b.facing}${b.open ? 'o' : ''}`).join(';');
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

// The trellis keeps fence rules, with a deeper canopy for the painted fruit.
export function roomMeshKind<T extends string | undefined>(id: string, shape: T): T | 'trellis' {
  return id === 'grape_trellis' ? 'trellis' : shape;
}
