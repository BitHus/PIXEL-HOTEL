import { describe, expect, it } from 'vitest';
import { isFamilyBlock } from './blockFamilies.ts';
import { BLOCK_TYPES, getBlockType, type BlockCell } from './blockTypes.ts';
import { blockProblem, hitBlock, placeBlock, rotateStair, type BlockContext } from './blocks.ts';
import { BUILD_CELL, NAV_STEP_MAX } from './config.ts';
import { blockPrice, buyBlocks } from './economy.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { canStep, cellCenter, findPath, levelOf, reachableCells, stairOf, type NavGrid } from './nav.ts';
import { buildWalkGrid } from './navHeights.ts';
import { createNewPlayer } from './newPlayer.ts';
import { blockStack, doorZoneRect, type Room } from './room.ts';
import { cellWalkLevel, edgeLevel, groundLevelAt, isStairsId, rotateFacing, stairFacingFrom, stairsClimbable, topStair } from './stairs.ts';
import type { Rng } from './types.ts';

// STYLE slice 7: stairs block shape with walkable half steps.
const dirt: BlockCell = { id: 'dirt', hits: 0, hitAt: 0 };
const stair = (facing: number): BlockCell => ({ id: 'oak_stairs', hits: 0, hitAt: 0, facing });
const base = (): Room => createNewPlayer(undefined, 0).rooms.find((r) => r.kind === 'hotel')!;
const withCells = (room: Room, cells: Record<string, BlockCell[]>): Room => ({ ...room, blocks: { ...room.blocks, ...cells } });
const spot = (room: Room): { c: number; r: number } => ({ c: Math.floor(room.w / BUILD_CELL / 2) - 2, r: Math.floor(room.h / BUILD_CELL / 2) });
const idx = (g: NavGrid, c: number, r: number): number => r * g.cols + c;
const free: BlockContext = { standing: [], from: null };
const rich = (): GameState => applyChange(createNewPlayer(undefined, 0), { reason: 'debug', gems: 1000, materials: { dirt: 10, oak_stairs: 5, plank_stairs: 5, turnip_seed: 2 } }, 0)!;
const hotel = (s: GameState): Room => s.rooms.find((r) => r.id === s.player.hotelRoomId)!;

describe('stairs data', () => {
  it('oak and plank stairs are common catalog blocks with their own seed, placeable in hotel, tavern and farm', () => {
    for (const id of ['oak_stairs', 'plank_stairs']) {
      const t = getBlockType(id);
      expect(t.shape).toBe('stairs');
      expect(isStairsId(id)).toBe(true);
      expect(t.rank).toBe('common');
      expect(t.inCatalog).toBe(true);
      expect(t.seedId).toBe(`${id}_seed`);
      expect(t.placeIn).toEqual(['hotel', 'shop', 'farm']);
      expect(blockPrice(id)).toBe(t.baseValue * 3);
    }
    expect(buyBlocks(createNewPlayer(undefined, 0), 'oak_stairs', 2, 1)!.player.materials.oak_stairs).toBe(2);
    // SPLICE TREE S4: the 16 grown stairs of the tree (blockFamilies.test) are left out here
    expect(BLOCK_TYPES.filter((b) => b.shape === 'stairs' && !isFamilyBlock(b.id)).map((b) => b.id).sort()).toEqual(['landing_stairs', 'oak_stairs', 'plank_stairs']);
    expect(isStairsId('dirt')).toBe(false);
  });
});

describe('stair heights and edges', () => {
  it('a stair on top stands half a level lower; old cells without facing read as north', () => {
    const { c, r } = spot(base());
    const room = withCells(base(), { [`${c},${r}`]: [stair(1)], [`${c + 1},${r}`]: [dirt, stair(2)], [`${c + 2},${r}`]: [{ id: 'plank_stairs', hits: 0, hitAt: 0 }] });
    expect(cellWalkLevel(room, c, r)).toBe(0.5);
    expect(cellWalkLevel(room, c + 1, r)).toBe(1.5);
    expect(topStair(room, c, r)).toBe(1);
    expect(topStair(room, c + 2, r)).toBe(0);
    expect(topStair(room, c + 3, r)).toBeNull();
  });
  it('edges: high side n, low side n - 1, sides n - 0.5; a full cell is its level all round', () => {
    // facing east (1), n = 1 -> level 0.5
    expect(edgeLevel(0.5, 1, 1, 0)).toBe(1);
    expect(edgeLevel(0.5, 1, -1, 0)).toBe(0);
    expect(edgeLevel(0.5, 1, 0, 1)).toBe(0.5);
    expect(edgeLevel(2, -1, 1, 0)).toBe(2);
    expect(rotateFacing(3)).toBe(0);
    expect(rotateFacing(undefined)).toBe(1);
  });
  it('stairsClimbable: up from the back, onto the next level from the front, never diagonal, never two levels at once', () => {
    const { c, r } = spot(base());
    // floor (c) -> stair facing east (c+1) -> 1-stack (c+2) -> stair on a 1-stack facing east (c+3) -> 2-stack (c+4)
    const room = withCells(base(), {
      [`${c + 1},${r}`]: [stair(1)],
      [`${c + 2},${r}`]: [dirt],
      [`${c + 3},${r}`]: [dirt, stair(1)],
      [`${c + 4},${r}`]: [dirt, dirt],
    });
    const at = (dc: number, dr = 0) => ({ c: c + dc, r: r + dr });
    expect(stairsClimbable(room, at(0), at(1))).toBe(true);
    expect(stairsClimbable(room, at(1), at(2))).toBe(true);
    expect(stairsClimbable(room, at(2), at(3))).toBe(true);
    expect(stairsClimbable(room, at(3), at(4))).toBe(true);
    expect(stairsClimbable(room, at(4), at(3))).toBe(true); // down again
    // the stair on the 1-stack from the floor beside it: its side is at 1.5, the floor at 0
    expect(stairsClimbable(room, at(3, 1), at(3))).toBe(false);
    // diagonal onto a stair: refused
    expect(stairsClimbable(room, at(0, 1), at(1))).toBe(false);
    // not neighbours
    expect(stairsClimbable(room, at(0), at(2))).toBe(false);
  });
  it('the back of a high stair is a wall from a stack two above it', () => {
    const { c, r } = spot(base());
    // a 2-stack west of a stair (n = 1) facing EAST: the stair's back edge is 0, the stack 2
    const room = withCells(base(), { [`${c},${r}`]: [dirt, dirt], [`${c + 1},${r}`]: [stair(1)] });
    expect(stairsClimbable(room, { c, r }, { c: c + 1, r })).toBe(false);
    // turned to face WEST, its high edge (1) meets the 2-stack: one step
    const turned = withCells(room, { [`${c + 1},${r}`]: [stair(3)] });
    expect(stairsClimbable(turned, { c, r }, { c: c + 1, r })).toBe(true);
  });
});

describe('walking a staircase (nav grid)', () => {
  it('the walk grid carries stair facings and half levels; A* climbs to a 3-stack by stairs and every step is legal', () => {
    const room0 = base();
    const { c, r } = spot(room0);
    const room = withCells(room0, {
      [`${c + 1},${r}`]: [stair(1)],
      [`${c + 2},${r}`]: [dirt, stair(1)],
      [`${c + 3},${r}`]: [dirt, dirt, stair(1)],
      [`${c + 4},${r}`]: [dirt, dirt, dirt],
    });
    const g = buildWalkGrid(room, []);
    expect(stairOf(g, idx(g, c + 2, r))).toBe(1);
    expect(stairOf(g, idx(g, c, r))).toBe(-1);
    expect(levelOf(g, idx(g, c + 3, r))).toBe(2.5);
    const path = findPath(g, cellCenter(g, c, r), cellCenter(g, c + 4, r));
    expect(path).not.toBeNull();
    // the path walks cell by cell over the stairs: every consecutive cell pair is a legal step
    let prev = { c, r };
    for (const p of path!.slice(1)) {
      const cur = { c: Math.floor(p.x / BUILD_CELL), r: Math.floor(p.y / BUILD_CELL) };
      if (cur.c !== prev.c || cur.r !== prev.r) expect(stairsClimbable(room, prev, cur), `${prev.c},${prev.r} -> ${cur.c},${cur.r}`).toBe(true);
      prev = cur;
    }
    expect(prev).toEqual({ c: c + 4, r });
  });
  it('a staircase facing the wrong way is no way up', () => {
    const room0 = base();
    const { c, r } = spot(room0);
    // the stair on the 1-stack faces WEST (down toward the floor): its back (east) edge is 1, the 3-stack beyond it is 2 higher.
    const room = withCells(room0, {
      [`${c + 1},${r}`]: [dirt],
      [`${c + 2},${r}`]: [dirt, stair(3)],
      [`${c + 3},${r}`]: [dirt, dirt, dirt],
    });
    const g = buildWalkGrid(room, []);
    expect(canStep(g, idx(g, c + 2, r), idx(g, c + 3, r))).toBe(false);
    const reach = reachableCells(g, idx(g, c, r));
    expect(reach[idx(g, c + 3, r)]).toBe(false);
  });
  it('without stairs nothing changes (full stacks still step NAV_STEP_MAX)', () => {
    expect(NAV_STEP_MAX).toBe(1);
    const { c, r } = spot(base());
    const g = buildWalkGrid(withCells(base(), { [`${c + 1},${r}`]: [dirt] }), []);
    expect(g.stair).toBeUndefined();
    expect(canStep(g, idx(g, c, r), idx(g, c + 1, r))).toBe(true);
  });
  it('the ground under the avatar ramps over a stair (low edge n - 1, middle n - 0.5, high edge n)', () => {
    const { c, r } = spot(base());
    const room = withCells(base(), { [`${c},${r}`]: [dirt, stair(0)], [`${c + 1},${r}`]: [dirt] });
    const x = (c + 0.5) * BUILD_CELL;
    expect(groundLevelAt(room, { x, y: (r + 1) * BUILD_CELL - 0.001 })).toBeCloseTo(1, 2); // south = back (low) edge
    expect(groundLevelAt(room, { x, y: (r + 0.5) * BUILD_CELL })).toBeCloseTo(1.5, 5);
    expect(groundLevelAt(room, { x, y: r * BUILD_CELL })).toBeCloseTo(2, 5); // north = high edge
    expect(groundLevelAt(room, { x: (c + 1.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL })).toBe(1);
  });
});

describe('placing, turning and breaking stairs', () => {
  it('placeBlock keeps the facing (default north); nothing goes on top of a stair', () => {
    const s0 = rich();
    const room = hotel(s0);
    const { c, r } = spot(room);
    const s1 = placeBlock(s0, room.id, c, r, 'oak_stairs', 10, free, undefined, undefined, 2);
    expect(s1.ok).toBe(true);
    if (!s1.ok) return;
    expect(blockStack(hotel(s1.state), c, r)).toEqual([{ id: 'oak_stairs', hits: 0, hitAt: 10, facing: 2 }]);
    expect(s1.state.player.materials.oak_stairs).toBe(4);
    const def = placeBlock(s0, room.id, c, r, 'plank_stairs', 10, free);
    expect(def.ok && blockStack(hotel(def.state), c, r)[0]!.facing).toBe(0);
    // a full block never carries a facing
    const d = placeBlock(s0, room.id, c, r, 'dirt', 10, free, undefined, undefined, 3);
    expect(d.ok && 'facing' in blockStack(hotel(d.state), c, r)[0]!).toBe(false);
    // on top of the stair: refused for blocks, stairs and seeds alike
    expect(placeBlock(s1.state, room.id, c, r, 'dirt', 11, free)).toEqual({ ok: false, problem: 'stairs' });
    expect(placeBlock(s1.state, room.id, c, r, 'oak_stairs', 11, free)).toEqual({ ok: false, problem: 'stairs' });
    // a stair goes on top of a full stack
    if (!d.ok) return;
    const onTop = placeBlock(d.state, room.id, c, r, 'oak_stairs', 11, free, undefined, undefined, 1);
    expect(onTop.ok && cellWalkLevel(hotel(onTop.state), c, r)).toBe(1.5);
  });
  it('the old refusals hold: not on the door zone, not off the floor, never shutting the door off', () => {
    const s = rich();
    const room = hotel(s);
    const door = doorZoneRect(room);
    const dc = Math.floor(door.x / BUILD_CELL);
    const dr = Math.floor(door.y / BUILD_CELL);
    const t = getBlockType('oak_stairs');
    expect(blockProblem(room, s.items, t, dc, dr, free)).toBe('door');
    expect(blockProblem(room, s.items, t, -1, 0, free)).toBe('floor');
    // a wall of stairs right in front of the door (all cells of the row above the door zone) is refused somewhere along it
    let state = s;
    let refused = false;
    for (let c = 0; c < room.w / BUILD_CELL; c++) {
      const res = placeBlock(state, room.id, c, dr - 1, 'oak_stairs', 10, free);
      if (res.ok) state = res.state;
      else if (res.problem === 'door_blocked') refused = true;
      if ((state.player.materials.oak_stairs ?? 0) < 1) state = applyChange(state, { reason: 'debug', materials: { oak_stairs: 5 } }, 0)!;
    }
    expect(refused).toBe(true);
  });
  it('rotateStair turns it clockwise, only a stair, only in reach', () => {
    const s0 = rich();
    const room = hotel(s0);
    const { c, r } = spot(room);
    const placed = placeBlock(s0, room.id, c, r, 'oak_stairs', 10, free, undefined, undefined, 3);
    if (!placed.ok) throw new Error('place');
    const turned = rotateStair(placed.state, room.id, c, r, { from: null });
    expect(turned.ok && topStair(hotel(turned.state), c, r)).toBe(0);
    expect(turned.ok && turned.state.player.materials).toEqual(placed.state.player.materials);
    expect(rotateStair(placed.state, room.id, c + 1, r, { from: null })).toEqual({ ok: false, problem: 'no_block' });
    const far = { x: (c + 10.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL };
    expect(rotateStair(placed.state, room.id, c, r, { from: far })).toEqual({ ok: false, problem: 'reach' });
  });
  it('a punch breaks a stair like any block and it can drop itself; LR1: gems by the break table (rng 0 = the gem roll hits, 1 gem)', () => {
    const s0 = rich();
    const room = hotel(s0);
    const { c, r } = spot(room);
    const placed = placeBlock(s0, room.id, c, r, 'plank_stairs', 10, free, undefined, undefined, 1);
    if (!placed.ok) throw new Error('place');
    const zero: Rng = () => 0;
    let state = placed.state;
    let last: ReturnType<typeof hitBlock> | null = null;
    for (let i = 0; i < getBlockType('plank_stairs').hardness; i++) {
      last = hitBlock(state, room.id, c, r, 1000 + i * 1000, i * 1000, zero, null);
      if (!last.ok) throw new Error(last.problem);
      state = last.state;
    }
    expect(last!.ok && last!.kind).toBe('broken');
    expect(blockStack(hotel(state), c, r)).toEqual([]);
    expect(last!.ok && last!.kind === 'broken' && last!.drops.materials.plank_stairs).toBe(1);
    expect(last!.ok && last!.kind === 'broken' && last!.drops.gems).toBe(1);
  });
  it('stairFacingFrom: the stair rises away from the avatar', () => {
    const at = (c: number, r: number) => ({ x: (c + 0.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL });
    expect(stairFacingFrom(at(5, 6), 5, 5)).toBe(0); // avatar south -> rises north
    expect(stairFacingFrom(at(4, 5), 5, 5)).toBe(1);
    expect(stairFacingFrom(at(5, 4), 5, 5)).toBe(2);
    expect(stairFacingFrom(at(6, 5), 5, 5)).toBe(3);
    expect(stairFacingFrom(null, 5, 5)).toBe(0);
  });
});
