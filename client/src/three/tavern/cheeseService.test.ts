import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { createNewPlayer, OPENING_BEFORE_22DEC, kitchenZone, planGhost, rotateInPlace, startNewPlacing, tavernSeats, type FurnitureItem, type Guest } from '@pixel-hotel/shared';
import { RoomView3d } from '../room/roomView.ts';
import { LivingTables3d } from './livingTables3d.ts';

it('restores a cheese board and its pick area through service, moving, rotating, repainting and clearing twice', () => {
  const ctx = new Proxy({}, { get: (_, p) => p === 'canvas' ? undefined : () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64 }) });
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });
  try {
    const state = createNewPlayer(OPENING_BEFORE_22DEC, 0);
    const room = state.rooms.find(r => r.id === state.tavern.roomId)!;
    const items = state.items.filter(i => i.uid !== 10 && i.uid !== 11);
    const table = items.find(i => i.uid === 7)!;
    function placed(uid: number, typeId: string, x: number, y: number): FurnitureItem {
      const plan = planGhost(room, items.filter(i => i.uid !== uid), startNewPlacing(typeId, { x, y }, null), false);
      expect(plan.ok).toBe(true);
      return { ...table, uid, typeId, x: plan.x, y: plan.y, facing: plan.facing, onItemUid: plan.onItemUid };
    }
    items.push(placed(99700, 'sugarglass_vase', 168, 368));
    const board = placed(99701, 'cheese_board', 216, 368);
    items.push(board);
    items.push(placed(99702, 'waiting_bench', 176, 336));
    expect(board.onItemUid).toBe(table.uid);
    const seat = tavernSeats(items, room.id, kitchenZone(room)).find(s => s.uid === 9)!;
    const guest = { ...seat, id: -902, phase: 'eat', seated: true, seat: {uid: seat.uid, index: seat.index}, order: {item:'potato_stew'} } as unknown as Guest;
    const empty = { ...seat.spot, id: 21, seatUid: seat.uid, seatIndex: seat.index, coins: 0, gems: 0, dish: 'potato_stew' as const };
    const scene = new THREE.Scene();
    const view = new RoomView3d(scene, room, items);
    const service = new LivingTables3d(scene, view);
    const model = () => view.model(board.uid)!;
    const at = (x: number) => view.pick(new THREE.Raycaster(new THREE.Vector3(x, 6, 11.5), new THREE.Vector3(0, -1, 0)))?.uid;
    const frame = (build = false) => view.updateVases(1 / 60, build, false);
    service.sync([], []);
    frame();
    const start = model().position.clone();
    expect(start.toArray()).toEqual([6.75, .837, 11.5]);
    expect(at(start.x)).toBe(board.uid);
    const turned = rotateInPlace(room, items, board.uid)!;
    expect(turned.find(i => i.uid === board.uid)!.rot).toBe(15);
    for (let round = 0; round < 2; round++) {
      service.sync([guest], []);
      frame();
      expect(model().visible).toBe(false);
      expect(at(start.x)).not.toBe(board.uid);
      frame(true);
      expect(at(start.x)).toBe(board.uid);
      const moved = placed(board.uid, 'cheese_board', 208, 368);
      view.setItems(items.map(i => i.uid === board.uid ? moved : i));
      frame(true);
      expect(at(moved.x / 32)).toBe(board.uid);
      view.setItems(turned);
      frame(true);
      expect(model().rotation.y).toBeCloseTo(Math.PI / 12);
      frame();
      expect(model().visible).toBe(false);
      service.sync([], [empty]);
      view.setRoom({ ...room }, view.items);
      frame();
      expect(model().visible).toBe(false);
      service.sync([], []);
      frame();
      expect(model().position).toEqual(start);
      expect(at(start.x)).toBe(board.uid);
      expect(view.item(board.uid)).toEqual(turned.find(i => i.uid === board.uid));
      view.setItems(items);
      frame();
      expect(view.item(board.uid)).toEqual(board);
    }
  } finally { vi.unstubAllGlobals(); }
});
