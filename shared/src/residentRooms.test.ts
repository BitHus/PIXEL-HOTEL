// The residents' example rooms (27 Dec): every piece exists and stands by the normal rules, every seat and the resident can be reached,
// nothing reaches a save, and every piece can say how to get it.
import { describe, expect, it } from 'vitest';
import clothing from '../data/clothing.json';
import { BUILD_CELL } from './config.ts';
import { canPlace, footprintRect, freeCentre, getFurnitureType, topRect } from './furniture.ts';
import { hotelDoorTarget, isPublicRoomId, LOBBY_LINE_MAX, NEIGHBOURS, PLATE_LINE_MAX, publicGrid, publicPath, publicSpotAt, suiteArrival } from './grandHotel.ts';
import { howToGet, howToGetStyle } from './howToGet.ts';
import { cellAt, isCellFree } from './nav.ts';
import { createNewPlayer } from './newPlayer.ts';
import { isPaletteName } from './palette.ts';
import { RESIDENT_ROOMS, residentScene, type ResidentScene } from './residentRooms.ts';
import { createRoom, defaultShape, doorZoneRect, shapesFor } from './room.ts';
import { toSaveText } from './save.ts';
import { planSit } from './seats.ts';
import { anchorReach } from './standUp.ts';

const scenes = RESIDENT_ROOMS.map((r) => [r.resident, residentScene(r.resident)!] as const);
const each = (f: (s: ResidentScene, id: string) => void) => () => scenes.forEach(([id, s]) => f(s, id));

describe("the residents' example rooms", () => {
  it('are eight public data rooms, each of another resident; the other four doors have none', () => {
    expect(scenes).toHaveLength(8);
    expect(new Set(scenes.map(([, s]) => s.room.id)).size).toBe(8);
    expect(new Set(scenes.map(([, s]) => s.name)).size).toBe(8);
    for (const [id, s] of scenes) {
      expect(isPublicRoomId(s.room.id)).toBe(true);
      expect(s.room.id).toBeGreaterThan(-100); // -100 and below: the castle square and the other data places
      expect(s.items.every((i) => i.uid < 0 && i.roomId === s.room.id)).toBe(true);
      expect(new Set(s.items.map((i) => i.uid)).size).toBe(s.items.length);
      expect(residentScene(id)).toEqual(s);
    }
    expect(NEIGHBOURS.filter((n) => residentScene(n.id) === null).map((n) => n.id).sort()).toEqual(['agatha_flint', 'bram_ottershaw', 'nell_quickpenny', 'wilmot_thrush']);
    for (const s of shapesFor('hotel')) expect(s.id).not.toMatch(/^grand_room/);
  });

  it('are at most as big as the first room of a player, so each can be built again', each((s) => {
    const own = createRoom(1, 'hotel', 1, 1, defaultShape('hotel'));
    expect(s.room.w).toBeLessThanOrEqual(own.w);
    expect(s.room.h).toBeLessThanOrEqual(own.h);
  }));

  it('every floor and wall piece passes the normal placement rule; every small piece stands on a top, clear of the others', each((s, id) => {
    const placed: typeof s.items = [];
    for (const it of s.items) {
      const type = getFurnitureType(it.typeId);
      const what = `${id}: ${it.typeId} at ${it.x / BUILD_CELL},${it.y / BUILD_CELL}`;
      if (it.onItemUid === null) {
        expect(canPlace(s.room, placed, type, it.x, it.y, it.facing), what).toBe(true);
      } else {
        const under = s.items.find((o) => o.uid === it.onItemUid)!;
        const top = topRect(under, getFurnitureType(under.typeId))!;
        const c = freeCentre(it, type);
        expect(type.onSurface, what).toBe(true);
        expect(c.x > top.x && c.x < top.x + top.w && c.y > top.y && c.y < top.y + top.h, what).toBe(true);
        for (const o of placed.filter((p) => p.onItemUid === it.onItemUid)) expect(Math.hypot(freeCentre(o, getFurnitureType(o.typeId)).x - c.x, freeCentre(o, getFurnitureType(o.typeId)).y - c.y), what).toBeGreaterThanOrEqual(16);
      }
      placed.push(it);
    }
  }));

  it('from the door every seat and the resident can be reached; the resident stands on a free cell', each((s, id) => {
    const grid = publicGrid(s);
    const door = suiteArrival(s.room);
    expect(publicSpotAt(s, door)).toBeNull();
    const z = doorZoneRect(s.room);
    expect(publicSpotAt(s, { x: z.x + z.w / 2, y: z.y + z.h / 2 })).toEqual({ at: 'door' });
    expect(anchorReach(grid, door)).not.toBeNull();
    for (const it of s.items) {
      const type = getFurnitureType(it.typeId);
      type.seats.forEach((_, k) => expect(planSit(grid, door, it, type, null, type.seats.map((_, j) => j).filter((j) => j !== k)), `${id}: ${it.typeId} seat ${k}`).not.toBeNull());
    }
    const at = { x: (s.host.col + 0.5) * BUILD_CELL, y: (s.host.row + 0.5) * BUILD_CELL };
    const c = cellAt(grid, at);
    expect(isCellFree(grid, c.c, c.r), `${id} stands free`).toBe(true);
    const end = publicPath(s, door, at, grid)?.at(-1);
    expect(end && Math.hypot(end.x - at.x, end.y - at.y) < BUILD_CELL, `${id} can be reached`).toBe(true);
    expect(s.items.some((i) => getFurnitureType(i.typeId).blocks && i.onItemUid === null && !getFurnitureType(i.typeId).wall && inside(footprintRect(i, getFurnitureType(i.typeId)), at))).toBe(false);
  }));

  it('the resident wears real clothes and says short lines without a number; the room name fits the door plate', each((s, id) => {
    const l = s.host.look;
    for (const [slot, v] of [['top', l.top], ['bottoms', l.bottoms], ['hat', l.hat], ['outer', l.outer]] as const) if (v) expect((clothing as { id: string; slot: string }[]).some((c) => c.slot === slot && c.id === v), `${id} ${slot} ${v}`).toBe(true);
    for (const c of [l.skin, l.topColor, l.legs, l.shoes]) expect(isPaletteName(c), c).toBe(true);
    expect(s.host.lines!.length).toBeGreaterThanOrEqual(3);
    for (const t of s.host.lines!) expect(t.length <= LOBBY_LINE_MAX && !/\d/.test(t), t).toBe(true);
    expect(s.name.length).toBeLessThanOrEqual(PLATE_LINE_MAX + 4);
  }));

  it('every piece, floor and wall says how to get it, in plain words', each((s, id) => {
    for (const t of [...s.items.map((i) => howToGet(i.typeId)), howToGetStyle('floor', s.room.floorStyle), howToGetStyle('wall', s.room.wallStyle)]) expect(t, id).toMatch(/^(Buy|Make|Grow|Win|Find) it/);
  }));

  it('the ladder: the first two rooms are all for sale, and only the last one holds legendary pieces', () => {
    for (const [, s] of scenes.slice(0, 2)) for (const i of s.items) expect(howToGet(i.typeId)).toMatch(/^Buy it at Castle Square, \d+ gems$/);
    expect(scenes.filter(([, s]) => s.items.some((i) => getFurnitureType(i.typeId).rank === 'legendary')).map(([id]) => id)).toEqual(['coralie_vane']);
    expect(howToGet('bed')).toBe('Buy it at Castle Square, 75 gems');
  });

  it('a door on the landing opens the room, and nothing of it reaches a save', () => {
    const n = NEIGHBOURS.find((x) => x.id === 'fenna_reedwhistle')!;
    expect(hotelDoorTarget({ from: 'landing', floor: n.floor, slot: n.slot })).toEqual({ go: 'room', id: n.id });
    const saved = JSON.parse(toSaveText(createNewPlayer(undefined, 0), 0)) as { state: { rooms: { id: number }[]; items: { uid: number }[] } };
    expect(saved.state.rooms.every((r) => r.id >= 0)).toBe(true);
    expect(saved.state.items.every((i) => i.uid >= 0)).toBe(true);
  });

  it("the fisher's plaque holds a fish of its own, not the player's", () => {
    const s = residentScene('fenna_reedwhistle')!;
    const plaque = s.items.find((i) => i.typeId === 'best_catch_plaque')!;
    expect(s.showcases.get(plaque.uid)?.plaque?.id).toBe('stripe_pike');
  });
});

function inside(r: { x: number; y: number; w: number; h: number }, p: { x: number; y: number }): boolean {
  return p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
}
