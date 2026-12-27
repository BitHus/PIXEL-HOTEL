// Blocks and punching (step BG5). Pure rules on plain data: where a block may stand, putting one in
// a cell, hitting one until it breaks, and what it drops. Time and rng are passed in.
//
// A block lives in the room's foreground layer (Room.blocks), a stack of up to BLOCK_STACK_MAX per cell (ST1). It never stands on the
// door zone, outside the floor, on a cell with floor furniture, on the farm's plots or pot, or on a
// cell where an avatar stands still. Blocks block walking, so a placement that would shut the door
// off from the middle of the room, or the shopkeeper's spot behind the counter, is refused.
// Blocks are items in the bag (Player.materials, group 'block'); every change goes through
// ledger.applyChange. Only the room's owner changes the room.

import { innDoorSpotRects } from './innDoors.ts';
import { blockHitCooldownOf, blockReachOf, bonusesOf } from './skillRules.ts';
import { kitchenZone } from './kitchen.ts';
import { JEWELS_ALWAYS_COME_BACK, GUEST_SEAT_REACH_PX, BLOCK_CRACK_STAGES, BLOCK_HEAL_MS, BLOCK_DROPS, BLOCK_REACH, PRECIOUS_PICKUP_BEFORE_MS, PRECIOUS_RANKS, BLOCK_STACK_MAX, BUILD_CELL, ROOM_BLOCKS_ENABLED } from './config.ts';
import { isSeedId } from './materials.ts';
import { seedGrows } from './seeds.ts';
import { getBlockType, isBlockId, type BlockCell, type BlockLookup, type BlockType } from './blockTypes.ts';
import { footprintRect, getFurnitureType, behindPoint, behindReachable, doorPoint, doorReachesMiddle, roomBlockers, type FurnitureLookup } from './furniture.ts';
import { fixedBlockers } from './farmLayout.ts';
import { buildNavGrid, cellAt, cellCenter, isCellFree, nearestFreeCell, reachableCells, type NavGrid } from './nav.ts';
import { seatKey, tavernSeats } from './tavern.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { popBreakDrops } from './roomDrops.ts';
import { topStair } from './stairs.ts';
import { topHasNoFlatTop } from './blockShapes.ts';
import { shapeFacing, topTurnable, turnFacing } from './shapeTurn.ts';
import { isTapToy } from './toyBlocks.ts';
import { hitsWith, type ToolTiers } from './toolClass.ts';
import { blockInCell, blockKey, blockStack, cellOf, cellOnFloor, cellRectOf, doorZoneRect, plantInCell, rectsOverlap, type Room, type RoomKind } from './room.ts';
import type { FurnitureItem, MaterialId, Point, Rect, Rng } from './types.ts';

export type BlockProblem =
  | 'not_owner' // not the player's room
  | 'not_buildable' // the lakeside
  | 'wrong_room' // the block's placeIn does not list this room
  | 'empty' // none of this block in the bag
  | 'floor' // the cell is not (all) floor
  | 'door' // on the door zone
  | 'inn_door' // on the spot in front of an Inn door (step MB-2)
  | 'taken' // a plant is already there (or a block, for a plant)
  | 'stack_full' // ST1: the cell already holds BLOCK_STACK_MAX blocks
  | 'stacked' // ST1: a plant sits only on a single block, not on a stack
  | 'stairs' // STYLE 7: a stairs block has no flat top: nothing goes on it (no block, no plant)
  | 'no_top' // D7: a toy door, ball or campfire is on top: nothing goes on it (no block, no plant)
  | 'shut_on_you' // D7: a door is not shut while an avatar stands in its cell
  | 'furniture' // floor furniture is there
  | 'fixed' // the farm's plots or the cooking pot
  | 'avatar' // an avatar stands still there
  | 'door_blocked' // the door would no longer reach the middle
  | 'counter_blocked' // the spot behind the counter would no longer be reachable
  | 'seat_blocked' // a tavern seat guests can reach now would be cut off from the door
  | 'reach' // too far from the avatar (the client walks closer first)
  | 'no_block' // nothing to hit there
  | 'cooldown' // too soon after the last hit (not an error)
  | 'no_soil' // seeds go on soil or on a block, not on bare floor (steps BG6, SG4)
  | 'needs_soil' // a food crop needs soil or a block with soilHost (step SG4)
  | 'planted' // the block carries a plant: it cannot be punched (step SG4)
  | 'too_many_plants' // PLANTS_ROOM_CAP of the room is reached (step SG4)
  | 'too_dark' // R21-CELLAR-1a: only dark crops (crops.json `dark`) grow on the cellar's loam
  | 'no_plant' // nothing planted there to harvest
  | 'unripe' // the plant is not fully grown yet
  | 'nothing_happens' // splicing: this pair makes nothing (or the same seed twice); the seeds stay in the bag
  | 'already_spliced' // the cell already holds two seeds
  | 'ripe' // splicing: the plant is already fully grown, harvest it first
  | 'precious' // LR1: an ultra rare or legendary block has no safe pick-up once placed (break it, or it stays)
  | 'not_here'; // W4: one-world mode, new blocks and block seeds go on your land, not in a room (ROOM_BLOCKS_ENABLED / BlockContext.roomBlocks)

/** Who is where: the avatars standing still (cells that stay free) and the one who places or hits. */
export interface BlockContext {
  /** Positions of avatars standing still (the own avatar, customers, guests). */
  standing: readonly Point[];
  /** The acting avatar's position; null = no reach limit (tests, the server's own checks). */
  from: Point | null;
  /** Long arms: the reach in cells (BLOCK_REACH when absent). */
  reach?: number;
  /** W4: may new blocks go in this room? Absent = config ROOM_BLOCKS_ENABLED; one-world mode passes false. */
  roomBlocks?: boolean;
}

/** W4: the room kinds where blocks and block seeds would go (the lakeside and the cellar never take them anyway). */
export const ROOM_BLOCK_KINDS: readonly RoomKind[] = ['hotel', 'shop', 'farm'];

/** True for a seed that grows a block (`<block>_seed`, or a splice seed whose result is a block). */
export function isBlockSeed(id: string): boolean {
  if (!isSeedId(id)) return false;
  const g = seedGrows(id);
  return g.kind === 'material' && isBlockId(g.id);
}

/**
 * W4 NO BLOCKS IN ROOMS: 'not_here' when room blocks are off and this is a block or a block seed going into a hotel, tavern or farm;
 * null otherwise (blocks on, another kind, or any other seed: food crops on soil stay as they are). Existing blocks are never judged here.
 */
export function roomBlocksProblem(kind: RoomKind, id: string, enabled: boolean = ROOM_BLOCKS_ENABLED): 'not_here' | null {
  if (enabled || !ROOM_BLOCK_KINDS.includes(kind)) return null;
  return isBlockId(id) || isBlockSeed(id) ? 'not_here' : null;
}

/** True if the cell's centre is within BLOCK_REACH cells of the avatar. */
export function inReach(from: Point, c: number, r: number, reach: number = BLOCK_REACH): boolean {
  const mid = cellRectOf(c, r);
  return Math.hypot(mid.x + BUILD_CELL / 2 - from.x, mid.y + BUILD_CELL / 2 - from.y) <= reach * BUILD_CELL;
}

/** Floor furniture (not wall items, not riders on a surface) of the room. */
function floorFurniture(room: Room, items: readonly FurnitureItem[], types: FurnitureLookup): FurnitureItem[] {
  return items.filter((i) => i.roomId === room.id && i.onItemUid === null && !types(i.typeId).wall);
}

/** Why a block of this type may not be put in this cell now (null = it may). Does not look at the bag. */
export function blockProblem(
  room: Room,
  items: readonly FurnitureItem[],
  type: BlockType,
  c: number,
  r: number,
  ctx: BlockContext,
  types: FurnitureLookup = getFurnitureType,
): BlockProblem | null {
  return roomBlocksProblem(room.kind, type.id, ctx.roomBlocks) ?? cellProblem(room, items, type.placeIn, c, r, ctx, types);
}

/**
 * The checks every one-cell thing shares (a block, or a plant since step BG6): the room kind, floor, door zone,
 * a block or plant already there, furniture, the pot, an avatar, the door and the counter staying reachable, reach.
 */
export function cellProblem(
  room: Room,
  items: readonly FurnitureItem[],
  placeIn: readonly RoomKind[],
  c: number,
  r: number,
  ctx: BlockContext,
  types: FurnitureLookup = getFurnitureType,
  /** True = a plant (step SG4): a single block in the cell is its host; a stack of 2 or more is refused ('stacked'). False = a block: it goes on top of a stack under BLOCK_STACK_MAX. */
  allowBlock = false,
): BlockProblem | null {
  if (room.kind === 'lakeside') return 'not_buildable';
  if (!placeIn.includes(room.kind)) return 'wrong_room';
  if (!cellOnFloor(room, c, r)) return 'floor';
  const cell = cellRectOf(c, r);
  if (rectsOverlap(cell, doorZoneRect(room))) return 'door';
  if (innDoorSpotRects(room).some((x) => rectsOverlap(cell, x))) return 'inn_door';
  if (plantInCell(room, c, r)) return 'taken';
  if (topStair(room, c, r) !== null) return 'stairs';
  if (isTapToy(blockInCell(room, c, r)?.id)) return 'no_top'; // D7: a door, ball or campfire has no flat top
  if (topHasNoFlatTop(room, c, r)) return 'no_top'; // D16: nor has a fence, slab or pane
  const height = blockStack(room, c, r).length;
  if (allowBlock ? height > 1 : height >= BLOCK_STACK_MAX) return allowBlock ? 'stacked' : 'stack_full';
  if (floorFurniture(room, items, types).some((i) => rectsOverlap(cell, footprintRect(i, types(i.typeId))))) return 'furniture';
  if (fixedBlockers(room).some((x) => rectsOverlap(cell, x))) return 'fixed';
  if (ctx.standing.some((p) => cellOf(p).c === c && cellOf(p).r === r)) return 'avatar';
  // Blocks block walking: the door must still reach the middle, and the counter's staff spot the door.
  const blockers = [...roomBlockers(room, items, types), cell];
  if (!doorReachesMiddle(room, blockers)) return 'door_blocked';
  for (const counter of floorFurniture(room, items, types)) {
    const t = types(counter.typeId);
    if (t.servedFromBehind && !behindReachable(room, blockers, behindPoint(counter, t))) return 'counter_blocked';
  }
  // The tavern (step 9t): guests walk on the same cells, so no seat they can reach now may be cut off.
  if (room.kind === 'shop') {
    const before = reachableSeatKeys(room, items, roomBlockers(room, items, types));
    const after = reachableSeatKeys(room, items, blockers);
    if ([...before].some((k) => !after.has(k))) return 'seat_blocked';
  }
  if (ctx.from && !inReach(ctx.from, c, r, ctx.reach)) return 'reach';
  return null;
}

/** The tavern seats a guest can walk to from the door with these blockers (the walk ends within GUEST_SEAT_REACH_PX of the seat). */
export function reachableSeatKeys(room: Room, items: readonly FurnitureItem[], blockers: readonly Rect[]): Set<string> {
  const out = new Set<string>();
  const seats = tavernSeats(items, room.id, kitchenZone(room));
  if (seats.length === 0) return out;
  const grid = buildNavGrid(room, blockers);
  const door = cellAt(grid, doorPoint(room));
  if (!isCellFree(grid, door.c, door.r)) return out;
  const reach = reachableCells(grid, door.r * grid.cols + door.c);
  for (const seat of seats) {
    const i = nearestFreeCell(grid, seat, (k) => reach[k] === true);
    if (i === null) continue;
    const col = i % grid.cols;
    const centre = { x: (col + 0.5) * grid.cell, y: ((i - col) / grid.cols + 0.5) * grid.cell };
    if (Math.hypot(centre.x - seat.x, centre.y - seat.y) <= GUEST_SEAT_REACH_PX) out.add(seatKey(seat));
  }
  return out;
}

export function roomOf(state: GameState, roomId: number): Room | null {
  return state.rooms.find((x) => x.id === roomId) ?? null;
}

export function withRoom(state: GameState, room: Room): GameState {
  return { ...state, rooms: state.rooms.map((x) => (x.id === room.id ? room : x)) };
}

export type PlaceBlockResult = { ok: true; state: GameState } | { ok: false; problem: BlockProblem };

/** Puts one block of the bag into a cell (ledger reason 'block_place'). STYLE 7: a stairs block keeps `facing` (0..3, default 0). */
export function placeBlock(
  state: GameState,
  roomId: number,
  c: number,
  r: number,
  blockId: string,
  at: number,
  ctx: BlockContext,
  lookup: BlockLookup = getBlockType,
  types: FurnitureLookup = getFurnitureType,
  facing?: number,
): PlaceBlockResult {
  const room = roomOf(state, roomId);
  if (!room || room.ownerId !== state.player.id) return { ok: false, problem: 'not_owner' };
  if (!Number.isInteger(c) || !Number.isInteger(r) || !isKnown(blockId, lookup)) return { ok: false, problem: 'floor' };
  const type = lookup(blockId);
  if ((state.player.materials[type.id] ?? 0) < 1) return { ok: false, problem: 'empty' };
  const problem = blockProblem(room, state.items, type, c, r, ctx, types);
  if (problem) return { ok: false, problem };
  const paid = applyChange(state, { reason: 'block_place', materials: { [type.id]: -1 }, note: `${type.id}@${blockKey(c, r)}` }, at);
  if (!paid) return { ok: false, problem: 'empty' };
  const face = shapeFacing(type.id, facing); // STYLE 7 / D16: stairs, fences and panes keep a facing
  const cell: BlockCell = face !== undefined ? { id: type.id, hits: 0, hitAt: at, facing: face } : { id: type.id, hits: 0, hitAt: at };
  return { ok: true, state: withRoom(paid, { ...room, blocks: { ...room.blocks, [blockKey(c, r)]: stackPush(blockStack(room, c, r), cell) } }) };
}

/**
 * STYLE 7: turns the stair on top of a cell one step clockwise (north, east, south, west). Nothing is paid or used; the owner only, in
 * reach. Blocks stay walls for guests and placement checks whatever their facing, so a turn never cuts the door or a seat off.
 */
export function rotateStair(state: GameState, roomId: number, c: number, r: number, ctx: Pick<BlockContext, 'from' | 'reach'>): PlaceBlockResult {
  const room = roomOf(state, roomId);
  if (!room || room.ownerId !== state.player.id) return { ok: false, problem: 'not_owner' };
  const stack = blockStack(room, c, r);
  const top = stack.at(-1);
  if (!top || topTurnable(room, c, r) === null) return { ok: false, problem: 'no_block' };
  if (ctx.from && !inReach(ctx.from, c, r, ctx.reach)) return { ok: false, problem: 'reach' };
  const turned: BlockCell = { ...top, facing: turnFacing(top.id, top.facing) }; // D16: a fence or pane flips its axis
  return { ok: true, state: withRoom(state, { ...room, blocks: { ...room.blocks, [blockKey(c, r)]: [...stack.slice(0, -1), turned] } }) };
}

function isKnown(id: string, lookup: BlockLookup): boolean {
  if (lookup === getBlockType) return isBlockId(id);
  try {
    lookup(id);
    return true;
  } catch {
    return false;
  }
}

/** The stack with one block put on top (pure; the caller checked BLOCK_STACK_MAX). */
export function stackPush(stack: readonly BlockCell[], cell: BlockCell): BlockCell[] {
  return [...stack, cell];
}

/** The stack without its top block (empty stays empty). */
export function stackPop(stack: readonly BlockCell[]): BlockCell[] {
  return stack.slice(0, -1);
}

/** True when no block fits on top any more. */
export function stackFull(stack: readonly BlockCell[]): boolean {
  return stack.length >= BLOCK_STACK_MAX;
}

/** Hits a block has taken now: a block that was left alone for BLOCK_HEAL_MS has healed. */
export function hitsNow(cell: Pick<BlockCell, 'hits' | 'hitAt'>, at: number): number {
  return at - cell.hitAt > BLOCK_HEAL_MS ? 0 : cell.hits;
}

/** The crack picture of a block: 0 (whole) to BLOCK_CRACK_STAGES - 1 (about to break). Rendering only. */
export function crackStage(cell: Pick<BlockCell, 'hits' | 'hitAt'>, hardness: number, at: number): number {
  return Math.min(BLOCK_CRACK_STAGES - 1, Math.floor((hitsNow(cell, at) * BLOCK_CRACK_STAGES) / hardness));
}

export interface BlockDrops {
  materials: Partial<Record<MaterialId, number>>;
  gems: number;
}

/** A break table by rank (BLOCK_DROPS for rooms, REALM_BLOCK_DROPS for the realm). */
export type BreakTable = Readonly<Record<BlockType['rank'], { block: number; seed: number; gem: number; gemMin: number; gemMax: number }>>;

/**
 * What a broken block gives, each part its own roll (so: nothing, gems, the seed, the block, or any mix), by the block's rank. Rolls in
 * order: block, seed, then (only with `gems`) the gem chance and its amount, then each extra drop. LR1 (owner 9 Dec): a ROOM break pays gems
 * (BLOCK_DROPS, real amounts); the realm passes its own table and no gems.
 */
export function blockDrops(type: BlockType, rng: Rng, opts: { table?: BreakTable; gems?: boolean } = {}): BlockDrops {
  // RB2 OWNER OPEN: with JEWELS_ALWAYS_COME_BACK a jewel block always comes back whole (nothing else, no rng used); off = plain LR1.
  if (JEWELS_ALWAYS_COME_BACK && type.jewel) return { materials: { [type.id]: 1 } as Partial<Record<MaterialId, number>>, gems: 0 };
  const t = (opts.table ?? BLOCK_DROPS)[type.rank];
  const materials: Partial<Record<MaterialId, number>> = {};
  const add = (id: MaterialId): void => {
    materials[id] = (materials[id] ?? 0) + 1;
  };
  if (rng() < t.block) add(type.id);
  if (type.seedId && rng() < t.seed) add(type.seedId);
  let gems = 0;
  if (opts.gems && rng() < t.gem) gems = t.gemMin + Math.floor(rng() * (t.gemMax - t.gemMin + 1));
  for (const d of type.drops) if (rng() < d.chance) add(d.item);
  return { materials, gems };
}

/** LR1: true for a PRECIOUS block (ultra rare, legendary): no safe pick-up once placed. */
export function isPreciousBlock(id: string): boolean {
  return isBlockId(id) && (PRECIOUS_RANKS as readonly string[]).includes(getBlockType(id).rank);
}

/** LR1: may the top block of a cell be picked up whole? Common and rare: yes. Precious: only an old save's block never hit since (PRECIOUS_PICKUP_BEFORE_MS). */
export function canPickUpBlock(cell: Pick<BlockCell, 'id' | 'hitAt'>): boolean {
  return !isPreciousBlock(cell.id) || cell.hitAt < PRECIOUS_PICKUP_BEFORE_MS;
}

/**
 * LR1 PICK UP (build mode): the TOP block of a cell goes back to the bag WHOLE, nothing else: no seed, no gems, no drops, no xp (ledger
 * 'block_return', one block). It only reverses a placement, so it can never make anything. Refused: 'not_owner', 'no_block', 'planted' (a
 * plant stands on it), 'reach', 'precious' (an ultra rare or legendary block: breaking is the only way back; old saves: canPickUpBlock).
 */
export function pickUpBlock(state: GameState, roomId: number, c: number, r: number, at: number, from: Point | null): PlaceBlockResult {
  const room = roomOf(state, roomId);
  if (!room || room.ownerId !== state.player.id) return { ok: false, problem: 'not_owner' };
  const cell = blockInCell(room, c, r);
  if (!cell || !isBlockId(cell.id)) return { ok: false, problem: 'no_block' };
  if (plantInCell(room, c, r)) return { ok: false, problem: 'planted' };
  if (from && !inReach(from, c, r, blockReachOf(bonusesOf(state.player)))) return { ok: false, problem: 'reach' };
  if (!canPickUpBlock(cell)) return { ok: false, problem: 'precious' };
  const key = blockKey(c, r);
  const blocks = { ...room.blocks };
  const rest = stackPop(blockStack(room, c, r));
  if (rest.length > 0) blocks[key] = rest;
  else delete blocks[key];
  const paid = applyChange(withRoom(state, { ...room, blocks }), { reason: 'block_return', materials: { [cell.id]: 1 }, notFound: { [cell.id]: 1 }, note: `pickup ${cell.id}@${key}` }, at);
  if (!paid) return { ok: false, problem: 'no_block' };
  return { ok: true, state: paid };
}

export type HitBlockResult =
  | { ok: false; problem: BlockProblem }
  | { ok: true; kind: 'cracked'; state: GameState; hits: number; hardness: number }
  | { ok: true; kind: 'broken'; state: GameState; drops: BlockDrops };

/**
 * One punch at the block in a cell. Needs the room's owner, a block there and reach; refused with
 * 'cooldown' (nothing changes) when the last punch (lastHitAt) was under BLOCK_HIT_COOLDOWN_MS ago.
 * The last block hit counts hardness hits; the block breaks and its drops go through the ledger
 * (reason 'block_break'). `ground` (ROOM DROPS): the materials pop out as ground drops instead of going in the bag.
 * `tier` (GP3-5, WG10): one tier for every block, or the owned ToolKit (toolClass.ts: the best tool for the block's family) sets the hits (toolHardness); the line of a sweep is sweepHit.ts.
 */
export function hitBlock(
  state: GameState,
  roomId: number,
  c: number,
  r: number,
  at: number,
  lastHitAt: number,
  rng: Rng,
  from: Point | null,
  lookup: BlockLookup = getBlockType,
  ground = false,
  tier: ToolTiers = 'hand',
): HitBlockResult {
  const room = roomOf(state, roomId);
  if (!room || room.ownerId !== state.player.id) return { ok: false, problem: 'not_owner' };
  const cell = blockInCell(room, c, r);
  if (!cell) return { ok: false, problem: 'no_block' };
  if (plantInCell(room, c, r)) return { ok: false, problem: 'planted' }; // the host never vanishes under a plant (step SG4)
  if (from && !inReach(from, c, r, blockReachOf(bonusesOf(state.player)))) return { ok: false, problem: 'reach' };
  if (at - lastHitAt < blockHitCooldownOf(bonusesOf(state.player))) return { ok: false, problem: 'cooldown' };
  const type = lookup(cell.id);
  const hardness = hitsWith(type.hardness, type.family, tier); // GP3-5 + WG10: the right forged tool for the block's family needs fewer hits
  const hits = hitsNow(cell, at) + 1;
  const key = blockKey(c, r);
  if (hits < hardness) {
    const blocks = { ...room.blocks, [key]: [...stackPop(blockStack(room, c, r)), { ...cell, hits, hitAt: at }] };
    return { ok: true, kind: 'cracked', state: withRoom(state, { ...room, blocks }), hits, hardness };
  }
  const drops = blockDrops(type, rng, { gems: true }); // LR1: a room break may pay gems (BLOCK_DROPS)
  const blocks = { ...room.blocks };
  const rest = stackPop(blockStack(room, c, r)); // ST1: only the TOP block breaks
  if (rest.length > 0) blocks[key] = rest;
  else delete blocks[key];
  // ROOM DROPS: with `ground` the materials pop out on the floor (roomDrops.ts; they enter the bag at pickup), the entry keeps the gems.
  const inBag = !ground && Object.keys(drops.materials).length > 0;
  const paid = applyChange(state, { reason: 'block_break', ...(inBag ? { materials: drops.materials } : {}), ...(drops.gems > 0 ? { gems: drops.gems } : {}), note: `${type.id}@${key}` }, at);
  if (!paid) return { ok: false, problem: 'no_block' };
  const broken = withRoom(paid, { ...room, blocks });
  return { ok: true, kind: 'broken', state: ground ? popBreakDrops(broken, roomId, c, r, drops.materials, 'block_break', at) : broken, drops };
}

/** Every block (each level of a stack) of a room whose cell overlaps a rectangle (for the door zone after an upgrade). */
export function blocksOverlapping(room: Room, rect: { x: number; y: number; w: number; h: number }): { c: number; r: number; id: string; level: number }[] {
  return Object.entries(room.blocks)
    .flatMap(([k, stack]) => {
      const [c, r] = k.split(',').map(Number) as [number, number];
      const levels: readonly BlockCell[] = Array.isArray(stack) ? stack : [stack as BlockCell]; // an older save (before the 31 -> 32 migration) still holds one block per cell
      return levels.map((b, level) => ({ c, r, id: b.id as string, level })); // every block of a stack
    })
    .filter((b) => rectsOverlap(cellRectOf(b.c, b.r), rect));
}

/**
 * Where the avatar walks to when a cell is too far to place or punch: the free cell nearest to the
 * avatar (reachable, not the target itself) that is at most BLOCK_REACH - 1 cells from the target,
 * so it is well inside the reach on arrival. Null if there is none.
 */
export function approachSpot(grid: NavGrid, from: Point, c: number, r: number, maxReach: number = BLOCK_REACH): Point | null {
  const start = nearestFreeCell(grid, from);
  if (start === null) return null;
  const reach = reachableCells(grid, start);
  const target = { x: (c + 0.5) * grid.cell, y: (r + 0.5) * grid.cell };
  let best: Point | null = null;
  let bestD = Infinity;
  for (let i = 0; i < grid.blocked.length; i++) {
    if (!reach[i]) continue;
    const col = i % grid.cols;
    const row = (i - col) / grid.cols;
    if ((col === c && row === r) || !isCellFree(grid, col, row)) continue;
    const mid = cellCenter(grid, col, row);
    if (Math.hypot(mid.x - target.x, mid.y - target.y) > (maxReach - 1) * grid.cell) continue;
    const d = Math.hypot(mid.x - from.x, mid.y - from.y);
    if (d < bestD) {
      bestD = d;
      best = mid;
    }
  }
  return best;
}
