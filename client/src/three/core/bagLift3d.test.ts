import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { BAG_LIFT_CLEAR_PX, BAG_LIFT_MIN_FEET_PX, bagLiftPx, bagLiftTick, bagOwnsView } from './bagLift3d.ts';
import { createCameraRig } from './cameraRig.ts';
import { peekShift } from '../game/guidePeek.ts';

describe('bagLiftPx (T15-6)', () => {
  it('lifts low feet above the hotbar (360x780, bag open)', () => {
    expect(bagLiftPx(430, 340)).toBe(430 - (340 - BAG_LIFT_CLEAR_PX));
  });
  it('no lift while the feet are well above the hotbar', () => {
    expect(bagLiftPx(457, 700)).toBe(0);
  });
  it('never lifts the feet into the top band', () => {
    expect(bagLiftPx(390, 100)).toBe(390 - BAG_LIFT_MIN_FEET_PX);
  });

  it.each([0.6, 1, 2.5])('holds the first table steady against a barrel peek at zoom %s', zoom => {
    const feet = new Vector3(12.5, 0, 10.5);
    const rig = createCameraRig(feet);
    rig.setSize(1280, 800);
    rig.zoomBy(zoom);
    rig.pan(0, 215, true);
    const home = rig.toScreen(feet);
    // At the first table the guide's barrel is just inside the top edge until the bag lifts the picture.
    const safe = { x: 20, y: 170, w: 1240, h: 546 };
    let open = true;
    const ui = {
      classList: { contains: (name: string) => name === 'inv3d-on' && open },
      querySelector: () => ({ getBoundingClientRect: () => ({ top: 448 }) }),
    } as unknown as HTMLElement;
    const lift = bagLiftTick(ui, rig, () => feet);
    const frame = () => {
      rig.update(1 / 60, null);
      lift();
      const avatar = rig.toScreen(feet);
      const { dy } = peekShift({ x: 900, y: avatar.y - 440 }, avatar, safe, true);
      if (!bagOwnsView(ui, rig)) rig.pan(0, dy * 0.1, true);
    };
    expect(bagOwnsView(ui, rig)).toBe(true);
    for (let i = 0; i < 90; i++) frame();
    expect(rig.toScreen(feet).y).toBeCloseTo(420);
    expect(rig.lift).toBeCloseTo(home.y - 420);
    open = false;
    frame();
    expect(bagOwnsView(ui, rig)).toBe(true);
    for (let i = 0; i < 60; i++) frame();
    expect(bagOwnsView(ui, rig)).toBe(false);
    expect(rig.toScreen(feet).y).toBeCloseTo(home.y);
  });
});
