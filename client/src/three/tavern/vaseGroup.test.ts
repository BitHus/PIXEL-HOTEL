import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createNewPlayer, OPENING_BEFORE_22DEC, kitchenZone, planGhost, startNewPlacing, tavernSeats, type FurnitureItem } from '@pixel-hotel/shared';
import { RoomView3d } from '../room/roomView.ts';
import { servedPose } from './livingTables3d.ts';
import { vaseOffsets, VASE_PLATE_GAP } from './vaseMotion.ts';

const s = createNewPlayer(OPENING_BEFORE_22DEC, 0);
const room = s.rooms.find(r => r.id === s.tavern.roomId)!;
const table = s.items.find(i => i.typeId === 'table' && i.roomId === room.id)!;
const plates = tavernSeats(s.items, room.id, kitchenZone(room)).filter(i => i.tableUid === table.uid)
  .map(seat => ({ ...servedPose(seat, false, table), item: 'roasted_turnip' as const }));
function arrange(points: [number, number, string?][]) {
  const placed: FurnitureItem[] = [];
  for (const [x, y, typeId = 'sugarglass_vase'] of points) {
    const plan = planGhost(room, [...s.items, ...placed], startNewPlacing(typeId, { x, y }, null), true);
    expect(plan).toMatchObject({ ok: true, x, y: y + 16, onItemUid: table.uid });
    placed.push({ ...table, uid: 700 + placed.length, typeId, ...plan });
  }
  return placed;
}

it('keeps three legal decorations visible regardless of which vase was placed first', () => {
  const props = arrange([[168, 368], [208, 360], [208, 376]]);
  const meal = [plates[0]!, plates[3]!];
  const shifts = vaseOffsets([table, ...props], meal);
  const reverse = vaseOffsets([...props].reverse().concat(table), [...meal].reverse());
  expect(reverse).toEqual(shifts);
  const otherIds = props.map((p, i) => ({ ...p, uid: 800 - i }));
  const again = vaseOffsets([table, ...otherIds], meal);
  expect(shifts.size).toBe(2);
  const points = props.map((prop, i) => {
    const shift = shifts.get(prop.uid);
    expect(again.get(otherIds[i]!.uid)).toEqual(shift);
    expect(shift?.hidden).not.toBe(true);
    return { x: prop.x / 32 + (shift?.x ?? 0), z: prop.y / 32 - .5 + (shift?.z ?? 0) };
  });
  for (const [i, p] of points.entries()) {
    for (const q of points.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(.46);
    for (const q of meal) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(VASE_PLATE_GAP);
  }
});

it('reserves the stationary prop even when two vases must move', () => {
  const props = arrange([[168, 360], [168, 376], [216, 368, 'lamp']]);
  const shifts = vaseOffsets([table, ...props], [plates[0]!, plates[2]!]);
  expect(shifts.has(702)).toBe(false);
  for (const p of props.slice(0, 2)) {
    const shift = shifts.get(p.uid)!;
    if (!shift.hidden) expect(Math.hypot(p.x / 32 + shift.x - 6.75, p.y / 32 - .5 + shift.z - 11.5)).toBeGreaterThanOrEqual(.73);
  }
});

it('uses actual current positions on service, interruption, clearing and Build, leaving short slides animated', () => {
  const props = arrange([[168, 360], [168, 376]]);
  const vases = new Map(props.map(p => {
    const home = new THREE.Vector3(p.x / 32, .82, p.y / 32 - .5);
    const model = new THREE.Group();
    model.position.copy(home);
    return [p.uid, { home, model, tucked: false }] as const;
  }));
  const view: RoomView3d = Object.assign(Object.create(RoomView3d.prototype), { items: [table, ...props], vases, hidden: new Set() });
  const a = vases.get(700)!, b = vases.get(701)!;
  const meal = [plates[0]!, plates[2]!];
  for (const [dishes, frames] of [[meal, 3], [[], 4], [meal, 38], [[], 38]] as const) {
    view.setTableware(dishes);
    for (let frame = 0; frame < frames; frame++) {
      view.updateVases(1 / 60, false, false);
      const p = a.model.position, q = b.model.position;
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(.46);
      for (const v of [p, q]) expect(Math.hypot(v.x - 6, v.z - 11.5)).toBeGreaterThan(.36);
      if (frames === 3 && !frame) expect(q.x).toBeGreaterThan(5.25);
      if (frames === 3 && !frame) expect(q.x).toBeLessThan(5.64);
    }
  }
  for (const v of vases.values()) expect(v.model.position).toEqual(v.home);
  view.setTableware(meal);
  view.updateVases(1 / 60, false, true);
  expect(b.model.position.x).toBeCloseTo(5.640625);
  view.updateVases(1 / 60, true, false);
  for (const v of vases.values()) expect(v.model.position).toEqual(v.home);
});

it.each([false, true])('keeps stew off the cheese board, including empty plates and the first visible frame (right first %s)', rightFirst => {
  const props = arrange([[168, 368], [216, 368, 'cheese_board']]);
  const items = [table, ...props];
  const before = JSON.stringify(items);
  const views = new Map(props.map(p => {
    const home = new THREE.Vector3(p.x / 32, .82, p.y / 32 - .5);
    const model = new THREE.Group();
    model.position.copy(home);
    return [p.uid, { home, model, tucked: false }] as const;
  }));
  const view: RoomView3d = Object.assign(Object.create(RoomView3d.prototype), { items, vases: views, hidden: new Set() });
  const a = views.get(700)!, board = views.get(701)!;
  const [left, right] = plates.slice(0, 2).map(p => ({ ...p, item: 'potato_stew' as const }));
  const order = rightFirst ? [right!, left!] : [left!, right!];
  for (const stage of [order.slice(0, 1), order, order.map(p => ({ ...p, empty: true })), order.slice(1), []]) {
    view.setTableware(stage);
    for (let f = 0; f < 36; f++) {
      view.updateVases(1 / 60, false, false);
      expect(board.model.visible).toBe(!stage.some(p => p.x === right!.x));
      expect(a.model.visible).toBe(true);
      for (const p of stage) {
        expect(Math.hypot(a.model.position.x - p.x, a.model.position.z - p.z)).toBeGreaterThan(.41);
        if (board.model.visible) expect(Math.hypot(board.model.position.x - p.x, board.model.position.z - p.z)).toBeGreaterThan(.55);
      }
    }
  }
  expect(board.model.position.y).toBeCloseTo(.837);
  expect(a.model.position).toEqual(a.home);
  view.setTableware(order);
  view.updateVases(1 / 60, false, true);
  expect(board.model.visible).toBe(false);
  view.updateVases(1 / 60, true, false);
  expect(board.model.visible).toBe(true);
  expect(board.model.position).toEqual(board.home);
  expect(JSON.stringify(items)).toEqual(before);
});
