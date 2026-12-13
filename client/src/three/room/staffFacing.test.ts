// TAVERN LOOK 13 DEC: the register on a bar faces the staff side for every bar facing (owner: "still facing the wrong way").
import { describe, expect, it } from 'vitest';
import { createNewPlayer, type Facing } from '@pixel-hotel/shared';
import { YAW } from '../core/facing.ts';
import { staffFacingYaw } from './staffFacing.ts';

describe('staff-facing register', () => {
  it('turns its front away from the bar front (toward the staff behind), for every bar facing', () => {
    for (const f of ['down', 'up', 'left', 'right'] as Facing[]) {
      const yaw = staffFacingYaw('register', { typeId: 'bar', facing: f })!;
      // The model's front (+z after the turn) points opposite to the bar's front.
      const front = [Math.sin(yaw), Math.cos(yaw)];
      const barFront = [Math.sin(YAW[f]), Math.cos(YAW[f])];
      expect(front[0]! * barFront[0]! + front[1]! * barFront[1]!).toBeCloseTo(-1);
    }
  });
  it('leaves taps, floor registers and other surfaces alone', () => {
    expect(staffFacingYaw('tap_stand', { typeId: 'bar', facing: 'down' })).toBeNull();
    expect(staffFacingYaw('register', undefined)).toBeNull();
    expect(staffFacingYaw('register', { typeId: 'table', facing: 'down' })).toBeNull();
  });
  it('the start tavern register (an existing save shape) stands on a bar piece and is turned', () => {
    const s = createNewPlayer();
    const reg = s.items.find((i) => i.typeId === 'register')!;
    const bar = s.items.find((i) => i.uid === reg.onItemUid)!;
    expect(staffFacingYaw(reg.typeId, bar)).toBeCloseTo(YAW[bar.facing] + Math.PI);
  });
});
