import { describe, expect, it } from 'vitest';
import { placeBlock } from './blocks.ts';
import { undoClose, undoLeftMs, undoNote, undoOpen, undoRoomLine, type UndoLine, type UndoNote } from './blockUndo.ts';
import { BLOCK_UNDO_MAX_CELLS, BLOCK_UNDO_MS } from './config/blocks.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { blockStack } from './room.ts';
import { realmKit } from './realm/testKit.ts';
import { undoRealmLine } from './realm/undo.ts';
import { placeRealmBlock } from './realm/place.ts';
import { plantRealmTree } from './realm/trees.ts';
import { kindOf } from './realm/grid.ts';
import { ledgerMaterials } from './testState.ts';

const note = (over: Partial<UndoNote> = {}): UndoNote => ({ where: 'room', roomId: 1, blockId: 'dirt', cell: { x: 0, y: 0, z: 0 }, at: 1000, extend: false, ...over });

describe('undo window (pure)', () => {
  it('a new line holds one cell and is open for BLOCK_UNDO_MS after its last block', () => {
    const l = undoNote(null, note());
    expect(l.cells).toHaveLength(1);
    expect(undoOpen(l, 1000 + BLOCK_UNDO_MS - 1)).toBe(true);
    expect(undoOpen(l, 1000 + BLOCK_UNDO_MS)).toBe(false);
    expect(undoLeftMs(l, 1000 + 2000)).toBe(BLOCK_UNDO_MS - 2000);
    expect(undoLeftMs(l, 99999)).toBe(0);
    expect(undoLeftMs(null, 0)).toBe(0);
  });

  it('a hold-line extends: every block moves the window, the whole line goes together', () => {
    let l = undoNote(null, note());
    l = undoNote(l, note({ extend: true, at: 4000, cell: { x: 1, y: 0, z: 0 } }));
    l = undoNote(l, note({ extend: true, at: 8000, cell: { x: 2, y: 0, z: 0 } }));
    expect(l.cells).toHaveLength(3);
    expect(l.startedAt).toBe(1000);
    expect(undoOpen(l, 8000 + BLOCK_UNDO_MS - 1)).toBe(true);
  });

  it('a tap, a closed line, another block or another place starts a new line', () => {
    const l = undoNote(null, note());
    expect(undoNote(l, note({ extend: false, at: 1100, cell: { x: 5, y: 0, z: 0 } })).cells).toHaveLength(1);
    expect(undoNote(undoClose(l), note({ extend: true, at: 1100 })).cells).toHaveLength(1);
    expect(undoNote(l, note({ extend: true, at: 1100, blockId: 'stone' })).cells).toHaveLength(1);
    expect(undoNote(l, note({ extend: true, at: 1100, where: 'realm' })).cells).toHaveLength(1);
    expect(undoNote(l, note({ extend: true, at: 1100, roomId: 2 })).cells).toHaveLength(1);
  });

  it('an expired line is not extended; the cap starts a new line', () => {
    const l = undoNote(null, note());
    expect(undoNote(l, note({ extend: true, at: 1000 + BLOCK_UNDO_MS + 1 })).cells).toHaveLength(1);
    let big: UndoLine | null = null;
    for (let i = 0; i < BLOCK_UNDO_MAX_CELLS + 1; i++) big = undoNote(big, note({ extend: true, at: 1000 + i, cell: { x: i, y: 0, z: 0 } }));
    expect(big!.cells).toHaveLength(1);
  });
});

const rich = (): GameState => applyChange(createNewPlayer(undefined, 0), { reason: 'debug', gems: 100, materials: { dirt: 20, stone: 5 } }, 0)!;

describe('undoRoomLine', () => {
  const put = (s: GameState, c: number, r: number, id = 'dirt'): GameState => {
    const res = placeBlock(s, s.player.hotelRoomId, c, r, id, 10, { standing: [], from: null });
    if (!res.ok) throw new Error(res.problem);
    return res.state;
  };
  const hotelOf = (s: GameState) => s.rooms.find((r) => r.id === s.player.hotelRoomId)!;

  it('takes a placed line back: the bag is whole again, one block_return entry, no gems', () => {
    let s = rich();
    const bag = s.player.materials.dirt ?? 0;
    const gems = s.player.wallet.gems;
    // Find 3 cells in a row that accept blocks.
    const cells: { x: number; y: number; z: number }[] = [];
    for (let c = 0; c < 20 && cells.length < 3; c++) {
      const res = placeBlock(s, s.player.hotelRoomId, c, 3, 'dirt', 10, { standing: [], from: null });
      if (res.ok) {
        s = res.state;
        cells.push({ x: c, y: 0, z: 3 });
      }
    }
    expect(cells.length).toBe(3);
    expect(s.player.materials.dirt).toBe(bag - 3);
    const u = undoRoomLine(s, s.player.hotelRoomId, cells, 'dirt', 20);
    expect(u.returned).toBe(3);
    expect(u.skipped).toBe(0);
    expect(u.state.player.materials.dirt).toBe(bag);
    expect(u.state.player.wallet.gems).toBe(gems);
    expect(u.state.ledger.at(-1)!.reason).toBe('block_return');
    expect(ledgerMaterials(u.state).dirt).toBe(bag);
    expect(u.state.player.seen).toEqual(s.player.seen); // AUDIT 27 DEC: no new find in the Book
    for (const c of cells) expect(blockStack(hotelOf(u.state), c.x, c.z)).toHaveLength(0);
  });

  it('only the top of a stack goes; a cell that changed since is skipped and keeps its block', () => {
    let s = rich();
    let c0 = -1;
    for (let c = 0; c < 20; c++) if (placeBlock(s, s.player.hotelRoomId, c, 3, 'dirt', 10, { standing: [], from: null }).ok) { c0 = c; break; }
    s = put(s, c0, 3); // bottom (not part of the line)
    s = put(s, c0, 3, 'stone'); // the line's block on top
    const u = undoRoomLine(s, s.player.hotelRoomId, [{ x: c0, y: 1, z: 3 }], 'stone', 20);
    expect(u.returned).toBe(1);
    expect(blockStack(hotelOf(u.state), c0, 3).map((b) => b.id)).toEqual(['dirt']);
    // A wrong block id on top, or a stale height, is left alone.
    expect(undoRoomLine(s, s.player.hotelRoomId, [{ x: c0, y: 1, z: 3 }], 'dirt', 20).returned).toBe(0);
    expect(undoRoomLine(s, s.player.hotelRoomId, [{ x: c0, y: 0, z: 3 }], 'stone', 20).skipped).toBe(1);
  });

  it('refuses a room that is not yours', () => {
    const s = rich();
    const u = undoRoomLine(s, 99999, [{ x: 0, y: 0, z: 0 }], 'dirt', 1);
    expect(u.returned).toBe(0);
    expect(u.state).toBe(s);
  });
});

describe('undoRealmLine', () => {
  it('takes placed realm blocks back through the ledger and leaves terrain alone', () => {
    const { s, g, ground, body } = realmKit();
    const bag = s.player.materials.dirt ?? 0;
    const up = [0, 1, 0] as const;
    const r1 = placeRealmBlock(s, g, { ...ground, n: up }, 'dirt', 100, body);
    if (!r1.ok) throw new Error(r1.problem);
    const cell = r1.cell;
    const u = undoRealmLine(r1.state, g, [{ x: cell.x, y: cell.y, z: cell.z }, { x: ground.x, y: ground.y, z: ground.z }], 'dirt', 200);
    expect(u.returned).toBe(1); // the placed one; the terrain cell under it is never taken
    expect(u.skipped).toBe(1);
    expect(u.state.player.materials.dirt).toBe(bag);
    expect(kindOf(g, cell.x, cell.y, cell.z)).toBe('air');
    expect(u.changed.length).toBeGreaterThan(0);
    expect(u.state.player.seen).toEqual(r1.state.player.seen);
    expect(u.state.ledger.at(-1)!.reason).toBe('block_return');
  });

  it('AUDIT 27 DEC: the block under a young tree stays, tree and sapling with it', () => {
    const { s, g, ground, body } = realmKit({ dirt: 3, oak_sapling: 1 });
    const put = placeRealmBlock(s, g, { ...ground, n: [0, 1, 0] }, 'dirt', 100, body);
    if (!put.ok) throw new Error(put.problem);
    const tree = plantRealmTree(put.state, g, put.cell, 'oak_sapling', 200, body);
    if (!tree.ok) throw new Error(tree.problem);
    const u = undoRealmLine(tree.state, g, [put.cell], 'dirt', 300);
    expect(u).toMatchObject({ returned: 0, skipped: 1 });
    expect(u.state).toBe(tree.state);
    expect(kindOf(g, put.cell.x, put.cell.y, put.cell.z)).toBe('dirt');
  });
});
