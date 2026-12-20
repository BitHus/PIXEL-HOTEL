// T15-6 BAG LIFT (tester 15 Dec, 360x780): with the bag drawer open the hotbar rides on its top edge, high up the screen, and the avatar
// stood half behind the bag. While the bag is open the rig lifts the picture until the avatar's feet are above the hotbar (cameraRig
// setLift); closed = 0. UI only: no rule, no save.
import type * as THREE from 'three';
import type { CameraRig } from './cameraRig.ts';

/** Room (CSS px) kept between the avatar's feet and the top of the lifted hotbar. */
export const BAG_LIFT_CLEAR_PX = 28;
/** The feet never go higher than this (CSS px from the top): the top bar and the avatar's body stay clear. */
export const BAG_LIFT_MIN_FEET_PX = 190;

/** The lift (CSS px) that puts the avatar's feet (`feetY` = where they stand without a lift) at least BAG_LIFT_CLEAR_PX above the hotbar top. */
export function bagLiftPx(feetY: number, hotbarTop: number): number {
  const want = Math.max(BAG_LIFT_MIN_FEET_PX, hotbarTop - BAG_LIFT_CLEAR_PX);
  return Math.max(0, Math.round(feetY - want));
}

/** A guide pan toward the barrel would undo the drawer lift and trigger another lift on the next frame.
 * Keep the guide off the camera from the opening frame until the last pixel has eased back. */
export function bagOwnsView(ui: Pick<HTMLElement, 'classList'>, rig: Pick<CameraRig, 'lift'>): boolean {
  return ui.classList.contains('inv3d-on') || rig.lift > 0;
}

/** A frame tick: reads the hotbar while the bag is open (class inv3d-on on #ui) and sets the rig's lift; one DOM read a frame only then. */
export function bagLiftTick(ui: HTMLElement, rig: CameraRig, feet: () => THREE.Vector3): () => void {
  let on = false;
  const at = { x: 0, y: 0 };
  return () => {
    const open = ui.classList.contains('inv3d-on');
    if (!open) {
      if (on) rig.setLift(0);
      on = false;
      return;
    }
    on = true;
    const bar = ui.querySelector<HTMLElement>(':scope > .hotbar');
    if (!bar) return;
    // Where the feet stand without the lift: their screen spot now plus the lift shown now.
    rig.setLift(bagLiftPx(rig.toScreen(feet(), at).y + rig.lift, bar.getBoundingClientRect().top));
  };
}
