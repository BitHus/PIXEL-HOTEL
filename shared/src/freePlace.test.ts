// FP1 (owner 4 Dec): small decor and wall pieces are placed FREE; furniture stays on the 32 px grid.
import { describe, expect, it } from 'vitest';
import { BUILD_CELL, PLACE_FREE_GAP, PLACE_FREE_ROT_STEP, SAVE_VERSION, WALL_BAND, WALL_WINDOWS_FREE_BACK } from './config.ts';
import {
  FURNITURE_TYPES, behindPoint, canPlace, canStandFree, clampToTop, footprintRect, getFurnitureType, itemBlockers, moveItem, pickUpItem, poseAtCell,
  ridersOf, roomBlockers, snapToSurface, staffSpotRects, topRect,
} from './furniture.ts';
import { canHangOnSide, planSideWall, snapFreeCentre, snapStep } from './freePlace.ts';
import { PLACE_FREE_ALSO, PLACE_FREE_NEVER, hasStationRole, nextRot, placeFreeExpected, smallDecorByRule } from './placeFreeRule.ts';
import { cancelPlacing, confirmPlacing, moveGhost, planGhost, rotateGhost, rotateInPlace, startMovePlacing, startNewPlacing, type PlacingSession } from './placing.ts';
import { createRoom, doorZoneRect } from './room.ts';
import { buildNavGrid, cellAt, isCellFree } from './nav.ts';
import { tavernAppeal } from './appeal.ts';
import { wallPieces, wallRuns, wallSpanOf } from './wallFaces.ts';
import type { Facing, FurnitureItem } from './types.ts';

const room = createRoom(1, 'hotel', 1, 1); // 18 x 12 cells (576 x 384), door zone x 256..320, y 320..384
const T = getFurnitureType;
let nextUid = 1;
const item = (typeId: string, x: number, y: number, extra: Partial<FurnitureItem> = {}): FurnitureItem => ({ uid: nextUid++, typeId, ownerId: 1, roomId: room.id, x, y, facing: 'down', onItemUid: null, ...extra });
const atCell = (typeId: string, col: number, row: number, facing: Facing = 'down'): FurnitureItem => {
  const p = poseAtCell(T(typeId), facing, col, row);
  return item(typeId, p.x, p.y, { facing });
};
/** A ghost of a bag item aimed at `center`. */
const ghost = (typeId: string, x: number, y: number, extra: Partial<PlacingSession> = {}): PlacingSession => ({ ...startNewPlacing(typeId, { x, y }, null), ...extra });
const owner = { ownerId: 1, newUid: () => 9000 + nextUid++ };

describe('FP1 data: which types are placed free', () => {
  it('the data flag follows the rule of thumb and the listed exceptions', () => {
    const wrong = FURNITURE_TYPES.filter((t) => (t.placeFree === true) !== placeFreeExpected(t)).map((t) => t.id);
    expect(wrong).toEqual([]);
    for (const id of [...PLACE_FREE_NEVER, ...PLACE_FREE_ALSO]) expect(() => T(id)).not.toThrow();
    // An exception is listed only where it changes something.
    for (const id of PLACE_FREE_NEVER) expect(smallDecorByRule(T(id)), id).toBe(true);
    for (const id of PLACE_FREE_ALSO) expect(smallDecorByRule(T(id)), id).toBe(false);
  });

  it('small decor is free: the candle, mugs, pots, books, toys, coins and every wall piece', () => {
    for (const id of ['candle_stand', 'candelabra', 'lamp', 'plant', 'potted_flowers', 'clay_jug', 'claw_mini_mug', 'claw_gold_tankard', 'claw_plush_cat', 'claw_toy_castle', 'visitors_book', 'coin_gold', 'banner', 'wall_torch', 'dartboard']) {
      expect(T(id).placeFree, id).toBe(true);
    }
    expect(FURNITURE_TYPES.filter((t) => t.wall && !t.placeFree).map((t) => t.id)).toEqual([]);
    expect(FURNITURE_TYPES.filter((t) => t.placeFree).length).toBe(282); // 30 Dec: + 42 wall trophies, one per fish (fishTrophyTypes.ts); + the porthole tank. THE CALM MINE: + bug_jar. 29 Dec: + 21 of the colour sets. 28 Dec: + 26 of the bakehouse, lodge, armoury, alchemy sets (small floor pieces and wall pieces). KITCHEN CHAIN: + pressed_wheat. RB4: + jewel_plinth; MI-15: + the 8 Hearth Supper pieces; MI-9: + the 12 claw prizes; MI-13: + 19 pressed blooms + 8 wild curios. MI-11: + rain_barrel, crop_crates, picket_fence, bird_bath, bee_skep, sundial. BEACH + beacon_bottle. MI-14: + 8 Bard's Corner pieces (all but the stage boards); D10: + 4 place regulars' keepsakes (canary cage, bottle boat, dice cup, boot planter); MI-7: + rod_rack, buoy_lamp, boot_planter, bait_barrel, shell_chime, ship_in_bottle, tide_clock; MI-5: + 8 lodge pieces (pick_rack, coal_scuttle, deep_lamp, split_geode, canary_cage, winch, ore_sampler, mithril_lantern); MI-1: + night_candle, warming_pan; RF: + ringbearer_hand, prospector_pan, gilded_vault_door, jewel_window; RG2: + 5 regulars' keepsakes (the flour barrel is floor furniture); TP1: + 25 trophies (22 sets + 3 Pocket Barrels); TW0: + market_scales, market_lantern_sign; C5: + curio_shelf, best_catch_plaque; RT2: + shard_lantern, shard_reliquary
  });

  it('furniture, seats, stations, surfaces and rugs stay on the grid', () => {
    for (const id of ['chair', 'table', 'bar', 'register', 'tap_stand', 'stove', 'brewing_barrel', 'keg_rack', 'rug', 'bed', 'bar_stool', 'pet_basket', 'step_block', 'claw_cabinet']) {
      expect(T(id).placeFree ?? false, id).toBe(false);
    }
    for (const t of FURNITURE_TYPES.filter((x) => x.placeFree)) {
      expect(t.sittable || t.seats.length > 0 || t.surface || hasStationRole(t), t.id).toBe(false);
      expect(t.facings, t.id).toEqual(['down']); // a free piece turns by degrees, not by facings
      if (!t.wall) expect(t.w <= BUILD_CELL && t.d <= BUILD_CELL, t.id).toBe(true);
    }
  });

  it('every surface has a top with a height; shelves, cases and the mantel have a top without being a surface', () => {
    for (const t of FURNITURE_TYPES.filter((x) => x.surface)) expect(t.top?.h ?? 0, t.id).toBeGreaterThan(0);
    for (const id of ['bookshelf', 'shelf', 'pantry', 'wine_rack', 'display_case', 'stone_fireplace', 'straw_bale']) {
      expect(T(id).surface, id).toBe(false);
      expect(T(id).top?.h ?? 0, id).toBeGreaterThan(0);
    }
    for (const t of FURNITURE_TYPES.filter((x) => x.top)) {
      expect(t.wall || t.onSurface || t.placeFree, t.id).toBeFalsy();
      const r = topRect({ x: 320, y: 320, facing: 'down' }, t)!;
      const fp = footprintRect({ x: 320, y: 320, facing: 'down' }, t);
      expect(r.x >= fp.x && r.y >= fp.y && r.x + r.w <= fp.x + fp.w && r.y + r.h <= fp.y + fp.h, t.id).toBe(true);
    }
  });
});

describe('FP1 the floor: any 4 px point', () => {
  it('a candle stands anywhere on the floor, off the grid', () => {
    for (const [x, y] of [[100, 100], [44, 212], [20, 20], [556, 364], [300, 300]] as const) {
      const p = planGhost(room, [], ghost('candle_stand', x, y));
      expect(p, `${x},${y}`).toMatchObject({ ok: true, onItemUid: null, x, y: y + 16 });
    }
  });

  it('snaps to 4 px, to whole px with Shift, to the middle of the cell with Snap to grid', () => {
    expect(planGhost(room, [], ghost('candle_stand', 101.4, 98.2))).toMatchObject({ x: 100, y: 100 + 16 });
    expect(planGhost(room, [], ghost('candle_stand', 101.4, 98.2), false)).toMatchObject({ x: 101, y: 98 + 16 });
    expect(planGhost(room, [], ghost('candle_stand', 101.4, 98.2), 'grid')).toMatchObject({ x: 112, y: 112 + 16, ok: true });
    expect([snapStep(true), snapStep(false), snapStep('grid')]).toEqual([4, 1, 16]);
    expect(snapFreeCentre({ x: 64, y: 95.9 }, 'grid')).toEqual({ x: 80, y: 80 });
  });

  it('never off the floor, on the door zone or on a staff spot', () => {
    expect(planGhost(room, [], ghost('candle_stand', 2, 100)).ok).toBe(false); // its small foot sticks out
    expect(planGhost(room, [], ghost('candle_stand', -20, 100)).ok).toBe(false);
    const dz = doorZoneRect(room);
    expect(planGhost(room, [], ghost('candle_stand', dz.x + 20, dz.y + 20)).ok).toBe(false);
    expect(planGhost(room, [], ghost('candle_stand', dz.x - 8, dz.y + 20)).ok).toBe(true);
    const shop = createRoom(2, 'shop', 1, 1);
    const bar = { ...atCell('bar', 6, 9), roomId: shop.id };
    const spot = behindPoint(bar, T('bar'));
    expect(staffSpotRects([bar], shop.id)).toHaveLength(1);
    expect(canStandFree(shop, [bar], T('candle_stand'), spot)).toBe(false);
    expect(canStandFree(shop, [bar], T('candle_stand'), { x: spot.x + 48, y: spot.y })).toBe(true);
  });

  it('its middle never sits inside something that blocks walking (a chair, a block), next to it is fine', () => {
    const chair = atCell('chair', 5, 5); // 160..192
    expect(planGhost(room, [chair], ghost('candle_stand', 176, 176)).ok).toBe(false);
    expect(planGhost(room, [chair], ghost('candle_stand', 164, 188)).ok).toBe(false);
    expect(planGhost(room, [chair], ghost('candle_stand', 196, 176)).ok).toBe(true); // overlaps the chair a little: fine
    const blocked = { ...room, blocks: { '8,8': [{ id: 'dirt' as const, hits: 0, hitAt: 0 }] } };
    expect(planGhost(blocked, [], ghost('candle_stand', 272, 272)).ok).toBe(false);
  });

  it('free pieces may touch and overlap a little, never sit in each other', () => {
    const a = item('candle_stand', 200, 216);
    expect(planGhost(room, [a], ghost('lamp', 200, 200)).ok).toBe(false);
    expect(planGhost(room, [a], ghost('lamp', 200 + PLACE_FREE_GAP - 4, 200)).ok).toBe(false);
    expect(planGhost(room, [a], ghost('lamp', 200 + PLACE_FREE_GAP, 200)).ok).toBe(true);
    // Moving a piece does not count itself.
    expect(planGhost(room, [a], startMovePlacing(a)).ok).toBe(true);
  });

  it('blocks no walking: not in the nav blockers, guests and the avatar walk through', () => {
    const candle = item('candle_stand', 200, 216);
    const lamp = atCell('lamp', 3, 3); // an old save: a lamp on a cell
    const chair = atCell('chair', 10, 3);
    expect(itemBlockers([candle, lamp, chair], room.id)).toEqual([footprintRect(chair, T('chair'))]);
    const grid = buildNavGrid(room, roomBlockers(room, [candle, lamp, chair]));
    const c = cellAt(grid, { x: 200, y: 200 });
    expect(isCellFree(grid, c.c, c.r)).toBe(true);
    expect(isCellFree(grid, 3, 3)).toBe(true);
    expect(isCellFree(grid, 10, 3)).toBe(false);
  });

  it('furniture stays on the grid and never lands on small decor', () => {
    const candle = item('candle_stand', 200, 216); // middle 200,200 = cell 6,6
    expect(canPlace(room, [candle], T('table'), ...xy('table', 6, 6), 'down')).toBe(false);
    expect(canPlace(room, [candle], T('table'), ...xy('table', 7, 6), 'down')).toBe(true);
    expect(canPlace(room, [candle], T('rug'), ...xy('rug', 5, 5), 'down')).toBe(true); // a rug lies under anything
    expect(planGhost(room, [], ghost('chair', 100, 100))).toMatchObject({ x: 112, y: 128, ok: true }); // whole cells, as before
    expect(planGhost(room, [], ghost('chair', 100, 100)).rot).toBeUndefined();
  });

  it('counts for appeal exactly as before', () => {
    const shop = createRoom(2, 'shop', 1, 1);
    const on = (x: number, y: number, extra: Partial<FurnitureItem> = {}): FurnitureItem => ({ ...item('candelabra', x, y, extra), roomId: shop.id });
    expect(tavernAppeal(shop, [on(112, 256)])).toBe(tavernAppeal(shop, [on(101, 263, { rot: 45 })]));
    expect(tavernAppeal(shop, [on(112, 256)])).toBeGreaterThan(tavernAppeal(shop, []));
  });
});

const xy = (typeId: string, col: number, row: number): [number, number] => {
  const p = poseAtCell(T(typeId), 'down', col, row);
  return [p.x, p.y];
};

describe('FP1 tops: on any surface top, at any point', () => {
  const table = atCell('table', 6, 5); // footprint x 192..256, y 160..192

  it('a candle goes ON the table under it, at the point (not on a cell)', () => {
    const p = planGhost(room, [table], ghost('candle_stand', 212, 172));
    expect(p).toMatchObject({ ok: true, onItemUid: table.uid, x: 212, y: 172 + 16 });
    // Near the edge its middle is kept on the top.
    expect(planGhost(room, [table], ghost('candle_stand', 194, 162))).toMatchObject({ ok: true, onItemUid: table.uid, x: 198, y: 166 + 16 });
  });

  it('a mug stands anywhere on a one-cell bar piece; the register and the taps keep their place', () => {
    const shop = createRoom(2, 'shop', 1, 1);
    const bar = { ...atCell('bar', 6, 9), roomId: shop.id }; // 192..224, 288..320
    const bar2 = { ...atCell('bar', 7, 9), roomId: shop.id };
    for (const [x, y] of [[200, 296], [216, 312], [208, 304]] as const) {
      expect(planGhost(shop, [bar, bar2], ghost('claw_mini_mug', x, y)), `${x},${y}`).toMatchObject({ ok: true, onItemUid: bar.uid, x, y: y + 16 });
    }
    const till = { ...item('register', 240, 320, { onItemUid: bar2.uid }), roomId: shop.id };
    expect(planGhost(shop, [bar, bar2, till], ghost('claw_mini_mug', 240, 304)).ok).toBe(false);
    expect(planGhost(shop, [bar, bar2, till], ghost('claw_mini_mug', 208, 304)).ok).toBe(true);
    // The structural pieces still sit on the bar's cells.
    expect(snapToSurface(shop, [bar, bar2], T('register'), 200, 316, 'down')).toEqual({ x: 208, y: 320, onItemUid: bar.uid });
  });

  it('shelves, cases and the mantel take small decor on their top rectangle; the register does not', () => {
    const shelf = atCell('bookshelf', 6, 5);
    const top = topRect(shelf, T('bookshelf'))!;
    const p = planGhost(room, [shelf], ghost('claw_plush_cat', 250, 188)); // over the plant end and the front edge: pulled onto the top
    expect(p).toMatchObject({ ok: true, onItemUid: shelf.uid });
    expect(p.x).toBeLessThanOrEqual(top.x + top.w);
    expect(p.y - 16).toBeLessThanOrEqual(top.y + top.h);
    expect(snapToSurface(room, [shelf], T('register'), 208, 192, 'down')).toBeNull();
    const fire = atCell('stone_fireplace', 10, 5, 'down');
    const mantel = topRect(fire, T('stone_fireplace'))!;
    expect(mantel).toEqual({ x: fire.x - 32, y: fire.y - 14, w: 64, h: 11 });
    expect(planGhost(room, [fire], ghost('candle_stand', fire.x - 20, fire.y - 26))).toMatchObject({ ok: true, onItemUid: fire.uid, x: fire.x - 20, y: fire.y - 8.5 + 16 });
  });

  it('a top turns with its piece', () => {
    const t = T('bookshelf');
    const down = topRect({ x: 320, y: 320, facing: 'down' }, t)!;
    const right = topRect({ ...poseAtCell(t, 'right', 9, 8) }, t)!;
    expect([right.w, right.h]).toEqual([down.h, down.w]);
    const fp = footprintRect(poseAtCell(t, 'right', 9, 8), t);
    expect(right.x >= fp.x && right.x + right.w <= fp.x + fp.w && right.y >= fp.y && right.y + right.h <= fp.y + fp.h).toBe(true);
    expect(clampToTop({ x: 0, y: 0, w: 8, h: 40 }, { x: 30, y: 30 })).toEqual({ x: 4, y: 30 });
  });

  it('one level only: nothing stands on a piece that stands on something; a blocker without a top refuses', () => {
    const candle = item('candle_stand', 212, 188, { onItemUid: table.uid });
    expect(topRect(candle, T('candle_stand'))).toBeNull();
    const stove = atCell('chair', 10, 5);
    expect(planGhost(room, [stove], ghost('candle_stand', stove.x, stove.y - 16)).ok).toBe(false);
  });

  it('two pieces on one top may touch, never sit in each other', () => {
    const a = item('candle_stand', 212, 188, { onItemUid: table.uid });
    expect(planGhost(room, [table, a], ghost('lamp', 212, 172)).ok).toBe(false);
    expect(planGhost(room, [table, a], ghost('lamp', 224, 172))).toMatchObject({ ok: true, onItemUid: table.uid });
  });
});

describe('FP1 picked-up and moved surfaces', () => {
  it('what stands on a table moves with it, keeps its spot and turn, and turns with the table', () => {
    const table = atCell('table', 6, 5);
    const candle = item('candle_stand', 204, 184, { onItemUid: table.uid, rot: 30 }); // middle 204,168: 12 right, 8 down of the top-left
    const to = poseAtCell(T('table'), 'down', 10, 7);
    const moved = moveItem([table, candle], table.uid, { ...to, roomId: room.id, onItemUid: null });
    expect(moved.find((i) => i.uid === candle.uid)).toMatchObject({ x: 320 + 12, y: 224 + 8 + 16, onItemUid: table.uid, roomId: room.id, rot: 30 });
    const turned = moveItem([table, candle], table.uid, { ...poseAtCell(T('table'), 'right', 6, 5), roomId: room.id, onItemUid: null });
    const c = turned.find((i) => i.uid === candle.uid)!;
    const top = topRect(turned.find((i) => i.uid === table.uid)!, T('table'))!;
    expect(c.rot).toBe(120);
    expect(c.x > top.x && c.x < top.x + top.w && c.y - 16 > top.y && c.y - 16 < top.y + top.h).toBe(true);
  });

  it('a picked-up table takes what stands on it back to the bag', () => {
    const table = atCell('table', 6, 5);
    const candle = item('candle_stand', 204, 184, { onItemUid: table.uid });
    const mug = item('claw_mini_mug', 240, 188, { onItemUid: table.uid });
    const floor = item('lamp', 100, 100);
    const back = pickUpItem([table, candle, mug, floor], table.uid);
    for (const u of [table.uid, candle.uid, mug.uid]) expect(back.find((i) => i.uid === u)).toMatchObject({ roomId: null, onItemUid: null });
    expect(back.find((i) => i.uid === floor.uid)).toMatchObject({ roomId: room.id });
    expect(ridersOf(back, table.uid)).toEqual([]);
  });

  it('a shelf with decor on top moves it along too; decor on a piece that loses its top goes to the bag', () => {
    const shelf = atCell('bookshelf', 6, 5);
    const cat = item('claw_plush_cat', 204, 188, { onItemUid: shelf.uid });
    const to = poseAtCell(T('bookshelf'), 'down', 10, 7);
    const moved = moveItem([shelf, cat], shelf.uid, { ...to, roomId: room.id, onItemUid: null });
    expect(moved.find((i) => i.uid === cat.uid)).toMatchObject({ x: 204 + 128, y: 188 + 64, onItemUid: shelf.uid });
    const gone = moveItem([shelf, cat], shelf.uid, { ...to, roomId: null, onItemUid: null });
    expect(gone.find((i) => i.uid === cat.uid)).toMatchObject({ roomId: null, onItemUid: null });
  });

  it('the ghost of a moved table plans with its riders (the grid move is unchanged)', () => {
    const table = atCell('table', 6, 5);
    const candle = item('candle_stand', 204, 184, { onItemUid: table.uid });
    const s = moveGhost(startMovePlacing(table), { x: 352, y: 240 });
    const next = confirmPlacing(room, [table, candle], s, owner)!;
    expect(next.find((i) => i.uid === table.uid)).toMatchObject({ x: 352, y: 256 });
    expect(next.find((i) => i.uid === candle.uid)).toMatchObject({ onItemUid: table.uid, roomId: room.id, x: 204 + 128, y: 184 + 64 });
  });
});

describe('FP1 turning: 15 degree steps for small decor, quarter turns for furniture', () => {
  it('a placed candle turns 15 degrees a tap, all the way round; Snap to grid turns to the next quarter', () => {
    let items: FurnitureItem[] = [item('candle_stand', 204, 216)];
    const uid = items[0]!.uid;
    items = rotateInPlace(room, items, uid)!;
    expect(items[0]).toMatchObject({ rot: PLACE_FREE_ROT_STEP, x: 204, y: 216, facing: 'down' });
    for (let i = 0; i < 23; i++) items = rotateInPlace(room, items, uid)!;
    expect(items[0]!.rot).toBeUndefined(); // 360 = 0: the field goes
    expect(rotateInPlace(room, [{ ...items[0]!, rot: 30 }], uid, undefined, true)![0]!.rot).toBe(90);
    expect([nextRot(undefined), nextRot(345), nextRot(40), nextRot(40, true), nextRot(270, true)]).toEqual([15, 0, 45, 90, 0]);
  });

  it('the ghost turns by degrees and the turn is stored when placed; furniture still turns by facing', () => {
    let s = ghost('candle_stand', 100, 100);
    s = rotateGhost(rotateGhost(s));
    expect(s).toMatchObject({ rot: 30, facing: 'down' });
    expect(planGhost(room, [], s)).toMatchObject({ ok: true, rot: 30 });
    const placed = confirmPlacing(room, [], s, owner)!;
    expect(placed[0]).toMatchObject({ typeId: 'candle_stand', rot: 30, x: 100, y: 116 });
    expect(confirmPlacing(room, [], ghost('candle_stand', 100, 100), owner)![0]!.rot).toBeUndefined();
    const chair = rotateGhost(ghost('chair', 100, 100));
    expect(chair.facing).toBe('right');
    expect(chair.rot).toBeUndefined();
    const c = atCell('chair', 3, 3);
    expect(rotateInPlace(room, [c], c.uid)![0]).toMatchObject({ facing: 'right' });
    expect(rotateInPlace(room, [c], c.uid)![0]!.rot).toBeUndefined();
  });

  it('a moved candle keeps its turn; cancel puts it back exactly', () => {
    const candle = item('candle_stand', 204, 216, { rot: 45 });
    const s = moveGhost(startMovePlacing(candle), { x: 300, y: 100 });
    expect(s.rot).toBe(45);
    const moved = confirmPlacing(room, [candle], s, owner)!;
    expect(moved[0]).toMatchObject({ x: 300, y: 116, rot: 45 });
    expect(cancelPlacing(moved, s)[0]).toEqual(candle);
  });
});

describe('FP1 wall pieces: along ANY wall face', () => {
  const runs = wallRuns(room);

  it('the room has a back, a front (split by the door), a left and a right wall', () => {
    expect(runs.filter((r) => r.side === 'back')).toMatchObject([{ line: 0, from: 0, to: 576 }]);
    expect(runs.filter((r) => r.side === 'front')).toMatchObject([{ line: 384, from: 0, to: 256 }, { line: 384, from: 320, to: 576 }]);
    expect(runs.filter((r) => r.side === 'left')).toMatchObject([{ line: 0, from: 0, to: 384 }]);
    expect(runs.filter((r) => r.side === 'right')).toMatchObject([{ line: 576, from: 0, to: 384 }]);
    // One wall piece per open floor edge, the door's two cells left out; every fourth piece has a window (never in a cellar).
    expect(wallPieces(room)).toHaveLength(18 + 16 + 12 + 12);
    expect(wallPieces(room).filter((p) => p.window).length).toBeGreaterThan(8);
    expect(wallPieces(createRoom(3, 'cellar', 1, 1)).some((p) => p.window)).toBe(false);
  });

  it('a banner hangs on the right wall, at a free height, at a 4 px point', () => {
    const s = ghost('kings_banner', 570, 201.6, { side: 'right', mid: 32 });
    const p = planGhost(room, [], s);
    expect(p).toMatchObject({ ok: true, wallSide: 'right', x: 576, y: 200, z: 4, onItemUid: null });
    const placed = confirmPlacing(room, [], s, owner)!;
    expect(placed[0]).toMatchObject({ typeId: 'kings_banner', wallSide: 'right', x: 576, y: 200, z: 4 });
    // A small pennant has room to go up and down (the free height range is the wall band).
    const low = planGhost(room, [], ghost('claw_pennant', 570, 100, { side: 'right', mid: 15 }));
    const high = planGhost(room, [], ghost('claw_pennant', 570, 100, { side: 'right', mid: 60 }));
    expect([low.z, high.z, high.ok]).toEqual([0, WALL_BAND - 30, true]);
  });

  it('slides along the wall so it stays on it, and never hangs over the front door', () => {
    expect(planGhost(room, [], ghost('kings_banner', 576, 2, { side: 'right', mid: 30 }))).toMatchObject({ ok: true, y: 16 });
    expect(planGhost(room, [], ghost('claw_pennant', 250, 384, { side: 'front', mid: 0 }))).toMatchObject({ ok: true, wallSide: 'front', x: 244, y: 384 });
    expect(canHangOnSide(room, [], T('claw_pennant'), 'front', 384, 288, 0)).toBe(false); // the doorway is no wall
    expect(canHangOnSide(room, [], T('claw_pennant'), 'front', 384, 250, 0)).toBe(false); // half over the gap
    expect(canHangOnSide(room, [], T('claw_pennant'), 'left', 300, 100, 0)).toBe(false); // no wall on that line
  });

  it('never over a window on the side and front walls (curtains may); the back walls keep their old spots (WALL_WINDOWS_FREE_BACK)', () => {
    const left = runs.find((r) => r.side === 'left')!;
    const w = left.windows[0]!;
    const mid = (w.from + w.to) / 2;
    expect(canHangOnSide(room, [], T('kings_banner'), 'left', 0, mid, 0)).toBe(false);
    expect(canHangOnSide(room, [], T('window_curtains'), 'left', 0, mid, 0)).toBe(true);
    expect(canHangOnSide(room, [], T('claw_pennant'), 'left', 0, mid, 0)).toBe(true); // a low pennant under the sill
    expect(canHangOnSide(room, [], T('claw_pennant'), 'left', 0, mid, 20)).toBe(false);
    const back = runs.find((r) => r.side === 'back')!;
    const bw = back.windows[1]!;
    expect(canPlace(room, [], T('kings_banner'), (bw.from + bw.to) / 2, 0, 'down')).toBe(!WALL_WINDOWS_FREE_BACK);
    expect(canPlace(room, [], T('window_curtains'), (bw.from + bw.to) / 2, 0, 'down')).toBe(true);
    expect(canPlace(room, [], T('kings_banner'), bw.to + 20, 0, 'down')).toBe(true);
    const front = runs.find((r) => r.side === 'front')!;
    expect(canHangOnSide(room, [], T('kings_banner'), 'front', 384, (front.windows[0]!.from + front.windows[0]!.to) / 2, 0)).toBe(false);
  });

  it('two wall pieces never overlap on one wall; the same spot on another wall is free', () => {
    const a = item('kings_banner', 576, 200, { wallSide: 'right', z: 0 });
    expect(planSideWall(room, [a], T('kings_banner'), 'right', { x: 576, y: 216 }, 30).ok).toBe(false);
    expect(planSideWall(room, [a], T('kings_banner'), 'right', { x: 576, y: 232 }, 30).ok).toBe(true);
    expect(canPlace(room, [a], T('kings_banner'), 500, 0, 'down')).toBe(true); // the back wall near the corner
    const back = item('kings_banner', 500, 0);
    expect(planSideWall(room, [back], T('kings_banner'), 'right', { x: 576, y: 16 }, 30).ok).toBe(true);
    expect(wallSpanOf(room, back, T('kings_banner'))).toMatchObject({ side: 'back', line: 0, from: 484, to: 516, z0: 0 });
  });

  it('a piece moves from a side wall to the back wall and back; cancel restores the side', () => {
    const a = item('kings_banner', 576, 200, { wallSide: 'right', z: 4 });
    const start = startMovePlacing(a);
    expect(start).toMatchObject({ side: 'right', center: { x: 576, y: 200 }, mid: 4 + 59 / 2 });
    expect(planGhost(room, [a], start)).toMatchObject({ ok: true, x: 576, y: 200, z: 4 });
    const { side: _s, mid: _m, ...plain } = start;
    const toBack = { ...plain, center: { x: 484, y: -30 } };
    const moved = confirmPlacing(room, [a], toBack, owner)!;
    expect(moved[0]!.wallSide).toBeUndefined();
    expect(moved[0]!.z).toBeUndefined();
    expect(moved[0]).toMatchObject({ x: 484, y: 0 });
    expect(cancelPlacing(moved, start)[0]).toEqual(a);
    // A wall piece never turns and never lands on the floor or a table.
    expect(rotateInPlace(room, [a], a.uid)).toBeNull();
    expect(planGhost(room, [a], ghost('kings_banner', 300, 200)).onItemUid).toBeNull();
  });

  it('a wall piece blocks nothing on the floor', () => {
    const a = item('kings_banner', 576, 200, { wallSide: 'right', z: 0 });
    expect(itemBlockers([a], room.id)).toEqual([]);
    expect(canPlace(room, [a], T('chair'), ...xy('chair', 17, 6), 'down')).toBe(true);
  });
});

describe('FP1 save', () => {
  it('SAVE 54: items may carry rot, wallSide and z', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(54);
  });
});
