import type { FurnitureItem } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { catchInSight, catchTurn } from './catchGlance.ts';

const guest = { x: 160, y: 192 };
const towardWall = Math.PI;
const visible = () => true;
const empty: FurnitureItem = {
  uid: 1, typeId: 'best_catch_plaque', ownerId: 1, roomId: 1, x: 160, y: 96, facing: 'down', onItemUid: null,
};
const record: FurnitureItem = { ...empty, shown: { ids: ['pebble_perch'] } };
const pantry: FurnitureItem = { ...empty, uid: 2, typeId: 'pantry', y: 160 };

describe('a guest glancing at a mounted catch', () => {
  it('ignores a bare wall, an empty plaque and an unrelated filled display', () => {
    expect(catchInSight(guest, towardWall, [], visible)).toBeNull();
    expect(catchInSight(guest, towardWall, [empty], visible)).toBeNull();
    expect(catchInSight(guest, towardWall, [{ ...record, typeId: 'curio_shelf', shown: { ids: ['pearl'] } }], visible)).toBeNull();
  });

  it('chooses the closest visible record and skips a hidden wall', () => {
    const other = { ...record, uid: 3, x: 224 };
    expect(catchInSight(guest, towardWall, [record, other], visible)).toBe(record);
    expect(catchInSight(guest, towardWall, [other, record], uid => uid !== record.uid)).toBe(other);
    expect(catchInSight(guest, towardWall, [record], () => false)).toBeNull();
  });

  it('loses sight of the catch behind a tall pantry but sees past one beside the path', () => {
    expect(catchInSight(guest, towardWall, [record, pantry], visible)).toBeNull();
    expect(catchInSight(guest, towardWall, [record, { ...pantry, x: 256 }], visible)).toBe(record);
  });

  it('looks over the tabletop despite the taller sprite', () => {
    expect(catchInSight(guest, towardWall, [{ ...pantry, typeId: 'chair', ...guest }, record], visible)).toBe(record);
    expect(catchInSight(guest, towardWall, [{ ...pantry, typeId: 'table' }, record], visible)).toBe(record);
  });

  it('ignores a distant catch, a plaque underfoot and one behind the guest', () => {
    expect(catchInSight(guest, towardWall, [{ ...record, y: 32 }], visible)).toBeNull();
    expect(catchInSight(guest, towardWall, [{ ...record, y: 184 }], visible)).toBeNull();
    expect(catchInSight(guest, 0, [record], visible)).toBeNull();
    expect(catchInSight(guest, Math.PI / 2, [record], visible)).toBe(record);
  });

  it('turns the short way across the yaw boundary and limits glances to either side', () => {
    expect(catchTurn(guest, towardWall, record)).toBeCloseTo(0);
    expect(catchTurn(guest, towardWall, { ...record, x: 144 })).toBeCloseTo(Math.atan(16 / 96));
    expect(catchTurn(guest, -Math.PI, { ...record, x: 176 })).toBeCloseTo(-Math.atan(16 / 96));
    expect(catchTurn(guest, Math.PI / 2, record)).toBeCloseTo(0.88);
    expect(catchTurn(guest, -Math.PI / 2, record)).toBeCloseTo(-0.88);
  });
});
