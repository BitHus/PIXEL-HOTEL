// TAVERN CLUTTER 18 DEC (owner: "the kitchen corner is full, things stand inside each other, the walls have items inside each other";
// owner rule: every placement makes physical sense: seats stand on the floor, never on a table or a bar; wall items only on walls; nothing
// stands inside something else). Every tavern a player can get without building anything is checked on the data: a new game (every tavern
// shape, levels 1 to 3), the furnished apart tavern (opening furniture), the 18 Dec kitchen tidy of an old furnished save, an old open-annex
// tavern and both answers of the 'Rearrange for me / Keep mine' offer.
import { describe, expect, it } from 'vitest';
import { footprintRect, getFurnitureType, wallItemRect } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { furnishInn } from './innFurnishing.ts';
import { ovenCells, piecesInOven } from './kitchenFixtures.ts';
import { createNewPlayer, OPENING_BEFORE_22DEC, DEFAULT_NEW_PLAYER } from './newPlayer.ts';
import { cellOnFloor, roomAtLevel, shapesFor, type Room } from './room.ts';
import { readSave } from './save.ts';
import { FRONT_TIDY_MARK, KITCHEN_TIDY_MARK, tidyFront19, tidyKitchen18 } from './starterTidy.ts';
import { chooseTavernLayout } from './tavernLayout.ts';
import { openAnnexStart } from './tavernTest.ts';
import type { FurnitureItem, Rect } from './types.ts';

const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (a: Rect, b: Rect): boolean => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
const name = (i: FurnitureItem): string => `${i.typeId}#${i.uid}@${i.x},${i.y}`;
const isSeat = (i: FurnitureItem): boolean => {
  const t = getFurnitureType(i.typeId);
  return t.seats.length > 0 && !t.surface && t.servedFromBehind !== true && !t.wall;
};

/** Everything in one room that does not make physical sense; [] = good. */
export function clutter(state: Pick<GameState, 'items'>, room: Room): string[] {
  const here = state.items.filter((i) => i.roomId === room.id);
  const out: string[] = [];
  const floor = here.filter((i) => i.onItemUid === null && !getFurnitureType(i.typeId).wall);
  const solid = floor.filter((i) => getFurnitureType(i.typeId).blocks);
  // Nothing stands inside something else (rugs lie flat under things: they are not solid).
  for (const [k, a] of solid.entries()) {
    for (const b of solid.slice(k + 1)) {
      if (overlap(footprintRect(a, getFurnitureType(a.typeId)), footprintRect(b, getFurnitureType(b.typeId)))) out.push(`${name(a)} stands inside ${name(b)}`);
    }
  }
  // Seats stand on the floor: never ridden on a piece, never on a surface (table, bar, prep table).
  for (const s of here.filter(isSeat)) {
    if (s.onItemUid !== null) out.push(`${name(s)} is a seat on another piece`);
    const fp = footprintRect(s, getFurnitureType(s.typeId));
    for (const o of floor) {
      const ot = getFurnitureType(o.typeId);
      if (o === s || !(ot.surface || ot.servedFromBehind === true)) continue;
      if (overlap(fp, footprintRect(o, ot))) out.push(`${name(s)} is a seat on ${name(o)}`);
    }
  }
  // A rider stands within the piece it rides on, and that piece carries things (a surface or a bar piece).
  for (const r of here.filter((i) => i.onItemUid !== null)) {
    const host = here.find((o) => o.uid === r.onItemUid);
    const ht = host ? getFurnitureType(host.typeId) : null;
    if (!host || !ht || !(ht.surface || ht.servedFromBehind === true)) {
      out.push(`${name(r)} rides on nothing that carries`);
      continue;
    }
    if (!inside(footprintRect(r, getFurnitureType(r.typeId)), footprintRect(host, ht))) out.push(`${name(r)} hangs over the edge of ${name(host)}`);
  }
  // Wall items only on walls, never inside each other.
  const wall = here.filter((i) => getFurnitureType(i.typeId).wall);
  for (const w of wall) if (w.onItemUid !== null) out.push(`${name(w)} is a wall item on a piece`);
  for (const [k, a] of wall.entries()) {
    for (const b of wall.slice(k + 1)) if (overlap(wallItemRect(a, getFurnitureType(a.typeId)), wallItemRect(b, getFurnitureType(b.typeId)))) out.push(`${name(a)} hangs inside ${name(b)}`);
  }
  // The kitchen's built-in bread oven keeps its cells.
  for (const p of piecesInOven(room, state.items)) out.push(`${name(p)} stands inside the bread oven`);
  return out;
}

const tavernOf = (s: GameState): Room => s.rooms.find((r) => r.id === s.tavern.roomId)!;

describe('tavern start layouts make physical sense (TAVERN CLUTTER 18 DEC)', () => {
  for (const shape of shapesFor('shop').map((s) => s.id)) {
    for (const level of [1, 2, 3] as const) {
      it(`a new ${shape} tavern at level ${level}`, () => {
        const s = createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape: shape }, 0);
        expect(clutter(s, roomAtLevel(tavernOf(s), level))).toEqual([]);
      });
    }
  }
  for (const level of [1, 2, 3] as const) {
    it(`the furnished apart tavern (opening furniture) at level ${level}`, () => {
      const s = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
      expect(s.items.length).toBeGreaterThan(30);
      expect(clutter(s, roomAtLevel(tavernOf(s), level))).toEqual([]);
    });
  }
  it('the kitchen oven has its cells and a new furnished tavern leaves them free', () => {
    const s = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
    expect(ovenCells(tavernOf(s))).toEqual([[10, 0], [10, 1]]);
    expect(piecesInOven(tavernOf(s), s.items)).toEqual([]);
  });
  it('an old open-annex tavern from the shape start spots', () => {
    const s = openAnnexStart();
    expect(clutter(s, tavernOf(s))).toEqual([]);
  });
  for (const mode of ['keep', 'rearrange'] as const) {
    it(`the old tavern after '${mode === 'keep' ? 'Keep mine' : 'Rearrange for me'}'`, () => {
      const r = readSave(JSON.stringify({ version: 55, savedAt: 1, state: openAnnexStart() }));
      if (!r.ok) throw new Error('load');
      const s = chooseTavernLayout(r.state, mode, 5)!;
      expect(clutter(s, tavernOf(s))).toEqual([]);
    });
  }
  it('the clutter check catches a chair on a table, a piece inside another, a wall item inside another and a piece in the oven', () => {
    const s = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
    const room = tavernOf(s);
    const table = s.items.find((i) => i.typeId === 'table' && i.roomId === room.id)!;
    const chair = s.items.find((i) => i.typeId === 'chair' && i.roomId === room.id)!;
    const prep = s.items.find((i) => i.typeId === 'prep_table')!;
    const bad = { items: s.items.map((i) => (i === chair ? { ...i, x: table.x, y: table.y } : i === prep ? { ...i, x: 352, y: 32 } : i)) };
    const found = clutter(bad, room).join('\n');
    expect(found).toMatch(/chair#\d+.* is a seat on table/);
    expect(found).toMatch(/(table|chair)#\d+\S* stands inside (chair|table)/);
    expect(found).toMatch(/prep_table#\d+.* stands inside the bread oven/);
    const shelf = (uid: number, x: number) => ({ uid, typeId: 'mug_shelf', ownerId: 1, roomId: room.id, x, y: 56, facing: 'down' as const, onItemUid: null });
    expect(clutter({ items: [...s.items, shelf(900, 208), shelf(901, 216)] }, room).join('\n')).toMatch(/hangs inside/);
  });
});

describe('kitchen tidy 18 Dec (an old furnished apart tavern, once)', () => {
  /** The kitchen as the opening furniture laid it out before 18 Dec: stove on cells 12-13, prep table in the oven corner, pantry on the west wall shelves. */
  function oldKitchen(): GameState {
    const s = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
    const pose = (id: string, x: number, y: number, facing: FurnitureItem['facing']) => (i: FurnitureItem) => (i.typeId === id ? { ...i, x, y, facing } : i);
    let items = s.items.map(pose('stove', 416, 32, 'down')).map(pose('prep_table', 352, 32, 'down')).map(pose('pantry', 336, 128, 'right'));
    items = items.filter(Boolean);
    return { ...s, items, player: { ...s.player, seen: Object.fromEntries(Object.entries(s.player.seen).filter(([k]) => k !== KITCHEN_TIDY_MARK)) } };
  }
  it('the old layout is cluttered (the prep table stands in the oven)', () => {
    const old = oldKitchen();
    expect(clutter(old, tavernOf(old)).join('\n')).toMatch(/bread oven/);
  });
  it('moves the untouched stove, prep table and pantry to the new poses, nothing else; once', () => {
    const old = oldKitchen();
    const after = tidyFront19(tidyKitchen18(old, 5), 5);
    expect(clutter(after, tavernOf(after))).toEqual([]);
    const fresh = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
    const sig = (st: GameState) => st.items.map((i) => [i.uid, i.typeId, i.x, i.y, i.facing].join(':')).sort();
    expect(sig(after)).toEqual(sig(fresh));
    expect(after.player.seen[KITCHEN_TIDY_MARK]).toBeDefined();
    expect(tidyKitchen18(after, 6)).toBe(after);
  });
  it('a kitchen the player changed stays as it is (only the mark is set)', () => {
    const old = oldKitchen();
    const moved = { ...old, items: old.items.map((i) => (i.typeId === 'pantry' ? { ...i, x: 336, y: 160 } : i)) };
    const after = tidyKitchen18(moved, 5);
    expect(after.items).toBe(moved.items);
    expect(after.player.seen[KITCHEN_TIDY_MARK]).toBeDefined();
  });
});

describe('front to view 19 Dec (opening pieces with a front show it in the first view)', () => {
  // TAVERN CLUTTER 19 DEC: the first view looks from the hall's front right (the east and south walls are cut away), so a cupboard, shelf,
  // sink, stove or prep table must face down or right AND stand with its back on a wall (the cell behind it is off the floor): no plain back
  // turned to the camera, nothing standing free in the room.
  const FRONTED = ['pantry', 'shelf', 'sink', 'stove', 'prep_table'];
  it('every fronted opening piece faces the first view with its back on a wall', () => {
    const s = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
    const room = tavernOf(s);
    const bad: string[] = [];
    for (const i of s.items.filter((x) => x.roomId === room.id && FRONTED.includes(x.typeId))) {
      const fp = footprintRect(i, getFurnitureType(i.typeId));
      const c0 = fp.x / 32;
      const r0 = fp.y / 32;
      const behind = i.facing === 'down' ? Array.from({ length: fp.w / 32 }, (_, k) => [c0 + k, r0 - 1]) : i.facing === 'right' ? Array.from({ length: fp.h / 32 }, (_, k) => [c0 - 1, r0 + k]) : null;
      if (!behind) bad.push(`${name(i)} turns its back to the first view`);
      else if (behind.some(([c, r]) => cellOnFloor(room, c!, r!))) bad.push(`${name(i)} stands free (no wall behind it)`);
    }
    expect(bad).toEqual([]);
  });
  /** A furnished tavern as the opening furniture laid it out from 18 Dec: the pantry on the east wall, the shelf free in the hall. */
  function oldFront(): GameState {
    const s = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
    const pose = (id: string, x: number, y: number, facing: FurnitureItem['facing']) => (i: FurnitureItem) => (i.typeId === id ? { ...i, x, y, facing } : i);
    const items = s.items.map(pose('pantry', 560, 128, 'left')).map(pose('shelf', 544, 256, 'down'));
    return { ...s, items, player: { ...s.player, seen: Object.fromEntries(Object.entries(s.player.seen).filter(([k]) => k !== FRONT_TIDY_MARK)) } };
  }
  it('moves an untouched pantry and shelf to the new poses, nothing else; once', () => {
    const after = tidyFront19(oldFront(), 5);
    expect(clutter(after, tavernOf(after))).toEqual([]);
    const fresh = furnishInn(createNewPlayer(OPENING_BEFORE_22DEC, 0), 1);
    const sig = (st: GameState) => st.items.map((i) => [i.uid, i.typeId, i.x, i.y, i.facing].join(':')).sort();
    expect(sig(after)).toEqual(sig(fresh));
    expect(after.player.seen[FRONT_TIDY_MARK]).toBeDefined();
    expect(tidyFront19(after, 6)).toBe(after);
  });
  it('a piece the player moved stays; the other untouched one still moves', () => {
    const old = oldFront();
    const moved = { ...old, items: old.items.map((i) => (i.typeId === 'shelf' ? { ...i, x: 544, y: 288 } : i)) };
    const after = tidyFront19(moved, 5);
    expect(after.items.find((i) => i.typeId === 'shelf')).toMatchObject({ x: 544, y: 288, facing: 'down' });
    expect(after.items.find((i) => i.typeId === 'pantry')).toMatchObject({ x: 336, y: 160, facing: 'right' });
  });
  it('a new game gets the mark without moving anything before the opening furniture', () => {
    const s = createNewPlayer(OPENING_BEFORE_22DEC, 0);
    const after = tidyFront19(s, 5);
    expect(after.items).toBe(s.items);
    expect(after.player.seen[FRONT_TIDY_MARK]).toBeDefined();
  });
});
