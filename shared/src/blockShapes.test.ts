import { describe, expect, it } from 'vitest';
import { isFamilyBlock } from './blockFamilies.ts';
import { BLOCK_TYPES, getBlockType, type BlockCell } from './blockTypes.ts';
import { blockProblem, hitBlock, placeBlock, rotateStair, type BlockContext } from './blocks.ts';
import { isAxisShape, isWallShape, shapeAxis, shapeOf, shapeWalkLevel, topHasNoFlatTop, topShape } from './blockShapes.ts';
import { blockTapAction } from './blockTap.ts';
import { BUILD_CELL, TOY_WALL_LEVEL } from './config.ts';
import { blockPrice, buyBlocks } from './economy.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { canStep, findPath, levelOf, cellCenter, type NavGrid } from './nav.ts';
import { buildWalkGrid } from './navHeights.ts';
import { createNewPlayer } from './newPlayer.ts';
import { packPool } from './packs.ts';
import { blockStack, type Room } from './room.ts';
import { shapeFacing, isTurnableId, placeFacingFrom, topTurnable, turnFacing } from './shapeTurn.ts';
import { cellWalkLevel, groundLevelAt } from './stairs.ts';
import type { BlockId } from './types.ts';

// D16 BLOCK SHAPES: fence, slab, window pane (after the stairs).
const cell = (id: BlockId, facing?: number): BlockCell => (facing === undefined ? { id, hits: 0, hitAt: 0 } : { id, hits: 0, hitAt: 0, facing });
const dirt = cell('dirt');
const base = (): Room => createNewPlayer(undefined, 0).rooms.find((r) => r.kind === 'hotel')!;
const withCells = (room: Room, cells: Record<string, BlockCell[]>): Room => ({ ...room, blocks: { ...room.blocks, ...cells } });
const spot = (room: Room): { c: number; r: number } => ({ c: Math.floor(room.w / BUILD_CELL / 2) - 2, r: Math.floor(room.h / BUILD_CELL / 2) });
const idx = (g: NavGrid, c: number, r: number): number => r * g.cols + c;
const free: BlockContext = { standing: [], from: null };
const SHAPED = ['plank_fence', 'stone_slab', 'window_pane'] as const;
const rich = (): GameState =>
  applyChange(createNewPlayer(undefined, 0), { reason: 'debug', gems: 1000, materials: { dirt: 10, plank_fence: 5, stone_slab: 5, window_pane: 5, oak_stairs: 2, turnip_seed: 2 } }, 0)!;
const hotel = (s: GameState): Room => s.rooms.find((r) => r.id === s.player.hotelRoomId)!;

describe('D16 shape data', () => {
  it('fence, slab and pane are common catalog blocks without a seed, in hotel, tavern and farm; bought for gems, never paid out', () => {
    expect(SHAPED.map((id) => getBlockType(id).shape)).toEqual(['fence', 'slab', 'pane']);
    for (const id of SHAPED) {
      const t = getBlockType(id);
      expect(t.rank, id).toBe('common');
      expect(t.inCatalog, id).toBe(true);
      expect(t.seedId, id).toBeNull(); // made, not grown: bought at the mason's stall / catalog or rolled in the Random Blocks pack
      expect(t.placeIn, id).toEqual(['hotel', 'shop', 'farm']);
      expect(t.drops, id).toEqual([]);
      expect(t.appeal, id).toBeUndefined();
      expect(blockPrice(id)).toBe(t.baseValue * 3);
      expect(packPool('blocks').some((x) => x.id === id), id).toBe(true); // the Random Blocks pack, like the stairs
    }
    const s = buyBlocks(createNewPlayer(undefined, 0), 'plank_fence', 2, 1)!;
    expect(s.player.materials.plank_fence).toBe(2);
    // SPLICE TREE S4: the grown slabs and posts of the tree are checked in blockFamilies.test (formOf); here the hand-made shapes
    expect(BLOCK_TYPES.filter((b) => b.shape && b.shape !== 'full' && b.shape !== 'stairs' && !isFamilyBlock(b.id)).map((b) => b.id).sort()).toEqual([...SHAPED, 'grape_trellis', 'terracotta_edge'].sort());
    for (const id of ['grape_trellis', 'terracotta_edge']) {
      expect(packPool('blocks').some(x => x.id === id), id).toBe(false);
    }
  });
  it('shape helpers', () => {
    expect(shapeOf('dirt')).toBe('full');
    expect(shapeOf('nope')).toBe('full');
    expect(shapeOf(null)).toBe('full');
    expect(shapeOf('oak_stairs')).toBe('stairs');
    expect([isAxisShape('fence'), isAxisShape('pane'), isAxisShape('slab'), isAxisShape('stairs')]).toEqual([true, true, false, false]);
    expect([isWallShape('fence'), isWallShape('pane'), isWallShape('slab'), isWallShape('post')]).toEqual([true, true, false, true]); // S4: a post is a wall
    expect([shapeAxis(0), shapeAxis(1), shapeAxis(2), shapeAxis(3), shapeAxis('x')]).toEqual([0, 1, 0, 1, 0]);
    expect(['plank_fence', 'window_pane', 'oak_stairs', 'stone_slab', 'dirt'].map(isTurnableId)).toEqual([true, true, true, false, false]);
    expect(shapeFacing('plank_fence', 3)).toBe(1);
    expect(shapeFacing('window_pane', 2)).toBe(0);
    expect(shapeFacing('oak_stairs', 3)).toBe(3);
    expect(shapeFacing('stone_slab', 1)).toBeUndefined();
    expect(shapeFacing('dirt', 1)).toBeUndefined();
    expect([turnFacing('plank_fence', 0), turnFacing('plank_fence', 1), turnFacing('oak_stairs', 3)]).toEqual([1, 0, 0]);
  });
  it('a new fence or pane runs ACROSS the line from the avatar', () => {
    const at = (c: number, r: number) => ({ x: (c + 0.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL });
    expect(placeFacingFrom('plank_fence', at(5, 8), 5, 5)).toBe(0); // avatar south: the fence runs east-west
    expect(placeFacingFrom('window_pane', at(2, 5), 5, 5)).toBe(1); // avatar west: it runs north-south
    expect(placeFacingFrom('stone_slab', at(2, 5), 5, 5)).toBeUndefined();
  });
});

describe('D16 heights and walking', () => {
  it('a slab is walked at n - 0.5; a fence and a pane are walls; the ground under a slab is n - 0.5', () => {
    const room0 = base();
    const { c, r } = spot(room0);
    const room = withCells(room0, { [`${c},${r}`]: [cell('stone_slab')], [`${c + 1},${r}`]: [dirt, cell('stone_slab')], [`${c + 2},${r}`]: [cell('plank_fence', 0)], [`${c + 3},${r}`]: [cell('window_pane', 1)] });
    expect(cellWalkLevel(room, c, r)).toBe(0.5);
    expect(cellWalkLevel(room, c + 1, r)).toBe(1.5);
    expect(cellWalkLevel(room, c + 2, r)).toBe(TOY_WALL_LEVEL);
    expect(cellWalkLevel(room, c + 3, r)).toBe(TOY_WALL_LEVEL);
    expect(shapeWalkLevel(room, c + 4, r)).toBeNull();
    expect(topShape(room, c + 2, r)).toBe('fence');
    expect(topShape(room, c + 4, r)).toBeNull();
    expect(groundLevelAt(room, { x: (c + 0.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL })).toBe(0.5);
    expect(groundLevelAt(room, { x: (c + 1.2) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL })).toBe(1.5);
    expect(groundLevelAt(room, { x: (c + 2.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL })).toBe(1); // never stood on: drawn at n
  });
  it('nav: floor -> slab -> slab on a block is a stair of half steps; a fence or pane is never crossed', () => {
    const room0 = base();
    const { c, r } = spot(room0);
    const room = withCells(room0, { [`${c},${r}`]: [cell('stone_slab')], [`${c + 1},${r}`]: [dirt, cell('stone_slab')], [`${c + 2},${r}`]: [dirt, dirt] });
    const g = buildWalkGrid(room, []);
    expect(levelOf(g, idx(g, c, r))).toBe(0.5);
    expect(canStep(g, idx(g, c - 1, r), idx(g, c, r))).toBe(true);
    expect(canStep(g, idx(g, c, r), idx(g, c + 1, r))).toBe(true);
    expect(canStep(g, idx(g, c + 1, r), idx(g, c + 2, r))).toBe(true);
    // a fence line across the whole room row splits it for the player: no path from one side to the other through the fence
    const cols = Math.floor(room0.w / BUILD_CELL);
    const fenceRow: Record<string, BlockCell[]> = {};
    for (let k = 0; k < cols; k++) fenceRow[`${k},${r}`] = [cell(k % 2 ? 'window_pane' : 'plank_fence', 0)];
    const walled = withCells(room0, fenceRow);
    const gw = buildWalkGrid(walled, []);
    expect(canStep(gw, idx(gw, c, r - 1), idx(gw, c, r))).toBe(false);
    expect(findPath(gw, cellCenter(gw, c, r - 1), cellCenter(gw, c, r + 1))).toBeNull();
    // without the fence row the same walk has a path
    expect(findPath(buildWalkGrid(room0, []), cellCenter(gw, c, r - 1), cellCenter(gw, c, r + 1))).not.toBeNull();
  });
});

describe('D16 placing, turning, breaking', () => {
  it('nothing goes on a fence, slab or pane (no_top); they go on top of a full stack; a fence keeps its axis', () => {
    const s0 = rich();
    const room = hotel(s0);
    const { c, r } = spot(room);
    const f = placeBlock(s0, room.id, c, r, 'plank_fence', 10, free, undefined, undefined, 3);
    expect(f.ok).toBe(true);
    if (!f.ok) return;
    expect(blockStack(hotel(f.state), c, r)).toEqual([{ id: 'plank_fence', hits: 0, hitAt: 10, facing: 1 }]);
    expect(f.state.player.materials.plank_fence).toBe(4);
    for (const id of ['dirt', 'stone_slab', 'plank_fence', 'turnip_seed']) {
      expect(placeBlock(f.state, room.id, c, r, id, 11, free).ok, id).toBe(false);
    }
    expect(placeBlock(f.state, room.id, c, r, 'dirt', 11, free)).toEqual({ ok: false, problem: 'no_top' });
    expect(topHasNoFlatTop(hotel(f.state), c, r)).toBe(true);
    const sl = placeBlock(s0, room.id, c, r, 'stone_slab', 10, free, undefined, undefined, 2);
    expect(sl.ok && blockStack(hotel(sl.state), c, r)[0]).toEqual({ id: 'stone_slab', hits: 0, hitAt: 10 }); // a slab carries no facing
    const d = placeBlock(s0, room.id, c, r, 'dirt', 10, free);
    if (!d.ok) return;
    const onTop = placeBlock(d.state, room.id, c, r, 'window_pane', 11, free);
    expect(onTop.ok && blockStack(hotel(onTop.state), c, r).map((b) => b.id)).toEqual(['dirt', 'window_pane']);
    expect(blockProblem(room, s0.items, getBlockType('window_pane'), -1, 0, free)).toBe('floor');
  });
  it('rotateStair flips a fence or pane axis; a slab does not turn', () => {
    const s0 = rich();
    const room = hotel(s0);
    const { c, r } = spot(room);
    const f = placeBlock(s0, room.id, c, r, 'window_pane', 10, free, undefined, undefined, 0);
    if (!f.ok) throw new Error('place');
    const t1 = rotateStair(f.state, room.id, c, r, free);
    expect(t1.ok && blockStack(hotel(t1.state), c, r)[0]!.facing).toBe(1);
    if (!t1.ok) return;
    const t2 = rotateStair(t1.state, room.id, c, r, free);
    expect(t2.ok && blockStack(hotel(t2.state), c, r)[0]!.facing).toBe(0);
    expect(topTurnable(hotel(t1.state), c, r)?.id).toBe('window_pane');
    const sl = placeBlock(s0, room.id, c, r, 'stone_slab', 10, free);
    if (!sl.ok) throw new Error('place');
    expect(rotateStair(sl.state, room.id, c, r, free)).toEqual({ ok: false, problem: 'no_block' });
    expect(topTurnable(hotel(sl.state), c, r)).toBeNull();
  });
  it('blockTap: a fence selected on a fence top turns it; a slab top or a toy top is punched', () => {
    const t = { selectedIsSeed: false, hasPlant: false } as const;
    expect(blockTapAction({ ...t, selectedId: 'plank_fence', placeProblem: 'no_top', topTurnable: true })).toBe('turn');
    expect(blockTapAction({ ...t, selectedId: 'window_pane', placeProblem: 'no_top', topTurnable: true })).toBe('turn');
    expect(blockTapAction({ ...t, selectedId: 'plank_fence', placeProblem: 'no_top', topTurnable: false })).toBe('punch');
    expect(blockTapAction({ ...t, selectedId: 'plank_fence', placeProblem: 'no_top' })).toBe('punch');
    expect(blockTapAction({ ...t, selectedId: 'stone_slab', placeProblem: 'no_top', topTurnable: true })).toBe('punch');
    expect(blockTapAction({ ...t, selectedId: 'dirt', placeProblem: 'no_top', topTurnable: true })).toBe('punch');
  });
  it('a punch breaks a fence like any block (hardness), back into the bag as a normal item', () => {
    const s0 = rich();
    const room = hotel(s0);
    const { c, r } = spot(room);
    const f = placeBlock(s0, room.id, c, r, 'plank_fence', 0, free);
    if (!f.ok) throw new Error('place');
    let state = f.state;
    const rng = () => 0.99;
    for (let i = 0; i < getBlockType('plank_fence').hardness; i++) {
      const res = hitBlock(state, room.id, c, r, 1000 + i * 1000, i * 1000, rng, null);
      expect(res.ok, `hit ${i}`).toBe(true);
      if (res.ok) state = res.state;
    }
    expect(blockStack(hotel(state), c, r)).toEqual([]);
  });
});
