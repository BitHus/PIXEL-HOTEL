import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { createNewPlayer, footprintRect, getFurnitureType, kitchenZone, planPlacement, rotateInPlace, tavernSeats, type FurnitureItem, type Guest } from '@pixel-hotel/shared';
import { RoomView3d } from '../room/roomView.ts';
import { LivingTables3d, servedPose } from './livingTables3d.ts';

it('updates served settings without a guest tick after a repaint, a move or a changed stack', () => {
  const ctx = new Proxy({}, { get: (_, p) => p === 'canvas' ? undefined : () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64 }) });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });
  try {
    const state = createNewPlayer(undefined, 0);
    const room = state.rooms.find(r => r.id === state.tavern.roomId)!;
    const table = state.items.find(i => i.typeId === 'table')!;
    const seats = tavernSeats(state.items, room.id, kitchenZone(room)).filter(s => s.tableUid === table.uid);
    const seat = seats[0]!;
    const pose = servedPose(seat, false, table);
    const type = getFurnitureType('sugarglass_vase');
    const plan = planPlacement(room, state.items, type, Math.round(pose.x * 32), Math.round(pose.z * 32) + 16, 'down');
    expect(plan).toMatchObject({ ok: true, onItemUid: table.uid });
    const vase: FurnitureItem = { ...table, uid: 9000, typeId: type.id, x: plan.x, y: plan.y, facing: 'down', onItemUid: table.uid };
    const items = [...state.items, vase];
    const scene = new THREE.Scene();
    const view = new RoomView3d(scene, room, items);
    const service = new LivingTables3d(scene, view);
    const guest = { ...seat, id: -10, phase: 'eat', seated: true, seat: {uid: seat.uid, index: seat.index}, order: {item:'roasted_turnip'} } as unknown as Guest;
    const model = view.model(vase.uid)!;
    const home = model.position.clone();
    const hit = (p: THREE.Vector3) => view.pick(new THREE.Raycaster(new THREE.Vector3(p.x, 6, p.z), new THREE.Vector3(0, -1, 0)))?.uid;
    expect(hit(home)).toBe(vase.uid);
    service.sync([guest], []);
    const offsets = () => Reflect.get(view, 'shifts') as ReadonlyMap<number, unknown>;
    const initial = offsets();
    expect(initial.has(vase.uid)).toBe(true);
    service.sync([{ ...guest, patienceMs: 2000 }], []);
    expect(offsets()).toBe(initial);
    view.updateVases(1 / 60, false, false);
    const first = model.position.distanceTo(home);
    expect(first).toBeGreaterThan(0);
    view.updateVases(0, false, true);
    const shifted = model.position.clone();
    expect(first).toBeLessThan(shifted.distanceTo(home));
    expect(hit(shifted)).toBe(vase.uid);
    expect(hit(home)).not.toBe(vase.uid);
    // rooms3d.redrawRoom after a paint change redraws the room without a tavern store refresh.
    view.setRoom({ ...room }, view.items);
    expect(offsets()).not.toBe(initial);
    view.updateVases(1 / 60, false, false);
    expect(view.model(vase.uid)!.position).toEqual(shifted);
    expect(hit(shifted)).toBe(vase.uid);
    view.setItems(state.items); // Pick the vase up with its dish still present.
    expect(view.model(vase.uid)).toBeUndefined();
    view.setItems(items); // Place it again without waiting for any guest event.
    view.updateVases(0, false, true);
    expect(view.model(vase.uid)!.position).toEqual(shifted);
    // A changed stack can keep the vase model but change its only free landing spot.
    const extra = planPlacement(room, items, type, Math.round(shifted.x * 32), Math.round(shifted.z * 32) + 16, 'down');
    expect(extra).toMatchObject({ok:true, onItemUid:table.uid});
    const second = { ...vase, uid:9001, x:extra.x, y:extra.y };
    view.setItems([...items, second]);
    view.updateVases(0, false, true);
    const changed = view.model(vase.uid)!;
    expect(changed.visible && changed.position.equals(shifted)).toBe(false);
    view.setItems(items);
    view.updateVases(0, false, true);
    expect(view.model(vase.uid)!.position).toEqual(shifted);
    // Isolate the table and its rider from any chair collisions,
    // then use a leftover at the new spot to test a real rotation with a fixed pickup.
    const turned = rotateInPlace(room, [table, vase], table.uid)!;
    expect(turned).not.toBeNull();
    const rider = turned.find(i => i.uid === vase.uid)!;
    const rect = footprintRect(rider);
    const spot = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
    const left = { id: 21, seatUid: seat.uid, seatIndex: seat.index, ...spot, coins: 0, gems: 0, dish: 'roasted_turnip' as const };
    service.sync([], [left]);
    view.setItems(turned);
    view.updateVases(0, true, false);
    const afterTurn = view.model(vase.uid)!.position.clone();
    expect(afterTurn.x).toBe(spot.x / 32);
    expect(afterTurn.z).toBe(spot.y / 32);
    view.updateVases(0, false, true);
    expect(view.model(vase.uid)!.position.distanceTo(afterTurn)).toBeGreaterThan(0.43);
    expect(hit(afterTurn)).not.toBe(vase.uid);
    expect(view.item(vase.uid)).toEqual(rider);
    service.sync([], []);
    view.updateVases(0, false, true);
    expect(view.model(vase.uid)!.position).toEqual(afterTurn);
    view.setRoom({ ...room }, items);
    view.updateVases(0, false, true);
    expect(view.model(vase.uid)!.position).toEqual(home);
  } finally { vi.unstubAllGlobals(); }
});
