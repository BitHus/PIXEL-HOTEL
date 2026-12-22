// OP-1 (owner 17 Dec: "everything must be perfect in a starter tavern"): every starter layout is neat on the data. Chairs face a table
// square on and sit mirror-even about its middle (no pinwheel); a rug never lies half under a piece; nothing overlaps. Old untouched
// starter groups are tidied once (starterTidy.ts); a moved piece never is.
import { describe, expect, it } from 'vitest';
import { canPlace, footprintRect, getFurnitureType, poseAtCell } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { furnishInn } from './innFurnishing.ts';
import { createNewPlayer, OPENING_BEFORE_22DEC, DEFAULT_NEW_PLAYER } from './newPlayer.ts';
import { shapesFor } from './room.ts';
import { TIDY_MARK, tidyStarterInn } from './starterTidy.ts';
import { openAnnexStart } from './tavernTest.ts';
import type { Facing, FurnitureItem, Rect } from './types.ts';

const STEP: Record<Facing, [number, number]> = { down: [0, 1], up: [0, -1], right: [1, 0], left: [-1, 0] };
const MIRROR: Record<Facing, Facing> = { down: 'down', up: 'up', right: 'left', left: 'right' };
const inside = (a: Rect, b: Rect): boolean => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const rect = (i: FurnitureItem): Rect => footprintRect(i, getFurnitureType(i.typeId));
const isTable = (i: FurnitureItem): boolean => /table/.test(i.typeId) && !/prep|stall/.test(i.typeId);

/** Every way the floor pieces of one room are not neat (empty = neat). */
function untidy(state: GameState, roomId: number): string[] {
  const room = state.rooms.find((r) => r.id === roomId)!;
  const floor = state.items.filter((i) => i.roomId === roomId && i.onItemUid === null && !getFurnitureType(i.typeId).wall);
  const out: string[] = [];
  for (const i of floor) {
    if (!canPlace(room, floor.filter((o) => o !== i), getFurnitureType(i.typeId), i.x, i.y, i.facing)) out.push(`${i.typeId}@${i.x},${i.y} does not fit`);
  }
  const tables = floor.filter(isTable);
  for (const c of floor.filter((i) => i.typeId === 'chair')) {
    const r = rect(c);
    const [dx, dy] = STEP[c.facing];
    const front = { x: r.x + dx * r.w, y: r.y + dy * r.h, w: r.w, h: r.h };
    const t = tables.find((tb) => inside(front, rect(tb)));
    if (!t) {
      out.push(`chair@${c.x},${c.y} ${c.facing} faces no table`);
      continue;
    }
    // Mirror-even about the table's middle (x): the chair's twin across the middle stands there too, turned the mirror way.
    const tr = rect(t);
    const mx = 2 * (tr.x + tr.w / 2) - (r.x + r.w / 2);
    const twin = floor.some((o) => o.typeId === 'chair' && o.facing === MIRROR[c.facing] && rect(o).x + rect(o).w / 2 === mx && rect(o).y === r.y);
    // OWNER 22 DEC: a new tavern has ONE chair; an only chair at the table's end needs no twin.
    const alone = floor.filter((o) => o.typeId === 'chair' && inside({ x: rect(o).x + STEP[o.facing][0] * 32, y: rect(o).y + STEP[o.facing][1] * 32, w: 32, h: 32 }, tr)).length === 1;
    if (!twin && !alone) out.push(`chair@${c.x},${c.y} ${c.facing} has no twin across its ${t.typeId}`);
  }
  for (const rug of floor.filter((i) => !getFurnitureType(i.typeId).blocks)) {
    const rr = rect(rug);
    for (const o of floor.filter((i) => i !== rug && getFurnitureType(i.typeId).blocks)) {
      const or = rect(o);
      if (overlap(rr, or) && !inside(or, rr)) out.push(`${rug.typeId}@${rug.x},${rug.y} lies half under ${o.typeId}@${o.x},${o.y}`);
      if (isTable(o) && inside(or, rr) && (or.x * 2 + or.w !== rr.x * 2 + rr.w || or.y * 2 + or.h !== rr.y * 2 + rr.h)) out.push(`${rug.typeId} is not centred under ${o.typeId}`);
    }
  }
  return out;
}

describe('starter layouts are neat (OP-1)', () => {
  for (const shape of shapesFor('shop').map((s) => s.id)) {
    it(`a new ${shape} tavern`, () => {
      const s = createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape: shape }, 0);
      expect(untidy(s, s.tavern.roomId)).toEqual([]);
    });
  }
  it('the furnished apart tavern (opening furniture)', () => {
    const s = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
    expect(s.items.length).toBeGreaterThan(createNewPlayer(OPENING_BEFORE_22DEC, 0).items.length);
    expect(untidy(s, s.tavern.roomId)).toEqual([]);
  });
  it('an old open-annex tavern laid out from the shape start spots', () => {
    const s = openAnnexStart();
    expect(untidy(s, s.tavern.roomId)).toEqual([]);
  });
  it('the start room of a new save (hotel) holds nothing untidy', () => {
    const s = createNewPlayer(OPENING_BEFORE_22DEC, 0);
    expect(untidy(s, s.player.hotelRoomId)).toEqual([]);
  });
});

describe('tidyStarterInn (old untouched starter groups, once)', () => {
  const fresh = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
  const roomId = fresh.tavern.roomId;
  const pose = (typeId: string, c: number, r: number, facing: Facing = 'down') => ({ ...poseAtCell(getFurnitureType(typeId), facing, c, r), facing });
  /** The tavern as the old starter data laid it out: the pinwheel chairs and the rug under the round table. */
  function oldLayout(): GameState {
    const back = fresh.items.find((i) => i.roomId === roomId && i.typeId === 'chair' && i.facing === 'down' && i.y === 352 && i.x === 208)!;
    const moves = new Map<string, { x: number; y: number; facing: Facing }>([
      [`chair@208,352`, { x: 208, y: 416, facing: 'up' }],
      [`chair@${pose('chair', 14, 10).x},${pose('chair', 14, 10).y}`, pose('chair', 12, 11, 'right')],
      [`chair@${pose('chair', 13, 13, 'up').x},${pose('chair', 13, 13, 'up').y}`, pose('chair', 15, 12, 'left')],
      [`rug@${pose('rug', 1, 12).x},${pose('rug', 1, 12).y}`, pose('rug', 13, 11)],
    ]);
    expect(back).toBeDefined();
    return { ...fresh, items: fresh.items.map((i) => (i.roomId === roomId && i.onItemUid === null && moves.has(`${i.typeId}@${i.x},${i.y}`) ? { ...i, ...moves.get(`${i.typeId}@${i.x},${i.y}`)! } : i)) };
  }

  it('moves the old pinwheel chairs and the rug to the new neat poses, nothing else', () => {
    const old = oldLayout();
    expect(untidy(old, roomId).length).toBeGreaterThan(0);
    const tidy = tidyStarterInn(old, 5);
    expect(untidy(tidy, roomId)).toEqual([]);
    expect(tidy.items.map((i) => [i.uid, i.typeId, i.x, i.y, i.facing]).sort()).toEqual(fresh.items.map((i) => [i.uid, i.typeId, i.x, i.y, i.facing]).sort());
    expect(tidy.player.seen[TIDY_MARK]).toBeDefined();
    expect(tidyStarterInn(tidy, 6)).toBe(tidy);
  });

  it('leaves a group the player touched alone (a moved table keeps its chairs where they are)', () => {
    const old = oldLayout();
    const table = old.items.find((i) => i.roomId === roomId && i.typeId === 'table')!;
    const moved = { ...old, items: old.items.map((i) => (i === table ? { ...i, x: i.x + 32 * 6 } : i)) };
    const after = tidyStarterInn(moved, 5);
    const front = (s: GameState) => s.items.find((i) => i.roomId === roomId && i.typeId === 'chair' && i.facing === 'up' && i.x === 208);
    expect(front(after)).toEqual(front(moved));
  });

  it('a new save has nothing to tidy: only the mark is set', () => {
    const after = tidyStarterInn(fresh, 5);
    expect(after.items).toBe(fresh.items);
  });
});
