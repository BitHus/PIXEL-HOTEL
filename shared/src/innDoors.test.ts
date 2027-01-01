// Inn doors (step MB-2): the door data per shape and level, what may stand on a spot, guests, travel, clearing spots, the upgrade.

import { describe, expect, it } from 'vitest';
import { applyChange } from './ledger.ts';
import { blockProblem, placeBlock } from './blocks.ts';
import { getBlockType } from './blockTypes.ts';
import { canPlace, doorPoint, doorReachesMiddle, footprintRect, getFurnitureType, roomBlockers, staffZone } from './furniture.ts';
import { clearDoorSpots } from './innDoorClear.ts';
import { doorAt, doorTapAt, doorWalkPoint, innDoorFile, innDoorHint, innDoorSpotRects, innDoorHasSprite, innDoorSpots, innDoorWalkSpot, innDoorwayRects, innTravel, innTravelProblem } from './innDoors.ts';
import { buildNavGrid, cellAt, isCellFree, reachableCells } from './nav.ts';
import { configForChoice, createNewPlayer, DEFAULT_NEW_PLAYER } from './newPlayer.ts';
import { guestZones, npcGrid } from './npcNav.ts';
import { kitchenZone } from './kitchen.ts';
import { cellOnFloor, createRoom, doorZoneRect, rectsOverlap, roomAtLevel, shapesFor, type Room, type RoomKind } from './room.ts';
import { plantProblem } from './farm.ts';
import { upgradeRoom } from './economy.ts';
import { BUILD_CELL, WALL_BAND, type RoomLevel } from './config.ts';
import { ledgerMaterials } from './testState.ts';
import type { DungeonRun } from './dungeon/run.ts';
import type { GameState } from './gameState.ts';

const LEVELS: RoomLevel[] = [1, 2, 3];
const ctx = { standing: [], from: null };

/** A new game whose tavern has this shape (the start items stand where the shape says). */
function tavernOf(shape: string): GameState {
  return createNewPlayer({ ...configForChoice({ name: 'A', look: DEFAULT_NEW_PLAYER.look, hotelShape: 'square' })!, shopShape: shape }, 0); // tests only: the game itself always uses the one fixed tavern shape
}
const roomOfKind = (s: GameState, kind: RoomKind): Room => s.rooms.find((r) => r.kind === kind)!;
const shopShapes = shapesFor('shop').filter((s) => s.shopStart);

describe('Inn door data', () => {
  it('has one door in the suite, three in the tavern (suite, garden, cellar), one in the garden and the cellar, on every shape and level', () => {
    for (const sh of shapesFor('hotel')) for (const l of LEVELS) expect(innDoorSpots(createRoom(1, 'hotel', l, 1, sh.id)).map((d) => d.id)).toEqual(['suite_to_tavern']);
    for (const sh of shopShapes) for (const l of LEVELS) expect(innDoorSpots(createRoom(1, 'shop', l, 1, sh.id)).map((d) => d.id).sort()).toEqual(['tavern_to_cellar', 'tavern_to_garden', 'tavern_to_suite']);
    for (const l of LEVELS) expect(innDoorSpots(createRoom(1, 'farm', l, 1, 'farm')).map((d) => d.id)).toEqual(['garden_to_tavern']);
    for (const l of LEVELS) {
      expect(innDoorSpots(createRoom(1, 'cellar', l, 1)).map((d) => d.id)).toEqual(['cellar_to_tavern']);
    }
    expect(innDoorSpots(createRoom(1, 'lakeside', 1, 1, 'lakeside'))).toEqual([]);
  });

  it('links every door to the matching door of the other room (both ways)', () => {
    const { links } = innDoorFile();
    for (const [id, link] of Object.entries(links)) expect(links[link.arrive]?.arrive).toBe(id);
  });

  it('puts every spot on the floor in front of an up-facing floor edge (a back wall band), 2 x 1 cells, off the door zone and each other', () => {
    const all: Room[] = [
      ...shapesFor('hotel').flatMap((sh) => LEVELS.map((l) => createRoom(1, 'hotel', l, 1, sh.id))),
      ...shopShapes.flatMap((sh) => LEVELS.map((l) => createRoom(1, 'shop', l, 1, sh.id))),
      ...LEVELS.map((l) => createRoom(1, 'farm', l, 1, 'farm')),
      ...LEVELS.map((l) => createRoom(1, 'cellar', l, 1)),
    ];
    for (const room of all) {
      for (const d of innDoorSpots(room)) {
        expect(d.w).toBe(2);
        if (d.side === 'west') {
          // KITCHEN APART (SAVE 56): a west-wall door: 1 x 2 cells of floor with no floor left of them, off the door zone.
          expect(d.spot).toEqual({ x: d.col * BUILD_CELL, y: d.row * BUILD_CELL, w: BUILD_CELL, h: 2 * BUILD_CELL });
          for (let r = d.row; r < d.row + d.w; r++) {
            expect(cellOnFloor(room, d.col, r), `${room.kind} ${room.shape} L${room.level} ${d.id}`).toBe(true);
            expect(cellOnFloor(room, d.col - 1, r)).toBe(false);
          }
          expect(rectsOverlap(d.spot, doorZoneRect(room))).toBe(false);
          continue;
        }
        expect(d.spot).toEqual({ x: d.col * BUILD_CELL, y: d.row * BUILD_CELL, w: 2 * BUILD_CELL, h: BUILD_CELL });
        expect(d.doorway.h).toBe(WALL_BAND);
        for (let c = d.col; c < d.col + d.w; c++) {
          expect(cellOnFloor(room, c, d.row), `${room.kind} ${room.shape} L${room.level} ${d.id}`).toBe(true);
          expect(cellOnFloor(room, c, d.row - 1)).toBe(false);
        }
        expect(rectsOverlap(d.spot, doorZoneRect(room))).toBe(false);
      }
      const rects = innDoorSpotRects(room);
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(rectsOverlap(rects[i]!, rects[j]!)).toBe(false);
    }
  });

  it('keeps the spots off the kitchen zone, the bar and its staff spot and every start item of the tavern; they stay reachable from the main door', () => {
    for (const sh of shopShapes) {
      const s = tavernOf(sh.id);
      for (const l of LEVELS) {
        const grown = createRoom(roomOfKind(s, 'shop').id, 'shop', l, s.player.id, sh.id);
        const items = s.items.filter((i) => i.roomId === grown.id && i.onItemUid === null && !getFurnitureType(i.typeId).wall);
        const feet = items.map((i) => footprintRect(i, getFurnitureType(i.typeId)));
        const staff = items.filter((i) => getFurnitureType(i.typeId).servedFromBehind).map((i) => staffZone(i, getFurnitureType(i.typeId)));
        // R21-LAYOUT-1a: the cellar stairs' foot lies ON the staff strip behind the bar by design (walkable, nothing stands there).
        const zonesOf = (stairs: boolean): typeof feet => (stairs ? feet : [...feet, ...staff]);
        const kitchen = kitchenZone(grown);
        const grid = buildNavGrid(grown, roomBlockers(grown, s.items));
        const door = cellAt(grid, doorPoint(grown));
        const reach = reachableCells(grid, door.r * grid.cols + door.c);
        for (const d of innDoorSpots(grown)) {
          const spot = d.spot;
          expect(zonesOf(d.stairs === true).some((z) => rectsOverlap(spot, z)), `${sh.id} L${l}`).toBe(false);
          // KITCHEN-ABOVE (19 Nov): the cellar stairs are in the kitchen's back wall (staff only anyway); the suite and garden doors stay out of the kitchen.
          // KITCHEN APART (SAVE 56): the cellar door is in the brewhouse and the garden door in the kitchen room (both staff only); the suite door in the hall.
          const apart = grown.backRooms === 'apart';
          expect(kitchen !== null && rectsOverlap(spot, kitchen), `${sh.id} L${l} kitchen`).toBe(d.id === 'tavern_to_cellar' || (apart && d.id === 'tavern_to_garden'));
          for (let r = spot.y / BUILD_CELL; r < (spot.y + spot.h) / BUILD_CELL; r++) {
            for (let c = spot.x / BUILD_CELL; c < (spot.x + spot.w) / BUILD_CELL; c++) {
              expect(isCellFree(grid, c, r) && reach[r * grid.cols + c] === true, `${sh.id} L${l} reachable`).toBe(true);
            }
          }
        }
      }
    }
  });

  it('T15D-1: the land door walk spot (the guide ring) is on the garden door, next to its doorway, and reachable, in every tavern layout', () => {
    for (const sh of shopShapes) {
      const s = tavernOf(sh.id);
      const base = roomOfKind(s, 'shop');
      for (const l of LEVELS) {
        // The layout of a new game (apart back rooms on the square tavern, the annex above elsewhere) and the open annex of an older save.
        const grown = roomAtLevel(base, l);
        const { backRooms: _b, apartOffer: _o, ...annex } = grown;
        for (const room of base.backRooms === 'apart' ? [grown, roomAtLevel(annex as Room, l)] : [grown]) {
          const label = `${sh.id} L${l} ${room.backRooms ?? 'annex'}`;
          const at = innDoorWalkSpot(room, 'tavern_to_garden');
          expect(at, label).not.toBeNull();
          const door = innDoorSpots(room).find((d) => d.id === 'tavern_to_garden')!;
          expect(doorTapAt(room, at!)?.id, label).toBe('tavern_to_garden');
          expect(at!.x >= door.spot.x && at!.x < door.spot.x + door.spot.w && at!.y >= door.spot.y && at!.y < door.spot.y + door.spot.h, label).toBe(true);
          const items = room === grown ? s.items : [];
          const grid = buildNavGrid(room, roomBlockers(room, items));
          const main = cellAt(grid, doorPoint(room));
          const reach = reachableCells(grid, main.r * grid.cols + main.c);
          const c = cellAt(grid, at!);
          expect(isCellFree(grid, c.c, c.r) && reach[c.r * grid.cols + c.c] === true, `${label} reachable`).toBe(true);
        }
      }
    }
    expect(innDoorWalkSpot(createRoom(1, 'hotel', 1, 1, 'square'), 'tavern_to_garden')).toBeNull();
  });

  it('keeps the spots reachable in a new hotel room and a new farm', () => {
    const s = tavernOf('square_shop');
    for (const kind of ['hotel', 'farm'] as const) {
      const room = roomOfKind(s, kind);
      const grid = buildNavGrid(room, roomBlockers(room, s.items));
      const door = cellAt(grid, doorPoint(room));
      const reach = reachableCells(grid, door.r * grid.cols + door.c);
      for (const spot of innDoorSpotRects(room)) expect(reach[(spot.y / BUILD_CELL) * grid.cols + spot.x / BUILD_CELL]).toBe(true);
    }
  });

  it('finds the door at a cell', () => {
    const room = createRoom(1, 'farm', 1, 1, 'farm');
    const d = innDoorSpots(room)[0]!;
    expect(doorAt(room, { c: d.col, r: d.row })?.id).toBe('garden_to_tavern');
    expect(doorAt(room, { c: d.col + 1, r: d.row })?.id).toBe('garden_to_tavern');
    expect(doorAt(room, { c: d.col + 2, r: d.row })).toBeNull();
    expect(doorAt(room, { c: d.col, r: d.row + 1 })).toBeNull();
  });
});

describe('what may stand on a spot', () => {
  const s = tavernOf('square_shop');
  const hotel = roomOfKind(s, 'hotel');
  const farm = roomOfKind(s, 'farm');
  const shop = roomOfKind(s, 'shop');
  const spot = innDoorSpots(hotel)[0]!;

  it('refuses floor furniture on a spot (also a rug) and accepts the same piece next to it', () => {
    const chair = getFurnitureType('chair');
    const x = spot.col * BUILD_CELL + BUILD_CELL / 2;
    expect(canPlace(hotel, [], chair, x, (spot.row + 1) * BUILD_CELL, 'down')).toBe(false);
    expect(canPlace(hotel, [], getFurnitureType('rug'), x + BUILD_CELL, (spot.row + 2) * BUILD_CELL, 'down')).toBe(false);
    expect(canPlace(hotel, [], chair, x, (spot.row + 2) * BUILD_CELL, 'down')).toBe(true);
  });

  it('refuses a wall item over the doorway but takes one beside it', () => {
    const torch = getFurnitureType('wall_torch');
    const foot = spot.row * BUILD_CELL;
    expect(canPlace(hotel, [], torch, spot.spot.x + 32, foot, 'down')).toBe(false);
    expect(canPlace(hotel, [], torch, spot.spot.x - 64, foot, 'down')).toBe(true);
    expect(innDoorwayRects(hotel)[0]).toEqual(spot.doorway);
  });

  it('refuses a block (reason inn_door) and a plant on a spot', () => {
    expect(blockProblem(hotel, s.items, getBlockType('planks'), spot.col, spot.row, ctx)).toBe('inn_door');
    expect(blockProblem(hotel, s.items, getBlockType('planks'), spot.col + 1, spot.row, ctx)).toBe('inn_door');
    expect(blockProblem(hotel, s.items, getBlockType('planks'), spot.col + 2, spot.row, ctx)).toBeNull();
    const fd = innDoorSpots(farm)[0]!;
    const withSoil = { ...farm, floorCells: { ...farm.floorCells, [`${fd.col},${fd.row}`]: 'soil' } };
    expect(plantProblem(withSoil, s.items, fd.col, fd.row, ctx)).toBe('inn_door');
    const given = applyChange(s, { reason: 'debug', materials: { planks: 1 } }, 1)!;
    expect(placeBlock(given, hotel.id, spot.col, spot.row, 'planks', 1, ctx)).toEqual({ ok: false, problem: 'inn_door' });
    expect(shop.kind).toBe('shop');
  });

  it('keeps the door-zone rules: the door still reaches the middle with a spot free, and the door zone stays free', () => {
    for (const room of [hotel, shop, farm]) expect(doorReachesMiddle(room, roomBlockers(room, s.items))).toBe(true);
    const z = doorZoneRect(hotel);
    expect(canPlace(hotel, [], getFurnitureType('chair'), z.x + 16, z.y + 32, 'down')).toBe(false);
  });
});

describe('guests', () => {
  it('never path through the spots of the tavern', () => {
    const s = tavernOf('square_shop');
    const shop = roomOfKind(s, 'shop');
    const zones = guestZones(s.items, shop);
    for (const sp of innDoorSpotRects(shop)) expect(zones).toContainEqual(sp);
    const grid = npcGrid(buildNavGrid(shop, roomBlockers(shop, s.items)), zones);
    for (const sp of innDoorSpotRects(shop)) {
      for (let r = sp.y / BUILD_CELL; r < (sp.y + sp.h) / BUILD_CELL; r++) for (let c = sp.x / BUILD_CELL; c < (sp.x + sp.w) / BUILD_CELL; c++) expect(isCellFree(grid, c, r)).toBe(false);
    }
  });
});

describe('innTravel', () => {
  const s = tavernOf('square_shop');
  const hotel = roomOfKind(s, 'hotel');
  const shop = roomOfKind(s, 'shop');
  const farm = roomOfKind(s, 'farm');

  it('walks suite - tavern - garden and back, arriving on the matching door spot facing into the room', () => {
    const t = innTravel(s, hotel.id, 'suite_to_tavern')!;
    expect(t.roomId).toBe(shop.id);
    const arrive = innDoorSpots(shop).find((d) => d.id === 'tavern_to_suite')!;
    expect(t.cell).toEqual({ c: arrive.col, r: arrive.row });
    expect(t.point).toEqual({ x: arrive.spot.x + 16, y: arrive.spot.y + 16 });
    // KITCHEN APART (SAVE 56): the tavern's suite door is in the hall's west wall: you step in to the right.
    expect(arrive.side).toBe('west');
    expect(t.stepTo).toEqual({ x: t.point.x + BUILD_CELL, y: t.point.y });
    expect(t.facing).toBe('right');
    const back = innTravel(s, shop.id, 'tavern_to_suite')!;
    expect(back.stepTo).toEqual({ x: back.point.x, y: back.point.y + BUILD_CELL });
    expect(back.facing).toBe('down');
    expect(innTravel(s, shop.id, 'tavern_to_garden')?.roomId).toBe(farm.id);
    expect(innTravel(s, farm.id, 'garden_to_tavern')?.roomId).toBe(shop.id);
    expect(innTravel(s, shop.id, 'tavern_to_suite')?.roomId).toBe(hotel.id);
  });

  it('refuses a door that is not in this room, an unknown door and a missing room', () => {
    expect(innTravel(s, hotel.id, 'tavern_to_garden')).toBeNull();
    expect(innTravel(s, hotel.id, 'nope')).toBeNull();
    expect(innTravel(s, 999, 'suite_to_tavern')).toBeNull();
    expect(innTravel({ ...s, rooms: s.rooms.filter((r) => r.kind !== 'shop') }, hotel.id, 'suite_to_tavern')).toBeNull();
    expect(innTravelProblem(s, hotel.id, 'nope')).toBe('no_door');
    expect(innTravelProblem(s, hotel.id, 'suite_to_tavern')).toBeNull();
  });

  it('refuses during a dungeon or mine run and changes nothing', () => {
    const before = JSON.stringify(s);
    const running = { ...s, run: { floor: 1 } as unknown as DungeonRun };
    expect(innTravel(running, hotel.id, 'suite_to_tavern')).toBeNull();
    expect(innTravelProblem(running, hotel.id, 'suite_to_tavern')).toBe('in_run');
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('clearing door spots', () => {
  it('sends furniture, blocks and a plant on a spot back to the bag (ledger door_spot) and leaves the rest', () => {
    const s0 = tavernOf('square_shop');
    const hotel = roomOfKind(s0, 'hotel');
    const hs = innDoorSpots(hotel)[0]!;
    const farm = roomOfKind(s0, 'farm');
    const fs = innDoorSpots(farm)[0]!;
    const chairUid = s0.nextUid;
    const s: GameState = {
      ...s0,
      nextUid: s0.nextUid + 2,
      items: [
        ...s0.items,
        { uid: chairUid, typeId: 'chair', ownerId: s0.player.id, roomId: hotel.id, x: hs.col * BUILD_CELL + 16, y: (hs.row + 1) * BUILD_CELL, facing: 'down', onItemUid: null },
        { uid: chairUid + 1, typeId: 'chair', ownerId: s0.player.id, roomId: hotel.id, x: 16, y: 10 * BUILD_CELL, facing: 'down', onItemUid: null },
      ],
      rooms: s0.rooms.map((r) =>
        r.id === hotel.id
          ? { ...r, blocks: { [`${hs.col + 1},${hs.row}`]: [{ id: 'planks', hits: 0, hitAt: 0 }], '0,5': [{ id: 'planks', hits: 0, hitAt: 0 }] } }
          : r.id === farm.id
            ? { ...r, plants: { [`${fs.col},${fs.row}`]: { seed: 'turnip_seed', plantedAt: 0, readyAt: 100 } } }
            : r,
      ),
    };
    const out = clearDoorSpots(s, hotel.id, 5);
    expect(out.moved).toBe(2);
    expect(out.state.items.find((i) => i.uid === chairUid)!.roomId).toBeNull();
    expect(out.state.items.find((i) => i.uid === chairUid + 1)!.roomId).toBe(hotel.id);
    expect(Object.keys(out.state.rooms.find((r) => r.id === hotel.id)!.blocks)).toEqual(['0,5']);
    expect(out.state.player.materials.planks).toBe(1);
    expect(out.state.ledger.at(-1)).toMatchObject({ reason: 'door_spot', materials: { planks: 1 } });
    const out2 = clearDoorSpots(out.state, farm.id, 6);
    expect(out2.moved).toBe(1);
    expect(out2.state.rooms.find((r) => r.id === farm.id)!.plants).toEqual({});
    expect(out2.state.player.materials.turnip_seed).toBe((s0.player.materials.turnip_seed ?? 0) + 1); // s0 starts with the FARM START seeds
    // The ledger adds up to the bag.
    expect(ledgerMaterials(out2.state)).toEqual(ledgerMaterials(s0) && { ...ledgerMaterials(s0), planks: 1, turnip_seed: (s0.player.materials.turnip_seed ?? 0) + 1 });
    // Nothing more to clear the second time.
    expect(clearDoorSpots(out2.state, farm.id, 7).moved).toBe(0);
    // 27 DEC: a spliced plant gives both its seeds back.
    const key = `${fs.col},${fs.row}`;
    const mixed: GameState = { ...out2.state, rooms: out2.state.rooms.map((r) => (r.id === farm.id ? { ...r, plants: { [key]: { seed: 'turnip_seed', with: 'potato_seed', plantedAt: 0, readyAt: 100 } } } : r)) };
    const out3 = clearDoorSpots(mixed, farm.id, 8).state.player.materials;
    expect(out3.turnip_seed).toBe((mixed.player.materials.turnip_seed ?? 0) + 1);
    expect(out3.potato_seed).toBe((mixed.player.materials.potato_seed ?? 0) + 1);
  });

  it('a room upgrade keeps working with door spots (the spots of the new level stay free)', () => {
    const s0 = tavernOf('square_shop');
    const gold = applyChange(s0, { reason: 'debug', gems: 5000 }, 1)!;
    const up = upgradeRoom(gold, roomOfKind(gold, 'hotel').id, 2)!;
    expect(up).not.toBeNull();
    expect(innDoorSpots(roomOfKind(up, 'hotel'))).toHaveLength(1);
    expect(roomOfKind(up, 'hotel').level).toBe(2);
  });
});

describe('the door hint names this room only (RUN 6 bug 2)', () => {
  it('a suite says tavern, the tavern says suite, garden and cellar, the cellar only the tavern', () => {
    expect(innDoorHint(createRoom(1, 'hotel', 1, 1))).toBe('Doors lead to the tavern. Walk onto the doorway to step through.');
    expect(innDoorHint(createRoom(1, 'shop', 1, 1, 'square_shop'))).toMatch(/suite.*garden.*cellar|cellar.*garden.*suite|garden.*suite.*cellar/);
    expect(innDoorHint(createRoom(1, 'cellar', 1, 1))).toBe('Walk through the red arch to return to the tavern.');
    expect(innDoorHint(createRoom(1, 'cellar', 1, 1))).not.toMatch(/garden/);
    expect(innDoorHint(createRoom(1, 'lakeside', 1, 1, 'lakeside'))).toBe('');
  });
});

describe('door sprite clearance', () => {
  // The open-annex tavern (before SAVE 56: every door in a back wall); the west-wall doors of the apart tavern: tavernLayout.test.ts.
  const { backRooms: _apart, ...open } = createRoom(1, 'shop', 1, 1, 'square_shop');
  const tavern = roomAtLevel(open as Room, 1);
  const cellar = innDoorSpots(tavern).find((d) => d.id === 'tavern_to_cellar')!;
  const suite = innDoorSpots(tavern).find((d) => d.id === 'tavern_to_suite')!;
  it('knows which doors have a sprite', () => {
    expect(innDoorHasSprite('tavern_to_cellar')).toBe(true);
    expect(innDoorHasSprite('cellar_to_tavern')).toBe(true);
    expect(innDoorHasSprite('tavern_to_kitchen')).toBe(false); // the kitchen has no door (open annex)
    expect(innDoorHasSprite('tavern_to_suite')).toBe(true); // 19 Nov: every inn door has a stone-arch sprite
    expect(innDoorHasSprite('garden_gate')).toBe(false);
  });
  it('widens a sprite door by 16 px per side for new placements only', () => {
    const plain = innDoorwayRects(tavern);
    const wide = innDoorwayRects(tavern, true);
    const i = innDoorSpots(tavern).findIndex((d) => d.id === cellar.id);
    expect(plain[i]).toEqual(cellar.doorway);
    expect(wide[i]).toEqual({ ...cellar.doorway, x: cellar.doorway.x - 16, w: cellar.doorway.w + 32 });
    const j = innDoorSpots(tavern).findIndex((d) => d.id === suite.id);
    expect(wide[j]).toEqual({ ...suite.doorway, x: suite.doorway.x - 16, w: suite.doorway.w + 32 });
  });
  it('refuses a wall item beside the arch frame (inside the 16 px) but takes one clear of it', () => {
    const torch = getFurnitureType('wall_torch');
    const w = torch.w;
    const foot = cellar.doorway.y + WALL_BAND;
    const left = cellar.doorway.x;
    // a torch whose right edge ends 8 px short of the doorway: refused now, was allowed before
    const x = left - 8 - w / 2;
    expect(canPlace(tavern, [], torch, x, foot, 'down')).toBe(false);
    expect(canPlace(tavern, [], torch, left - 16 - w / 2 - 4, foot, 'down')).toBe(true);
  });
});

describe('doorTapAt (owner bug 19 Nov: tapping the door picture did nothing)', () => {
  const s = createNewPlayer(undefined, 0);
  for (const room of s.rooms.filter((r) => innDoorSpots(r).length > 0)) {
    it(`${room.kind}: the spot, the doorway, the wall and floor one cell beside it and one cell in front are the door; the floor beside or further down is not`, () => {
      for (const d of innDoorSpots(room)) {
        if (d.side === 'west') {
          // KITCHEN APART: the same area turned a quarter (the wall on the left, the front to the right).
          const midY = d.spot.y + d.spot.h / 2;
          expect(doorTapAt(room, { x: d.spot.x + 8, y: midY })?.id).toBe(d.id); // on the spot
          expect(doorTapAt(room, { x: d.doorway.x + 4, y: midY })?.id).toBe(d.id); // the doorway in the wall
          expect(doorTapAt(room, { x: d.spot.x + d.spot.w + 8, y: midY })?.id).toBe(d.id); // one cell in front
          expect(doorTapAt(room, { x: d.spot.x + d.spot.w + 40, y: midY })).toBeNull(); // two cells in front
          expect(doorTapAt(room, { x: d.spot.x + 8, y: d.spot.y - 24 })?.id).toBe(d.id); // one cell beside
          expect(doorTapAt(room, { x: d.spot.x + 8, y: d.spot.y - 40 })).toBeNull(); // two cells beside
          expect(doorWalkPoint(room, { x: d.doorway.x + 4, y: d.spot.y + d.spot.h - 2 })).toEqual({ x: d.spot.x + 16, y: d.spot.y + d.spot.h - 16 });
          continue;
        }
        const mid = d.spot.x + d.spot.w / 2;
        if (d.tight) {
          // TAVERN 22 DEC: the cellar door beside the bar answers on its picture and its own spot only, never beside it (the barrel, the register).
          expect(doorTapAt(room, { x: mid, y: d.doorway.y + 4 })?.id).toBe(d.id);
          expect(doorTapAt(room, { x: mid, y: d.spot.y + 8 })?.id).toBe(d.id);
          expect(doorTapAt(room, { x: d.doorway.x - 8, y: d.doorway.y + 30 })).toBeNull();
          expect(doorTapAt(room, { x: d.spot.x - 24, y: d.spot.y + 8 })).toBeNull();
          expect(doorTapAt(room, { x: mid, y: d.spot.y + d.spot.h + 8 })).toBeNull();
          continue;
        }
        if (d.stairs) {
          // R21-LAYOUT-1a: the stairs behind the bar answer only on the arch: never the stair foot, the floor beside (the tap stand) or a margin.
          expect(doorTapAt(room, { x: mid, y: d.doorway.y + 4 })?.id).toBe(d.id);
          expect(doorTapAt(room, { x: d.doorway.x + 2, y: d.doorway.y + d.doorway.h - 2 })?.id).toBe(d.id);
          expect(doorTapAt(room, { x: mid, y: d.spot.y + 8 })).toBeNull();
          expect(doorTapAt(room, { x: mid, y: d.spot.y + 8 }, 12)).toBeNull();
          expect(doorTapAt(room, { x: d.doorway.x - 8, y: d.doorway.y + 30 })).toBeNull();
          expect(doorTapAt(room, { x: d.spot.x - 24, y: d.spot.y + 8 })).toBeNull();
          continue;
        }
        expect(doorTapAt(room, { x: mid, y: d.spot.y + 8 })?.id).toBe(d.id); // on the spot
        expect(doorTapAt(room, { x: mid, y: d.doorway.y + 4 })?.id).toBe(d.id); // top of the arch
        expect(doorTapAt(room, { x: d.doorway.x - 8, y: d.doorway.y + 30 })?.id).toBe(d.id); // the arch frame (sprite wider than the doorway)
        expect(doorTapAt(room, { x: mid, y: d.spot.y + d.spot.h + 8 })?.id).toBe(d.id); // one cell in front of the spot (forgiving, owner 'too small')
        expect(doorTapAt(room, { x: mid, y: d.spot.y + d.spot.h + 40 })).toBeNull(); // two cells in front
        expect(doorTapAt(room, { x: mid, y: d.spot.y + d.spot.h + 40 }, 12)?.id).toBe(d.id); // a tap tolerance margin grows it
        expect(doorTapAt(room, { x: d.spot.x - 24, y: d.spot.y + 8 })?.id).toBe(d.id); // against the wall one cell beside the doorway
        expect(doorTapAt(room, { x: d.spot.x - 24, y: d.doorway.y + 20 })?.id).toBe(d.id); // the wall one cell beside the doorway
        expect(doorTapAt(room, { x: d.spot.x - 40, y: d.spot.y + 8 })).toBeNull(); // two cells beside: plain floor
      }
    });
  }
  it('doorWalkPoint: a tap on the door walks to the spot cell under the tap; any other point is kept', () => {
    const hotel = s.rooms.find((r) => r.kind === 'hotel')!;
    const d = innDoorSpots(hotel)[0]!;
    expect(doorWalkPoint(hotel, { x: d.spot.x + 5, y: d.doorway.y + 10 })).toEqual({ x: d.spot.x + 16, y: d.spot.y + 16 });
    expect(doorWalkPoint(hotel, { x: d.spot.x + d.spot.w - 2, y: d.doorway.y + 10 })).toEqual({ x: d.spot.x + d.spot.w - 16, y: d.spot.y + 16 });
    expect(doorWalkPoint(hotel, { x: d.doorway.x - 30, y: d.doorway.y + 10 })).toEqual({ x: d.spot.x + 16, y: d.spot.y + 16 });
    const off = { x: d.spot.x + 8, y: d.spot.y + 80 };
    expect(doorWalkPoint(hotel, off)).toBe(off);
  });
});

describe('the big cellar stair (planV 4)', () => {
  it('sends you up from its foot only, never from the floor beside or in front of it', () => {
    for (const level of [1, 2, 3] as const) {
      const room = { ...createRoom(1, 'cellar', level, 1), planV: 4 as const };
      const { spot } = innDoorSpots(room)[0]!;
      const right = spot.x + spot.w;
      const y = spot.y + 8;
      expect(doorTapAt(room, { x: right - 1, y }, 8)?.id).toBe('cellar_to_tavern');
      expect(doorTapAt(room, { x: right + 1, y }, 8)).toBeNull();
      expect(doorTapAt(room, { x: right - 40, y: spot.y + spot.h + 1 }, 8)).toBeNull();
    }
  });
});
