import { describe, expect, it } from 'vitest';
import stallData from '../data/stalls.json';
import { getBlockType } from './blockTypes.ts';
import { hatCatalogPrice } from './clothing.ts';
import { BUILD_CELL, SQUARE_ARRIVAL_CELLS, SQUARE_DAY_CAP_ENABLED, SQUARE_FRONT_TABLE, SQUARE_H, SQUARE_ROOM_ID, SQUARE_W } from './config.ts';
import { blockPrice, catalogPrice, catalogTypes } from './economy.ts';
import { seedsForSale } from './farm.ts';
import { createNewPlayer } from './newPlayer.ts';
import { allOpen } from './staging.ts';
import { rectInsideFloor } from './room.ts';
import {
  everythingForSale, frontTable, getStall, goodsPrice, isSquareRoomId, onSquareArch, squareArchRect, squareArrival, squareArrivalFor, squareArrivalSpots, squareGrid, squarePath, squareScene,
  onSquareTavernDoor, squareLookup, squareTavernArrival, squareViewItems, STALL_IDS, isStallType, sellerSpot, stallCells, stallFrontCells, stallFront, spotlightIds, stallGoods, stallOfItem, stallOpen, stallRect, stallStock, stallWares, STALLS,
} from './square.ts';
import { folkStops, squareView } from './squareLife.ts';
import { planSit, seatSpots } from './seats.ts';
import { onPlaza } from './townMap.ts';
import { STYLE_TYPES, stylePrice } from './styles.ts';
import { GEAR_TYPES } from './gear.ts';
import { PACK_TYPES } from './packs.ts';
import { squareTavernDoorSpot } from './squareStart.ts';

const state = () => allOpen(createNewPlayer(undefined, 0));

describe('castle square stalls (CS1)', () => {
  it('has the eleven stalls (the eight of the plan + owner 3 Dec: Hook & Kettle, Tinker Rack, Bolt & Bobbin); all are open', () => {
    expect(STALLS).toHaveLength(11);
    expect(STALLS.filter((s) => !stallOpen(s)).map((s) => s.id)).toEqual([]);
  });

  it('every thing the catalog sells belongs to exactly one stall', () => {
    const all = everythingForSale();
    expect(all.length).toBeGreaterThan(50);
    for (const g of all) {
      const owners = STALL_IDS.filter((s) => stallGoods(s).some((x) => x.kind === g.kind && x.id === g.id));
      expect(owners, `${g.kind}:${g.id}`).toHaveLength(1);
      expect(stallOfItem(g.kind, g.id)).toBe(owners[0]);
    }
    // ... and a stall sells nothing that is not for sale today.
    const keys = new Set(all.map((g) => `${g.kind}:${g.id}`));
    for (const s of STALL_IDS) for (const g of stallGoods(s)) expect(keys.has(`${g.kind}:${g.id}`)).toBe(true);
  });

  it('things that are never for sale map to no stall', () => {
    expect(stallOfItem('furniture', 'bone_chair')).toBeNull();
    expect(stallOfItem('seeds', 'glowcap_seed')).toBeNull();
    expect(stallOfItem('furniture', 'no_such_piece')).toBeNull();
  });

  it('puts the goods where the plan says', () => {
    expect(stallOfItem('seeds', 'turnip_seed')).toBe('seed_barrow');
    expect(stallOfItem('furniture', 'chair')).toBe('plank_peg');
    expect(stallOfItem('furniture', 'scarecrow')).toBe('plank_peg');
    expect(stallOfItem('furniture', 'tap_stand')).toBe('hoop_stave');
    expect(stallOfItem('furniture', 'claw_cabinet')).toBe('odd_shelf');
    expect(stallOfItem('blocks', 'planks')).toBe('chip_chisel');
    expect(stallOfItem('styles', 'floor:wood_planks')).toBe('chip_chisel');
    expect(stallOfItem('hats', 'straw_hat')).toBe('loose_thread');
    expect(stallOfItem('gear', 'health_potion')).toBe('square_anvil');
    // R21-PACK-1: block packs at the mason, seed packs at the seed barrow, clothes packs at the parcel counter.
    for (const id of ['basic_seeds', 'rare_seeds']) expect(stallOfItem('packs', id), id).toBe('seed_barrow');
    for (const id of ['random_blocks', 'rare_blocks']) expect(stallOfItem('packs', id), id).toBe('chip_chisel');
    for (const id of ['common_clothes', 'rare_clothes']) expect(stallOfItem('packs', id), id).toBe('parcel_counter');
    // Owner 3 Dec: more stalls, the same catalog goods split by theme (dining, hardware, cloth); the carpenter keeps the rest.
    expect(stallOfItem('furniture', 'feast_long_table')).toBe('hook_kettle');
    expect(stallOfItem('furniture', 'hanging_lantern')).toBe('tinker_rack');
    expect(stallOfItem('furniture', 'rug')).toBe('bolt_bobbin');
    expect(stallOfItem('furniture', 'bed')).toBe('plank_peg');
  });

  it('every stall has goods', () => {
    for (const s of STALL_IDS) expect(stallGoods(s).length, s).toBeGreaterThan(0);
  });

  it('prices are the catalog prices (no stall price table)', () => {
    for (const g of everythingForSale()) {
      const p = goodsPrice(g.kind, g.id);
      if (g.kind === 'furniture') expect(p).toBe(catalogPrice(g.id));
      if (g.kind === 'seeds') expect(p).toBe(seedsForSale().find((c) => c.seed === g.id)!.seedPrice);
      if (g.kind === 'blocks') expect(p).toBe(blockPrice(g.id));
      if (g.kind === 'styles') expect(p).toBe(stylePrice(STYLE_TYPES.find((s) => `${s.kind}:${s.id}` === g.id)!));
      if (g.kind === 'hats') expect(p).toBe(hatCatalogPrice(g.id));
      if (g.kind === 'gear') expect(p).toBe(GEAR_TYPES.find((x) => x.id === g.id)!.price);
      if (g.kind === 'packs') expect(p).toBe(PACK_TYPES.find((x) => x.id === g.id)!.gemPrice);
      expect(p).toBeGreaterThan(0);
    }
    expect(getBlockType('planks').inCatalog).toBe(true);
  });

  it('the carpenter sells every catalog piece no other stall names', () => {
    const peg = new Set(stallGoods('plank_peg').map((g) => g.id));
    for (const t of catalogTypes()) {
      const s = stallOfItem('furniture', t.id);
      expect(['plank_peg', 'hoop_stave', 'odd_shelf', 'hook_kettle', 'tinker_rack', 'bolt_bobbin'].includes(s ?? ''), t.id).toBe(true);
      if (s === 'plank_peg') expect(peg.has(t.id)).toBe(true);
    }
  });

  it('the new stalls (owner 3 Dec) list catalog pieces at catalog prices, in their data order', () => {
    const s = state();
    for (const id of ['hook_kettle', 'tinker_rack', 'bolt_bobbin'] as const) {
      const rows = stallStock(id, s);
      expect(rows.map((r) => r.id), id).toEqual(getStall(id)!.sells[0]!.ids);
      for (const r of rows) {
        expect(r.kind).toBe('furniture');
        expect(r.price).toBe(catalogPrice(r.id));
        expect(r.canAfford).toBe(s.player.wallet.gems >= r.price);
      }
    }
  });

  it('stall stock: names, prices, what you have and what you can afford', () => {
    const s = state();
    const rows = stallStock('seed_barrow', s);
    expect(rows.map((r) => r.id)).toEqual([...seedsForSale().map((c) => c.seed), 'basic_seeds', 'rare_seeds']);
    const turnip = rows.find((r) => r.id === 'turnip_seed')!;
    expect(turnip.name.length).toBeGreaterThan(0);
    expect(turnip.canAfford).toBe(s.player.wallet.gems >= turnip.price);
    const broke = { ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 0 } } };
    expect(stallStock('plank_peg', broke).every((r) => !r.canAfford)).toBe(true);
    const hats = stallStock('loose_thread', { ...s, player: { ...s.player, wardrobe: { ...s.player.wardrobe, straw_hat: 1 } } });
    const straw = hats.find((r) => r.id === 'straw_hat')!;
    // AU-6: a hat held is a counted copy; a second copy can be bought (affordable when the purse holds its price).
    expect(straw.have).toBe(false);
    expect(straw.owned).toBe(1);
    expect(straw.canAfford).toBe(s.player.wallet.gems >= straw.price);
  });

  it('front table: a weekly spotlight of distinct goods, the same for every player', () => {
    for (const id of STALL_IDS) {
      const f = frontTable(id, 2900);
      const loose = spotlightIds(id);
      if (id !== 'parcel_counter') expect(stallGoods(id).filter((g) => g.kind === 'packs').some((g) => loose.includes(g.id))).toBe(false);
      expect(f.length).toBe(Math.min(SQUARE_FRONT_TABLE, loose.length));
      for (const x of f) expect(loose).toContain(x);
      expect(new Set(f).size).toBe(f.length);
      expect(frontTable(id, 2900)).toEqual(f);
    }
  });

  it('the square view lists open stalls only, with every good and no end time', () => {
    const v = squareView(state());
    expect(v.stalls).toHaveLength(STALLS.length);
    for (const s of v.stalls) {
      if (!s.open) expect(s.rows).toEqual([]);
      else expect(s.rows.length).toBe(stallGoods(s.id).length);
      expect(s.front.length).toBeLessThanOrEqual(SQUARE_FRONT_TABLE);
    }
    expect(JSON.stringify(v)).not.toMatch(/until|ends|expire|deadline/i);
    // CS3: the only amount is the soft day cap, and only on pieces and packs (never seeds, blocks, potions, hats or styles).
    for (const s of v.stalls) for (const r of s.rows) expect(r.dayLeft === null).toBe(!SQUARE_DAY_CAP_ENABLED || (r.kind !== 'furniture' && r.kind !== 'packs'));
  });

  it('no pressure in the data: no stock, limits, expiry, discount or countdown fields or words', () => {
    const text = JSON.stringify(stallData).toLowerCase();
    for (const bad of ['"stock"', '"limit"', '"expires"', '"discount"', '"countdown"', '"sale"', 'last chance', 'today only', 'hurry', 'sold out', '% off'])
      expect(text.includes(bad), bad).toBe(false);
  });
});

describe('castle square room (CS1)', () => {
  it('is a public room of SQUARE_W x SQUARE_H cells (48 x 36 since TOWN MAP slice 1), never a player room', () => {
    const sc = squareScene();
    expect(sc.room.id).toBe(SQUARE_ROOM_ID);
    expect(sc.room.id).toBeLessThan(0);
    expect(isSquareRoomId(sc.room.id)).toBe(true);
    expect(sc.room.w).toBe(SQUARE_W * BUILD_CELL);
    expect(sc.room.h).toBe(SQUARE_H * BUILD_CELL);
    expect(state().rooms.some((r) => r.id === SQUARE_ROOM_ID)).toBe(false);
  });

  it('every piece stands on the floor, the view draws only registered pieces', () => {
    const sc = squareScene();
    for (const s of STALL_IDS) expect(rectInsideFloor(sc.room, stallRect(s)!)).toBe(true);
    // SQ1: the plaza benches are baked square pieces (square_bench) now: the room view draws no registered piece on the square.
    expect(squareViewItems(sc).every((i) => i.typeId === 'bench')).toBe(true);
    // The boat lies in the canal: water nobody can walk on, so it needs no piece.
    expect(sc.items.filter((i) => isStallType(i.typeId))).toHaveLength(STALLS.filter((s) => !s.afloat).length);
  });

  it('no two stalls or pieces share a cell, and every customer cell is free', () => {
    const sc = squareScene();
    const grid = squareGrid(sc);
    const taken = new Set<string>();
    for (const s of STALLS)
      for (let dc = 0; dc < stallCells(s).w; dc++)
        for (let dr = 0; dr < stallCells(s).d; dr++) {
          const k = `${s.cell.c + dc},${s.cell.r + dr}`;
          expect(taken.has(k), `${s.id} ${k}`).toBe(false);
          taken.add(k);
        }
    for (const s of STALLS) {
      const f = stallFront(s.id)!;
      expect(squarePath(sc, squareArrival(), f, grid), s.id).not.toBeNull();
    }
  });

  it('R3-7: out of the tavern front door you stand on open cobbles in front of the tavern facade, off the door strip, with a way to the arch', () => {
    const sc = squareScene();
    const grid = squareGrid(sc);
    const a = squareTavernArrival();
    const door = squareTavernDoorSpot();
    expect(onSquareTavernDoor(a)).toBe(false);
    expect(Math.abs(a.x / BUILD_CELL - door.x)).toBeLessThanOrEqual(0.5);
    expect(a.y / BUILD_CELL - door.z).toBeGreaterThan(0);
    expect(a.y / BUILD_CELL - door.z).toBeLessThanOrEqual(2.5);
    for (const dc of [-1, 0]) expect(grid.blocked[Math.floor(a.y / BUILD_CELL) * grid.cols + Math.floor(a.x / BUILD_CELL) + dc]).toBeFalsy();
    expect(squarePath(sc, a, squareArrival(), grid)).not.toBeNull();
  });

  it('TESTER 4 DEC DAY 3 #2: the arrival stands on open cobbles, clear of the south wall and the house rows by the arch', () => {
    const grid = squareGrid(squareScene());
    const a = squareArrival();
    const c = Math.floor(a.x / BUILD_CELL);
    const r = Math.floor(a.y / BUILD_CELL);
    // At least 3 rows inside the south wall: the battlements hid the doll's legs at row 33 and the eaves of the lane's houses its side.
    expect(r).toBeLessThanOrEqual(SQUARE_H - 4);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -2; dc <= 1; dc++) expect(grid.blocked[(r + dr) * grid.cols + (c + dc)], `${c + dc},${r + dr}`).toBeFalsy();
  });

  it('SQ2 ARRIVALS SPREAD: 5 spots in a row on free open cobbles, all different, each reachable from the arch and to every stall, none on the arch', () => {
    const sc = squareScene();
    const grid = squareGrid(sc);
    const spots = squareArrivalSpots(grid);
    expect(spots).toHaveLength(SQUARE_ARRIVAL_CELLS);
    expect(spots[0]).toEqual(squareArrival());
    // One row, never further than SQUARE_ARRIVAL_CELLS cells from the first spot.
    for (const p of spots) {
      expect(p.y).toBe(squareArrival().y);
      expect(Math.abs(p.x - squareArrival().x)).toBeLessThanOrEqual(SQUARE_ARRIVAL_CELLS * BUILD_CELL);
    }
    const arch = squareArchRect();
    const archMid = { x: arch.x + arch.w / 2, y: arch.y + arch.h / 2 };
    for (const p of spots) {
      const c = Math.floor(p.x / BUILD_CELL);
      const r = Math.floor(p.y / BUILD_CELL);
      expect(grid.blocked[r * grid.cols + c], `${c},${r}`).toBeFalsy();
      expect(onSquareArch(p)).toBe(false);
      expect(squarePath(sc, archMid, p, grid)).not.toBeNull();
      for (const s of STALL_IDS) expect(squarePath(sc, p, stallFront(s)!, grid), s).not.toBeNull();
    }
    // The k-th arrival: the first spot first; every spot is used once in 5 arrivals, and it wraps (negatives too).
    const firstFive = [0, 1, 2, 3, 4].map((k) => squareArrivalFor(k, grid));
    expect(firstFive[0]).toEqual(squareArrival());
    expect(new Set(firstFive.map((p) => p.x)).size).toBe(5);
    expect(squareArrivalFor(5, grid)).toEqual(firstFive[0]);
    expect(squareArrivalFor(-1, grid)).toEqual(firstFive[4]);
    expect(Math.abs(firstFive[1]!.x - firstFive[0]!.x)).toBe(BUILD_CELL);
  });

  it('every stall front is reachable from the arrival, and the arrival from the arch', () => {
    const sc = squareScene();
    const grid = squareGrid(sc);
    const from = squareArrival();
    for (const s of STALL_IDS) {
      const to = stallFront(s)!;
      expect(squarePath(sc, from, to, grid), s).not.toBeNull();
      const r = stallRect(s)!;
      // On the side the seller looks at, straight before the seller.
      const def = getStall(s)!;
      const at = sellerSpot(def);
      if (def.face === 'right') expect(to.x).toBeGreaterThan(r.x + r.w - 1);
      else expect(to.y).toBeGreaterThan(r.y + r.h - 1);
      expect(Math.abs(def.face === 'right' ? to.y / BUILD_CELL - at.z : to.x / BUILD_CELL - at.x), s).toBeLessThanOrEqual(0.5);
    }
    expect(onSquareArch(from)).toBe(false);
    expect(onSquareArch({ x: SQUARE_W * 16, y: SQUARE_H * BUILD_CELL - 8 })).toBe(true);
    expect(getStall('seed_barrow')?.seller.name).toBe('Wenna');
  });

  it('TOWN MARKET 27 DEC: every seller stands at the front edge of its own cells; no two stalls come within 2 free cells of each other', () => {
    for (const s of STALLS) {
      const { c, r, w, d } = stallCells(s);
      const at = sellerSpot(s);
      expect(at.x - c, s.id).toBeGreaterThan(0.35);
      expect(c + w - at.x, s.id).toBeGreaterThan(0.35);
      expect(at.z - r, s.id).toBeGreaterThan(0.35);
      expect(r + d - at.z, s.id).toBeGreaterThan(0.35);
      expect(stallFrontCells(s)).toHaveLength(s.face === 'right' ? d : w);
    }
    // A thumb never hits the neighbour: the goods are 2 cells apart, the sellers (what you tap) 4.
    STALLS.forEach((a, i) => STALLS.slice(i + 1).forEach((b) => {
      const [A, B] = [stallCells(a), stallCells(b)];
      // The quay runs between the boat and the first stall on the shore: 1 cell of stone and the boat's own side.
      const least = a.afloat || b.afloat ? 1 : 2;
      expect(Math.max(B.c - A.c - A.w, A.c - B.c - B.w, B.r - A.r - A.d, A.r - B.r - B.d), `${a.id} x ${b.id}`).toBeGreaterThanOrEqual(least);
      expect(Math.hypot(sellerSpot(a).x - sellerSpot(b).x, sellerSpot(a).z - sellerSpot(b).z), `${a.id} x ${b.id} sellers`).toBeGreaterThanOrEqual(4);
    }));
  });

  it('SQ1 PLAZA DRESS: the fountain rim has 8 seats facing out, 6 plaza benches (baked square pieces) face the water, every seat is reachable from the arrival', () => {
    const sc = squareScene();
    const grid = squareGrid(sc);
    const from = squareArrival();
    const rims = sc.items.filter((i) => i.typeId === 'square_rim');
    const benches = sc.items.filter((i) => i.typeId === 'square_bench');
    expect(rims.reduce((n, i) => n + seatSpots(i, squareLookup(i.typeId)).length, 0)).toBe(8);
    expect(benches).toHaveLength(6);
    const f = sc.items.find((i) => i.typeId === 'square_fountain')!;
    const fx = f.x;
    const fy = f.y - squareLookup('square_fountain').d / 2;
    for (const item of [...rims, ...benches]) {
      const type = squareLookup(item.typeId);
      for (const s of seatSpots(item, type)) {
        // Every seat lies on the plaza; rim seats look away from the water, bench seats look at it.
        expect(onPlaza(Math.floor(s.x / BUILD_CELL), Math.floor(s.y / BUILD_CELL)), `${item.typeId} ${s.x},${s.y}`).toBe(true);
        const look = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] }[s.facing]!;
        const toWater = (fx - s.x) * look[0]! + (fy - s.y) * look[1]!;
        if (item.typeId === 'square_rim') expect(toWater, `rim ${s.x},${s.y}`).toBeLessThan(0);
        else expect(toWater, `bench ${s.x},${s.y}`).toBeGreaterThan(0);
      }
      // The guard's own seat rule (planSit on the square grid) reaches a free seat from the arrival.
      expect(planSit(grid, from, item, type, null, []), `${item.typeId} at ${item.x},${item.y}`).not.toBeNull();
      expect(planSit(grid, from, item, type, null, [0]), `${item.typeId} second seat`).not.toBeNull();
    }
    // The rim seats lie on the ring between the water and the outer edge (the 3D rim, squareWorld3d.ts fountain: 2.2 to 2.95 cells).
    for (const r of rims)
      for (const s of seatSpots(r, squareLookup('square_rim'))) {
        const d = Math.hypot(s.x - fx, s.y - fy) / BUILD_CELL;
        expect(d).toBeGreaterThan(2.2);
        expect(d).toBeLessThan(2.95);
      }
    // The townsfolk stops beside the fountain stay on free floor (they were worked out for the old 4 x 4 fountain).
    for (const s of folkStops()) expect(grid.blocked[Math.floor(s.at.y / BUILD_CELL) * grid.cols + Math.floor(s.at.x / BUILD_CELL)], `${s.at.x},${s.at.y}`).toBeFalsy();
  });
});

describe('stall wares line (town 21 Dec)', () => {
  it('every stall says in one short, distinct line what it sells', () => {
    const lines = STALLS.map((s) => stallWares(s.id));
    for (const l of lines) {
      expect(l.length).toBeGreaterThan(5);
      expect(l.length).toBeLessThanOrEqual(32);
    }
    expect(new Set(lines).size).toBe(STALLS.length);
    expect(stallWares('nope')).toBe('');
  });
});
