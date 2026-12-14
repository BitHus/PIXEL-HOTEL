import { describe, expect, it } from 'vitest';
import { cellProblem, placeBlock } from './blocks.ts';
import { getBlockType } from './blockTypes.ts';
import { BALL_ROLL_CELLS, BUILD_CELL, TOY_WALL_LEVEL } from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { buildWalkGrid } from './navHeights.ts';
import { findPath } from './nav.ts';
import { createNewPlayer } from './newPlayer.ts';
import { blockKey, blockStack, type Room } from './room.ts';
import { cellWalkLevel, groundLevelAt } from './stairs.ts';
import { campfireSeats, kickBall, kickDirection, toggleDoor } from './toyActions.ts';
import { isTapToy, roomTapToyAt, toyWalkLevel } from './toyBlocks.ts';
import type { BlockId, Point } from './types.ts';

const start = (): GameState =>
  applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { toy_door: 3, kick_ball: 3, campfire_block: 3, stone: 9 } }, 0)!;
const hotelOf = (s: GameState): Room => s.rooms.find((r) => r.id === s.player.hotelRoomId)!;
const mid = (c: number, r: number): Point => ({ x: (c + 0.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL });
const free = { standing: [] as Point[], from: null };

/** A row of `n` cells in the hotel where a block may stand on each (no door zone, all floor). */
function freeRow(s: GameState, n: number): { c: number; r: number } {
  const room = hotelOf(s);
  const t = getBlockType('stone');
  for (let r = 2; r < 40; r++)
    for (let c = 1; c < 40; c++) {
      let ok = true;
      for (let i = 0; i < n && ok; i++) ok = cellProblem(room, s.items, t.placeIn, c + i, r, free) === null && cellProblem(room, s.items, t.placeIn, c + i, r + 1, free) === null;
      if (ok) return { c, r };
    }
  throw new Error('no free row');
}

function put(s: GameState, c: number, r: number, id: BlockId): GameState {
  const res = placeBlock(s, s.player.hotelRoomId, c, r, id, 10, free);
  if (!res.ok) throw new Error(`placing ${id} at ${c},${r}: ${res.problem}`);
  return res.state;
}

describe('D7 toy blocks: data and walk levels', () => {
  it('door, ball and campfire are tap toys; the others are not', () => {
    expect(['toy_door', 'kick_ball', 'campfire_block'].every((id) => isTapToy(id))).toBe(true);
    expect(['song_block', 'call_bell', 'lantern_block', 'stone', null].some((id) => isTapToy(id))).toBe(false);
  });

  it('a shut door, a ball and a fire are walls for the player; an open door is walked through at the level under it', () => {
    let s = start();
    const { c, r } = freeRow(s, 4);
    s = put(s, c, r, 'toy_door');
    s = put(s, c + 1, r, 'kick_ball');
    s = put(s, c + 2, r, 'campfire_block');
    s = put(s, c + 3, r, 'stone');
    s = put(s, c + 3, r, 'toy_door');
    let room = hotelOf(s);
    expect(roomTapToyAt(room, c, r)).toBe('door');
    for (const x of [c, c + 1, c + 2, c + 3]) expect(cellWalkLevel(room, x, r)).toBe(TOY_WALL_LEVEL);
    const opened = toggleDoor(s, room.id, c, r, free);
    const opened2 = opened.ok ? toggleDoor(opened.state, room.id, c + 3, r, free) : opened;
    expect(opened2.ok).toBe(true);
    room = hotelOf(opened2.ok ? opened2.state : s);
    expect(cellWalkLevel(room, c, r)).toBe(0);
    expect(cellWalkLevel(room, c + 3, r)).toBe(1); // on a stone: walk through at the stone's top
    expect(groundLevelAt(room, mid(c, r))).toBe(0);
    expect(toyWalkLevel(room, c + 4, r)).toBeNull();
    // The player's grid: the open door cell is a step of 0, so a path goes through it.
    const grid = buildWalkGrid(room, opened2.ok ? opened2.state.items : []);
    expect(grid.level?.[r * grid.cols + c]).toBe(0);
  });

  it('nothing goes on top of a toy (no block, no plant): no_top', () => {
    let s = start();
    const { c, r } = freeRow(s, 1);
    s = put(s, c, r, 'kick_ball');
    const res = placeBlock(s, s.player.hotelRoomId, c, r, 'stone', 10, free);
    expect(res).toEqual({ ok: false, problem: 'no_top' });
  });
});

describe('D7 the door', () => {
  it('opens and shuts; never shuts on an avatar standing in it; nothing in the bag changes', () => {
    let s = start();
    const { c, r } = freeRow(s, 1);
    s = put(s, c, r, 'toy_door');
    const room = hotelOf(s);
    const open = toggleDoor(s, room.id, c, r, free);
    expect(open.ok && open.open).toBe(true);
    if (!open.ok) return;
    expect(blockStack(hotelOf(open.state), c, r)[0]!.open).toBe(true);
    expect(open.state.player.materials).toEqual(s.player.materials);
    expect(toggleDoor(open.state, room.id, c, r, { standing: [mid(c, r)], from: null })).toEqual({ ok: false, problem: 'shut_on_you' });
    expect(toggleDoor(open.state, room.id, c, r, { standing: [], from: mid(c, r) })).toEqual({ ok: false, problem: 'shut_on_you' });
    const shut = toggleDoor(open.state, room.id, c, r, free);
    expect(shut.ok && shut.open).toBe(false);
    if (shut.ok) expect('open' in blockStack(hotelOf(shut.state), c, r)[0]!).toBe(false); // absent = shut, as old saves
  });

  it('refuses another block, out of reach, and another player\'s room', () => {
    let s = start();
    const { c, r } = freeRow(s, 2);
    s = put(s, c, r, 'toy_door');
    s = put(s, c + 1, r, 'stone');
    const id = s.player.hotelRoomId;
    expect(toggleDoor(s, id, c + 1, r, free)).toEqual({ ok: false, problem: 'no_block' });
    expect(toggleDoor(s, id, c, r, { standing: [], from: mid(c + 30, r + 30) })).toEqual({ ok: false, problem: 'reach' });
    expect(toggleDoor(s, 99999, c, r, free)).toEqual({ ok: false, problem: 'not_owner' });
  });
});

describe('D7 the kick ball', () => {
  it('rolls away from the kicker along the dominant axis, at most BALL_ROLL_CELLS cells', () => {
    expect(kickDirection(mid(2, 5), 3, 5)).toEqual({ dc: 1, dr: 0 });
    expect(kickDirection(mid(4, 5), 3, 5)).toEqual({ dc: -1, dr: 0 });
    expect(kickDirection(mid(3, 7), 3, 5)).toEqual({ dc: 0, dr: -1 });
    let s = start();
    const { c, r } = freeRow(s, BALL_ROLL_CELLS + 3);
    s = put(s, c + 1, r, 'kick_ball');
    const res = kickBall(s, s.player.hotelRoomId, c + 1, r, mid(c, r), { standing: [] });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.cells).toBe(BALL_ROLL_CELLS);
    expect(res.to).toEqual({ c: c + 1 + BALL_ROLL_CELLS, r });
    const room = hotelOf(res.state);
    expect(blockStack(room, c + 1, r)).toHaveLength(0);
    expect(roomTapToyAt(room, res.to.c, res.to.r)).toBe('ball');
    expect(res.state.player.materials).toEqual(s.player.materials);
  });

  it('stops before a block, and is stuck (state unchanged) against one or on a stack', () => {
    let s = start();
    const { c, r } = freeRow(s, 5);
    s = put(s, c + 1, r, 'kick_ball');
    s = put(s, c + 3, r, 'stone');
    const id = s.player.hotelRoomId;
    const one = kickBall(s, id, c + 1, r, mid(c, r), { standing: [] });
    expect(one.ok && one.cells).toBe(1);
    if (!one.ok) return;
    const stuck = kickBall(one.state, id, c + 2, r, mid(c + 1, r), { standing: [] });
    expect(stuck.ok && stuck.cells).toBe(0);
    if (stuck.ok) expect(stuck.state).toBe(one.state);
    // A ball on a stone stays put.
    let t = start();
    t = put(t, c, r, 'stone');
    t = put(t, c, r, 'kick_ball');
    const high = kickBall(t, id, c, r, mid(c - 1, r), { standing: [] });
    expect(high.ok && high.cells).toBe(0);
  });

  it('never rolls under a standing avatar', () => {
    let s = start();
    const { c, r } = freeRow(s, 5);
    s = put(s, c + 1, r, 'kick_ball');
    const res = kickBall(s, s.player.hotelRoomId, c + 1, r, mid(c, r), { standing: [mid(c + 3, r)] });
    expect(res.ok && res.cells).toBe(1);
  });

  it('a ball anywhere (property): a kick keeps one ball, on a free floor cell, within BALL_ROLL_CELLS on one axis', () => {
    const base = start();
    const { c, r } = freeRow(base, 1);
    const s0 = put(base, c, r, 'kick_ball');
    const id = s0.player.hotelRoomId;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const res = kickBall(s0, id, c, r, mid(c + dx, r + dy), { standing: [] });
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      const balls = Object.entries(hotelOf(res.state).blocks).filter(([, st]) => st.some((b) => b.id === 'kick_ball'));
      expect(balls).toHaveLength(1);
      expect(balls[0]![0]).toBe(blockKey(res.to.c, res.to.r));
      expect(Math.abs(res.to.c - c) + Math.abs(res.to.r - r)).toBe(res.cells);
      expect(res.to.c === c || res.to.r === r).toBe(true);
      expect(res.cells).toBeLessThanOrEqual(BALL_ROLL_CELLS);
    }
  });
});

describe('D7 the campfire', () => {
  it('offers its free sides, nearest the player first, each facing the fire; a walk reaches one', () => {
    let s = start();
    const { c, r } = freeRow(s, 3);
    s = put(s, c + 1, r, 'campfire_block');
    s = put(s, c + 2, r, 'stone');
    const room = hotelOf(s);
    const grid = buildWalkGrid(room, s.items);
    const from = mid(c - 2, r);
    const seats = campfireSeats(room, grid, c + 1, r, from);
    expect(seats.length).toBeGreaterThanOrEqual(1);
    expect(seats.some((x) => x.c === c + 2)).toBe(false); // the stone side is taken
    expect(seats[0]).toMatchObject({ c, r, face: { dc: 1, dr: 0 } });
    for (const x of seats) expect(x.c + x.face.dc === c + 1 && x.r + x.face.dr === r).toBe(true);
    expect(findPath(grid, from, seats[0]!.at)).not.toBeNull();
    expect(campfireSeats(room, grid, c + 2, r, from)).toEqual([]); // not a campfire
  });
});
