// Living tables: a served guest's mug shows, the leftover shows empty, both are removed, and the models are pooled (no new geometry per serve).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createNewPlayer, OPENING_BEFORE_22DEC, kitchenZone, tavernSeats, type Guest, type Mess } from '@pixel-hotel/shared';
import { LivingTables3d, servedPose } from './livingTables3d.ts';

const guest = (id: number, phase: Guest['phase']): Guest => ({ id, x: 100, y: 100, facing: 'down', seated: true, path: [], phase, order: { item: 'root_ale' } }) as unknown as Guest;
const leftover = (id: number): Mess => ({ id, seatUid: 1, seatIndex: 0, x: 120, y: 90, coins: 0, gems: 0, dish: 'root_ale' });

describe('LivingTables3d', () => {
  it('shows the served item while eating, the empty leftover after, then nothing', () => {
    const t = new LivingTables3d(new THREE.Scene());
    t.sync([guest(1, 'order')], []);
    expect(t.count).toBe(0);
    t.sync([guest(1, 'eat')], []);
    expect(t.count).toBe(1);
    t.sync([], [leftover(5)]);
    expect(t.count).toBe(1);
    t.sync([], []);
    expect(t.count).toBe(0);
  });

  it('steam: over a hot dish while it is eaten; not over a mug or an empty plate', () => {
    const t = new LivingTables3d(new THREE.Scene());
    const stew = (id: number): Guest => ({ ...guest(id, 'eat'), order: { item: 'potato_stew' } }) as unknown as Guest;
    t.sync([stew(1), guest(2, 'eat')], [{ ...leftover(5), dish: 'potato_stew' }]);
    expect(t.steaming).toBe(1);
    t.sync([], [{ ...leftover(5), dish: 'potato_stew' }]);
    expect(t.steaming).toBe(0);
  });

  it('pools: the same model object comes back, and nothing is pickable', () => {
    const scene = new THREE.Scene();
    const t = new LivingTables3d(scene);
    // TAVPERF: the pooled models live off the scene (the drawn layer is one merged batch of them).
    const root = (t as unknown as { hold: THREE.Group }).hold;
    t.sync([guest(1, 'eat')], []);
    const first = root.children[0]!;
    t.sync([], []);
    t.sync([guest(2, 'eat')], []);
    expect(root.children[0]).toBe(first);
    first.position.set(0, 0, 0);
    first.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(first, true)).toHaveLength(0);
    t.drawn.updateMatrixWorld(true);
    expect(new THREE.Raycaster(new THREE.Vector3(100 / 32, 5, 100 / 32), new THREE.Vector3(0, -1, 0)).intersectObject(t.drawn, true)).toHaveLength(0);
  });
});

describe('table settings', () => {
  const state = createNewPlayer(OPENING_BEFORE_22DEC, 0);
  const room = state.rooms.find(r => r.id === state.tavern.roomId)!;
  const items = state.items;
  const table = items.find(i => i.typeId === 'table')!;
  const seats = tavernSeats(items, room.id, kitchenZone(room));
  const places = seats.filter(s => s.tableUid === table.uid);
  const onSeat = (s: typeof seats[number]): Guest => ({
    ...guest(s.uid, 'eat'), seat: { uid: s.uid, index: s.index }, x: s.x, y: s.y, facing: s.facing,
  });
  const empty = (s: typeof seats[number]): Mess => ({
    ...leftover(s.uid), seatUid: s.uid, seatIndex: s.index, ...s.spot,
  });
  function setup() {
    const tables = new LivingTables3d(new THREE.Scene(), { room, items });
    const root = (tables as unknown as { hold: THREE.Group }).hold;
    return { tables, points: () => root.children.map(c => c.position.clone()) };
  }

  it('keeps the four rims apart through service and clearing without moving pickup points', () => {
    const { tables, points } = setup();
    const mess = places.map(empty);
    const before = JSON.stringify(mess);
    tables.sync(places.map(onSeat), []);
    const full = points();
    expect(full).toHaveLength(4);
    for (const [i, p] of full.entries()) {
      expect(Math.hypot(p.x - 6, p.z - 11.5)).toBeGreaterThan(0.34);
      for (const q of full.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.412);
    }
    tables.sync(places.slice(0, 2).map(onSeat), mess.slice(2));
    expect(points()).toHaveLength(4);
    expect(points()).toEqual(expect.arrayContaining(full));
    tables.sync([], mess);
    expect(points()).toHaveLength(4);
    expect(points()).toEqual(expect.arrayContaining(full));
    expect(JSON.stringify(mess)).toBe(before);
  });

  it('rotates the settings around the table centre, keeping side plates on the runner', () => {
    const turned = { ...table, facing: 'right' as const, x: 176, y: 384 };
    const end = servedPose({ x: 176, y: 304, facing: 'down' }, false, turned);
    const side = servedPose({ x: 144, y: 336, facing: 'right' }, false, turned);
    expect(end.x).toBeCloseTo(5.5);
    expect(end.z).toBeCloseTo(10.26);
    expect(end.y).toBeCloseTo(0.82);
    expect(side.x).toBeCloseTo(5.275);
    expect(side.z).toBeCloseTo(10.64);
    expect(side.y).toBeCloseTo(0.837);
    expect(Math.hypot(side.x - end.x, side.z - end.z)).toBeGreaterThan(0.412);
  });

  it('uses the support height for seats and their dishes, including a seated bar stool', () => {
    const { tables, points } = setup();
    const stool = seats.find(s => items.some(i => i.uid === s.uid && i.typeId === 'bar_stool'))!;
    tables.sync([onSeat(stool)], []);
    expect(points()[0]!.y).toBeCloseTo(1.12);
    tables.sync([], [empty(stool)]);
    expect(points()[0]!.y).toBeCloseTo(1.12);
    expect(servedPose(stool, false, { ...table, typeId: 'cask_table' }).y).toBeCloseTo(0.94);
    expect(servedPose(stool, false, { ...table, typeId: 'table_for_two' }).y).toBeCloseTo(0.75);
  });

  it('keeps an unmatched dish at the old location and standing guests at bar reach', () => {
    const { tables, points } = setup();
    const seat = places[0]!;
    const standing = { ...onSeat(seat), kind2: 'bar' as const, phase: 'bar_drink' as const, seat: null };
    tables.sync([standing], [{ ...empty(seat), x: 32, y: 64 }]);
    expect(points()[0]!.y).toBeCloseTo(1.12);
    expect(points()[0]!.x).toBeCloseTo(seat.x / 32 + 0.55);
    expect(points()[1]).toEqual(new THREE.Vector3(1, 0.82, 2));
  });
});

describe('settings on a plain table and on a crate', () => {
  const state = createNewPlayer(OPENING_BEFORE_22DEC, 0);
  const room = state.rooms.find(r => r.id === state.tavern.roomId)!;
  const base = state.items.find(i => i.typeId === 'table')!;
  for (const typeId of ['glazed_table', 'table_for_two', 'plank_table'] as const) {
    it(`keeps four full ${typeId} plates apart and on the top`, () => {
      const table = { ...base, typeId };
      const items = state.items.map(i => i.uid === base.uid ? table : i);
      const places = tavernSeats(items, room.id, kitchenZone(room)).filter(s => s.tableUid === table.uid);
      const tables = new LivingTables3d(new THREE.Scene(), { room, items });
      tables.sync(places.map(s => ({ ...guest(s.uid, 'eat'), seat: { uid: s.uid, index: s.index }, x: s.x, y: s.y, facing: s.facing }) as Guest), []);
      const pts = (tables as unknown as { hold: THREE.Group }).hold.children.map(c => c.position);
      expect(pts).toHaveLength(places.length);
      for (const [i, p] of pts.entries()) for (const q of pts.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.41);
    });
  }
});
