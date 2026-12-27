// GH1-GH3 (docs/PLAN-GRAND-HOTEL.md 1.6): the lobby and landings are valid rooms of data, every spot is reachable, plates fit, travel round trips.
import { describe, expect, it } from 'vitest';
import clothing from '../data/clothing.json';
import { BUILD_CELL, HOTEL_LOBBY_ID, LANDING_DOORS, LANDING_H, LANDING_W, LOBBY_H, LOBBY_SEATS, LOBBY_W } from './config.ts';
import { canPlace, footprintRect, getFurnitureType, wallItemRect } from './furniture.ts';
import {
  HOTEL_TYPES, LOBBY_LANES, LOBBY_POSTS, LOBBY_ZONE_IDS, NEIGHBOURS, OWN_SLOT, PLATE_LINE_MAX, PUBLIC_REFUSED_CALLS, doorOfNeighbour, hotelDoorTarget,
  hotelLookup, isHotelType, isPublicRoomId, landingOf, landingRoomId, landingScene, liftButtons, liftSpotRect, lobbyScene, lobbySeats, lobbyZone,
  onMainDoor, residentRoomName, residentRows, plateLines, publicArrival, publicGrid, publicPath, publicScene, publicSpotAt, suiteArrival, type HotelFloor, type PublicScene,
  LOBBY_LIFE, LOBBY_LINE_MAX, lobbyLine, porterRound,
} from './grandHotel.ts';
import { cellAt, isCellFree, nearestFreeCell } from './nav.ts';
import { anchorReach } from './standUp.ts';
import { isPaletteName } from './palette.ts';
import { createRoom, doorZoneRect, rectsOverlap, shapesFor } from './room.ts';
import { planSit, seatSpots } from './seats.ts';
import { createNewPlayer } from './newPlayer.ts';
import { toSaveText } from './save.ts';
import type { Point, Rect } from './types.ts';

const lobby = lobbyScene();
const centre = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
const cellCentre = (c: number, r: number): Point => ({ x: c * BUILD_CELL + BUILD_CELL / 2, y: r * BUILD_CELL + BUILD_CELL / 2 });
const doorIn = (s: PublicScene): Point => centre(doorZoneRect(s.room));

/** The free cell next to a seat (the approach the sit rule walks to): reachable = some neighbour cell of the seat's own cell is reachable. */
function reachable(s: PublicScene, to: Point): boolean {
  const grid = publicGrid(s);
  const path = publicPath(s, doorIn(s), to, grid);
  if (!path) return false;
  const end = path[path.length - 1]!;
  return Math.hypot(end.x - to.x, end.y - to.y) < BUILD_CELL;
}

/** Some free cell of a zone is reachable from the door. */
function zoneReachable(s: PublicScene, z: Rect): boolean {
  const grid = publicGrid(s);
  for (let r = z.y / BUILD_CELL; r < (z.y + z.h) / BUILD_CELL; r++) {
    for (let c = z.x / BUILD_CELL; c < (z.x + z.w) / BUILD_CELL; c++) if (isCellFree(grid, c, r) && reachable(s, cellCentre(c, r))) return true;
  }
  return false;
}

describe('lobby room (GH1)', () => {
  it('is a public room of 18 x 14 cells, kind hotel, negative id; the hotel shapes are never offered to a player', () => {
    expect(lobby.room.id).toBe(HOTEL_LOBBY_ID);
    expect(isPublicRoomId(lobby.room.id)).toBe(true);
    expect(lobby.room.kind).toBe('hotel');
    expect([lobby.room.w, lobby.room.h]).toEqual([LOBBY_W * BUILD_CELL, LOBBY_H * BUILD_CELL]);
    for (const k of ['hotel', 'shop', 'farm', 'cellar'] as const) expect(shapesFor(k).map((s) => s.id)).not.toContain('grand_lobby');
    expect(lobby.items.every((i) => i.uid < 0 && i.roomId === HOTEL_LOBBY_ID)).toBe(true);
    expect(new Set(lobby.items.map((i) => i.uid)).size).toBe(lobby.items.length);
    expect(lobbyScene()).toEqual(lobby); // built from data, the same every time
  });

  it('every typeId exists (registry or hotel types); hotel types never pay and never sell', () => {
    for (const i of [...lobby.items, ...landingScene(1).items]) expect(() => hotelLookup(i.typeId)).not.toThrow();
    expect(HOTEL_TYPES).toHaveLength(14);
    for (const t of HOTEL_TYPES) {
      expect(() => getFurnitureType(t.id)).toThrow(); // not in the furniture registry: no catalog, no Book, no appeal
      expect(t).toMatchObject({ inCatalog: false, appeal: 0, baseValue: 1, rank: 'common', placeIn: 'hotel' });
    }
  });

  it('every floor piece passes the normal placement rule on its cells (kind hotel), wall pieces fit the band and never overlap', () => {
    const placed: typeof lobby.items = [];
    for (const it of lobby.items) {
      const type = hotelLookup(it.typeId);
      if (type.onSurface) {
        const under = lobby.items.find((o) => o.uid === it.onItemUid);
        expect(under && hotelLookup(under.typeId).surface).toBe(true);
        continue;
      }
      expect(canPlace(lobby.room, placed, type, it.x, it.y, it.facing, hotelLookup), `${it.typeId} at ${it.x},${it.y}`).toBe(true);
      placed.push(it);
    }
  });

  it('the door zone and the lift spot stay free; no wall item covers the lift gate', () => {
    const blockers = lobby.items.filter((i) => !hotelLookup(i.typeId).wall && hotelLookup(i.typeId).blocks).map((i) => footprintRect(i, hotelLookup(i.typeId)));
    for (const r of [doorZoneRect(lobby.room), liftSpotRect()]) expect(blockers.some((b) => rectsOverlap(b, r))).toBe(false);
    const walls = lobby.items.filter((i) => hotelLookup(i.typeId).wall);
    const gate = walls.find((i) => i.typeId === 'lift_gate')!;
    const gr = wallItemRect(gate, hotelLookup('lift_gate'));
    for (const w of walls) if (w !== gate) expect(rectsOverlap(wallItemRect(w, hotelLookup(w.typeId)), gr)).toBe(false);
  });

  it('the door reaches every seat, the lift spot, every zone and every staff post', () => {
    for (const it of lobby.items) {
      const type = hotelLookup(it.typeId);
      for (let k = 0; k < type.seats.length; k++) expect(planSit(publicGrid(lobby), doorIn(lobby), it, type, null, type.seats.map((_, j) => j).filter((j) => j !== k)), `${it.typeId} seat ${k}`).not.toBeNull();
    }
    expect(reachable(lobby, centre(liftSpotRect()))).toBe(true);
    for (const z of LOBBY_ZONE_IDS) expect(zoneReachable(lobby, lobbyZone(z)!), z).toBe(true);
    const grid = publicGrid(lobby);
    for (const [id, p] of Object.entries(LOBBY_POSTS)) {
      expect(isCellFree(grid, p.col, p.row), id).toBe(true);
      expect(reachable(lobby, cellCentre(p.col, p.row)), id).toBe(true);
    }
  });

  it(`has ${LOBBY_SEATS} seats; zones lie on the floor and do not overlap; the walk lanes are free`, () => {
    expect(lobbySeats(lobby)).toBe(LOBBY_SEATS);
    const zones = LOBBY_ZONE_IDS.map((z) => lobbyZone(z)!);
    for (const z of zones) expect(z.x >= 0 && z.y >= 0 && z.x + z.w <= lobby.room.w && z.y + z.h <= lobby.room.h).toBe(true);
    for (let a = 0; a < zones.length; a++) for (let b = a + 1; b < zones.length; b++) expect(rectsOverlap(zones[a]!, zones[b]!)).toBe(false);
    expect(lobbyZone('nope')).toBeNull();
    const grid = publicGrid(lobby);
    for (const r of LOBBY_LANES.rows) for (let c = 0; c < LOBBY_W; c++) expect(isCellFree(grid, c, r), `lane row ${r} col ${c}`).toBe(true);
    for (const c of LOBBY_LANES.cols) for (let r = 0; r < LOBBY_H; r++) expect(isCellFree(grid, c, r), `lane col ${c} row ${r}`).toBe(true);
  });

  it('O18: no seat is shut in: the free cell nearest every seat (lobby and landings) is reachable from the door', () => {
    for (const s of [lobby, landingScene(1), landingScene(2)]) {
      const grid = publicGrid(s);
      const reach = anchorReach(grid, doorIn(s))!;
      for (const it of s.items) {
        for (const seat of seatSpots(it, hotelLookup(it.typeId))) {
          const i = nearestFreeCell(grid, seat);
          expect(i !== null && reach[i], `${it.typeId} seat at ${seat.x},${seat.y}: its nearest free cell is shut in`).toBe(true);
          expect(publicPath(s, seat, doorIn(s), grid), `${it.typeId} seat at ${seat.x},${seat.y} to the door`).not.toBeNull();
        }
      }
    }
  });

  it('walks on its own grid: from the door to the far corner and back', () => {
    const p = publicPath(lobby, doorIn(lobby), cellCentre(17, 2));
    expect(p).not.toBeNull();
    expect(cellAt(publicGrid(lobby), p![p!.length - 1]!)).toEqual({ c: 17, r: 2 });
  });
});

describe('landings and door plates (GH3)', () => {
  it('a landing is 23 x 4 cells with 7 doors; your door is the middle one of Lantern Landing', () => {
    const s = landingScene(1);
    expect(s.room.id).toBe(landingRoomId(1));
    expect([s.room.w, s.room.h]).toEqual([LANDING_W * BUILD_CELL, LANDING_H * BUILD_CELL]);
    const doors = landingOf(1);
    expect(doors).toHaveLength(LANDING_DOORS);
    expect(doors[OWN_SLOT]!.kind).toBe('own');
    expect(OWN_SLOT).toBe(Math.floor(LANDING_DOORS / 2));
    expect(doors.filter((d) => d.kind === 'own')).toHaveLength(1);
    expect(landingOf(2).filter((d) => d.kind === 'own')).toHaveLength(0);
    expect(landingOf(2).filter((d) => d.kind === 'tolet')).toHaveLength(1);
  });

  it('every door spot is free and reachable from the lift; doorways never overlap', () => {
    for (const f of [1, 2] as const) {
      const s = landingScene(f);
      const doors = landingOf(f);
      for (let i = 1; i < doors.length; i++) expect(doors[i]!.col).toBeGreaterThan(doors[i - 1]!.col + 1);
      for (const d of doors) {
        expect(reachable(s, centre(d.spot))).toBe(true);
        expect(publicSpotAt(s, centre(d.spot))).toEqual({ at: 'landingDoor', slot: d.slot });
      }
      expect(publicSpotAt(s, doorIn(s))).toEqual({ at: 'lift' });
    }
  });

  it('holds 6 + 6 neighbours with unique door slots, every hat id exists and every mat colour is a palette name', () => {
    expect(NEIGHBOURS).toHaveLength(12);
    expect(new Set(NEIGHBOURS.map((n) => n.id)).size).toBe(12);
    expect(new Set(NEIGHBOURS.map((n) => n.name)).size).toBe(12);
    for (const f of [1, 2] as const) {
      const on = NEIGHBOURS.filter((n) => n.floor === f);
      expect(on).toHaveLength(6);
      expect(new Set(on.map((n) => n.slot)).size).toBe(6);
      if (f === 1) expect(on.some((n) => n.slot === OWN_SLOT)).toBe(false);
    }
    const hats = new Set((clothing as { id: string; slot: string }[]).filter((c) => c.slot === 'hat').map((c) => c.id));
    for (const n of NEIGHBOURS) {
      if (n.hat) expect(hats.has(n.hat), n.hat).toBe(true);
      expect(isPaletteName(n.top), n.top).toBe(true);
    }
  });

  it('plate text fits: at most two lines of PLATE_LINE_MAX characters; townsfolk wear the ribbon, your plate says Your room', () => {
    for (const f of [1, 2] as const) {
      for (const d of landingOf(f, NEIGHBOURS, { stars: 3, hat: 'wool_cap', top: 'green' })) {
        expect(d.plate.lines.length).toBeGreaterThanOrEqual(1);
        expect(d.plate.lines.length).toBeLessThanOrEqual(2);
        for (const l of d.plate.lines) expect(l.length).toBeLessThanOrEqual(PLATE_LINE_MAX);
        expect(d.plate.townsfolk).toBe(d.kind === 'townsfolk');
        if (d.kind !== 'own') expect(d.plate.stars, 'residents have no stars').toBe(0);
        expect(d.plate.room).toBe(d.neighbour ? (residentRoomName(d.neighbour.id) ?? '') : '');
        if (d.kind === 'own') expect(d.plate).toMatchObject({ lines: ['Your room'], own: true, stars: 3, hat: 'wool_cap', mat: 'green' });
      }
    }
    expect(plateLines('Fenna Reedwhistle')).toEqual(['Fenna', 'Reedwhistle']);
    expect(plateLines('Jory Nettle')).toEqual(['Jory Nettle']);
    expect(plateLines('Abcdefghijklmnopqrstuv')).toEqual(['Abcdefghijk.']);
  });

  it('hotelDoorTarget round trips: suite -> landing -> suite, lobby lift -> lift, landing lift -> lift, lobby door -> map', () => {
    const t = hotelDoorTarget({ from: 'suiteMain' });
    expect(t).toEqual({ go: 'landing', floor: 1, slot: OWN_SLOT });
    expect(hotelDoorTarget({ from: 'landing', floor: 1, slot: OWN_SLOT })).toEqual({ go: 'suite' });
    expect(hotelDoorTarget({ from: 'lobby', spot: 'lift' })).toEqual({ go: 'lift', current: 'lobby' });
    expect(hotelDoorTarget({ from: 'lobby', spot: 'door' })).toEqual({ go: 'map' });
    for (const f of [1, 2] as HotelFloor[]) expect(hotelDoorTarget({ from: 'landing', floor: f, spot: 'lift' })).toEqual({ go: 'lift', current: f });
    for (const n of NEIGHBOURS) {
      expect(hotelDoorTarget({ from: 'landing', floor: n.floor, slot: n.slot })).toEqual({ go: residentRoomName(n.id) ? 'room' : 'knock', id: n.id });
      expect(hotelDoorTarget({ from: 'resident', id: n.id })).toEqual({ go: 'landing', floor: n.floor, slot: n.slot });
      expect(doorOfNeighbour(n.id)).toEqual({ floor: n.floor, slot: n.slot });
    }
    expect(hotelDoorTarget({ from: 'landing', floor: 2, slot: 6 })).toEqual({ go: 'tolet' });
    expect(hotelDoorTarget({ from: 'landing', floor: 1, slot: 9 })).toBeNull();
  });

  it('arrival points never stand on the spot they came through, and lie on free cells', () => {
    const l = lobbyScene();
    for (const from of ['door', 'lift'] as const) {
      const p = publicArrival('lobby', from);
      expect(publicSpotAt(l, p)).toBeNull();
      expect(reachable(l, p)).toBe(true);
    }
    for (const f of [1, 2] as const) {
      const s = landingScene(f);
      expect(publicSpotAt(s, publicArrival({ landing: f }, 'lift'))).toBeNull();
      for (let slot = 0; slot < LANDING_DOORS; slot++) expect(publicSpotAt(s, publicArrival({ landing: f }, { slot }))).toBeNull();
    }
    const suite = createRoom(1, 'hotel', 1, 1);
    expect(onMainDoor(suite, suiteArrival(suite))).toBe(false);
    expect(onMainDoor(suite, centre(doorZoneRect(suite)))).toBe(true);
  });

  it('the lift plate lists Lobby, both landings, My room and Find a room; the current floor is lit', () => {
    const b = liftButtons(1);
    expect(b.map((x) => x.key)).toEqual(['L', '1', '2', '*', '?']);
    expect(b.filter((x) => x.current).map((x) => x.id)).toEqual([1]);
    expect(b[1]!.sub).toBe('Your room + 6');
    expect(b[2]!.sub).toBe('6 rooms');
    expect(liftButtons('lobby')[0]!.current).toBe(true);
  });

  it('the furnished rooms fill the Rooms rows, all labelled Townsfolk, without stars', () => {
    const rows = residentRows();
    expect(rows).toHaveLength(8);
    expect(rows.every((r) => r.townsfolk && r.owner !== '' && !('stars' in r))).toBe(true);
  });
});

describe('public rooms never reach a save', () => {
  it('publicScene knows only the public ids; a save holds no negative room or item id', () => {
    expect(publicScene(HOTEL_LOBBY_ID)?.place).toBe('lobby');
    expect(publicScene(landingRoomId(2))?.place).toEqual({ landing: 2 });
    expect(publicScene(5)).toBeNull();
    lobbyScene();
    const text = toSaveText(createNewPlayer(undefined, 0), 0);
    const saved = JSON.parse(text) as { state: { rooms: { id: number }[]; items: { uid: number; roomId: number | null }[] } };
    expect(saved.state.rooms.every((r) => r.id >= 0)).toBe(true);
    expect(saved.state.items.every((i) => i.uid >= 0 && (i.roomId === null || i.roomId >= 0))).toBe(true);
  });

  it('isHotelType knows the hotel types only; the refused calls are named', () => {
    expect(isHotelType('fire_bowl')).toBe(true);
    expect(isHotelType('sofa')).toBe(false);
    expect(PUBLIC_REFUSED_CALLS).toContain('placeBlock');
    expect(PUBLIC_REFUSED_CALLS).toContain('dropItem');
  });
});

describe('lobby life (GH7 slice a, 7 Dec)', () => {
  const life = LOBBY_LIFE;
  const figures = [...life.staff, ...life.pairs.flatMap((p) => [p.a, p.b])];
  const ids = (slot: string): Set<string> => new Set((clothing as { id: string; slot: string }[]).filter((c) => c.slot === slot).map((c) => c.id));

  it('every figure wears real clothes in palette colours; ids and names are unique', () => {
    const tops = ids('top');
    const bottoms = ids('bottoms');
    const hats = ids('hat');
    const outers = ids('outer');
    const all = [...figures, { ...life.porter, col: 0, row: 0 }];
    expect(new Set(all.map((f) => f.id)).size).toBe(all.length);
    expect(new Set(all.map((f) => f.name)).size).toBe(all.length);
    for (const f of all) {
      const l = f.look;
      expect(tops.has(l.top), `${f.id} top ${l.top}`).toBe(true);
      expect(bottoms.has(l.bottoms), `${f.id} bottoms ${l.bottoms}`).toBe(true);
      if (l.hat) expect(hats.has(l.hat), `${f.id} hat ${l.hat}`).toBe(true);
      if (l.outer) expect(outers.has(l.outer), `${f.id} outer ${l.outer}`).toBe(true);
      for (const c of [l.skin, l.topColor, l.legs, l.shoes]) expect(isPaletteName(c), `${f.id} colour ${c}`).toBe(true);
    }
  });

  it('every line fits a bubble (at most LOBBY_LINE_MAX), has no link or number, and lobbyLine cycles', () => {
    const lines = [...life.staff.flatMap((s) => [...(s.lines ?? []), ...(s.bell ? [s.bell] : [])]), ...(life.porter.lines ?? []), ...life.pairs.flatMap((p) => p.lines.flat())];
    expect(lines.length).toBeGreaterThan(20);
    for (const t of lines) {
      expect(t.length, t).toBeLessThanOrEqual(LOBBY_LINE_MAX);
      expect(/https?:|www\.|\d/.test(t), t).toBe(false);
    }
    expect(lobbyLine(['a', 'b'], 0)).toBe('a');
    expect(lobbyLine(['a', 'b'], 3)).toBe('b');
    expect(lobbyLine(['a', 'b'], -1)).toBe('b');
    expect(lobbyLine([], 2)).toBe('');
  });

  it('every figure stands on a free cell the door reaches, never on the door zone or the lift spot', () => {
    const grid = publicGrid(lobby);
    const keep = [doorZoneRect(lobby.room), liftSpotRect()];
    for (const f of figures) {
      expect(isCellFree(grid, f.col, f.row), `${f.id} at ${f.col},${f.row}`).toBe(true);
      expect(reachable(lobby, cellCentre(f.col, f.row)), f.id).toBe(true);
      const cell = { x: f.col * BUILD_CELL, y: f.row * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL };
      for (const r of keep) expect(rectsOverlap(cell, r), `${f.id} on a kept spot`).toBe(false);
    }
    // The staff stand at their plan posts.
    for (const s of life.staff) expect(LOBBY_POSTS[s.id], s.id).toEqual({ col: s.col, row: s.row });
  });

  it("the porter's round is one closed walk on the lobby grid that never crosses the door zone or the lift spot", () => {
    const round = porterRound(lobby);
    expect(round).not.toBeNull();
    expect(round!.length).toBeGreaterThan(life.porter.route.length);
    const keep = [doorZoneRect(lobby.room), liftSpotRect()];
    for (const p of round!) for (const r of keep) expect(p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h, `${p.x},${p.y}`).toBe(false);
  });

  it('the stairs stand in the back corner as ONE solid piece (no lone post, no flat runner pair: the 7 Dec floating pole)', () => {
    const types = lobby.items.map((i) => i.typeId);
    expect(types.filter((t) => t === 'grand_stair')).toHaveLength(1);
    expect(types).not.toContain('brass_post');
    expect(types).not.toContain('stair_runner');
    expect(types).not.toContain('banner_stand');
    expect(types).toContain('upper_arch');
  });
});
