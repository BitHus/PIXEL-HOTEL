import { expect, it } from 'vitest';
import { createNewPlayer, OPENING_BEFORE_22DEC, kitchenZone, planGhost, startNewPlacing, tavernSeats, type FurnitureItem } from '@pixel-hotel/shared';
import { servedPose } from './livingTables3d.ts';
import { isTableVase, vaseOffsets, VASE_PLATE_GAP } from './vaseMotion.ts';

const state = createNewPlayer(OPENING_BEFORE_22DEC, 0);
const room = state.rooms.find(r => r.id === state.tavern.roomId)!;
const table = state.items.find(i => i.typeId === 'table' && i.roomId === room.id)!;
const settings = tavernSeats(state.items, room.id, kitchenZone(room)).filter(s => s.tableUid === table.uid)
  .map(s => ({ ...servedPose(s, false, table), item: 'roasted_turnip' as const, empty: false }));
const ghost = planGhost(room, state.items, startNewPlacing('sugarglass_vase', { x: 168, y: 368 }, null), true);
const vase: FurnitureItem = { ...table, uid: 700, typeId: 'sugarglass_vase', ...ghost };
const items = [...state.items, vase];

it('clears every combination of seated guests on the real starter, keeping the candle free', () => {
  expect(ghost).toMatchObject({ ok: true, onItemUid: table.uid });
  expect(settings).toHaveLength(4);
  const before = JSON.stringify(items);
  for (let mask = 1; mask < 16; mask++) {
    const full = settings.filter((_, n) => mask & (1 << n));
    const shift = vaseOffsets(items, full).get(vase.uid);
    expect(vaseOffsets(items, full.map(s => ({ ...s, empty: true })).reverse()).get(vase.uid)).toEqual(shift);
    if (!shift) {
      expect(full.every(s => Math.hypot(s.x - 5.25, s.z - 11.5) >= VASE_PLATE_GAP)).toBe(true);
      continue;
    }
    expect(shift.hidden).not.toBe(true);
    const x = 5.25 + shift.x, z = 11.5 + shift.z;
    expect(Math.abs(x - 6)).toBeLessThanOrEqual(.75);
    expect(Math.abs(z - 11.5)).toBeLessThanOrEqual(.24);
    expect(Math.hypot(x - 6, z - 11.5)).toBeGreaterThan(.36);
    for (const s of full) expect(Math.hypot(x - s.x, z - s.z)).toBeGreaterThanOrEqual(VASE_PLATE_GAP);
  }
  expect(vaseOffsets(items, settings).get(vase.uid)?.dy).toBe(.017);
  expect(vaseOffsets(items, [])).toHaveLength(0);
  expect(JSON.stringify(items)).toEqual(before);
});

it('rotates a short slide with the table, and keeps an empty mug clear until collected', () => {
  const turned = { ...table, facing: 'right' as const, x: 176, y: 384 };
  const mug = { ...servedPose({ x: 176, y: 304, facing: 'down' }, false, turned), item: 'root_ale' as const };
  const v = { ...vase, x: 176, y: 344 };
  const shift = vaseOffsets([turned, v], [mug]).get(v.uid)!;
  expect(shift.hidden).not.toBe(true);
  expect(Math.abs(shift.x)).toBeLessThanOrEqual(.24);
  expect(Math.hypot(shift.x, shift.z - .01)).toBeGreaterThanOrEqual(VASE_PLATE_GAP);
});

it('leaves floor vases and distant decorations alone, hides only while no safe part of the top remains', () => {
  expect(isTableVase({ ...vase, onItemUid: null })).toBe(false);
  expect(vaseOffsets(items, [settings[1]!]).size).toBe(0);
  const packed = [...settings, ...settings.map(s => ({ ...s, z: 23 - s.z }))];
  expect(vaseOffsets(items, packed).get(vase.uid)?.hidden).toBe(true);
  expect(vaseOffsets(items, settings).get(vase.uid)?.hidden).not.toBe(true);
  expect(vaseOffsets(items, []).size).toBe(0);
});

it('also moves a vase off the plate on a crate (a plain surface that is not called table)', () => {
  const crate: FurnitureItem = { ...table, uid: 800, typeId: 'crate', x: 208, y: 352, facing: 'down' };
  const seat = { x: 208, y: 304, facing: 'down' as const };
  const dish = { ...servedPose(seat, false, crate), item: 'roasted_turnip' as const, empty: false };
  const v: FurnitureItem = { ...vase, uid: 801, x: 208, y: 344, onItemUid: crate.uid };
  const shift = vaseOffsets([crate, v], [dish]).get(v.uid)!;
  expect(shift).toBeDefined();
  if (!shift.hidden) {
    expect(Math.hypot(208 / 32 + shift.x - dish.x, 328 / 32 + shift.z - dish.z)).toBeGreaterThanOrEqual(VASE_PLATE_GAP);
  }
  expect(vaseOffsets([crate, v], [])).toHaveLength(0);
});
