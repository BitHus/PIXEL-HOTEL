// MARKS JITTER ON A TURN (owner 4 Dec): every screen mark (order marks, station rings, popups, nameplates) projects through the rig's
// toScreen in the SAME frame the rig moved. three's lookAt refreshes the world matrix BEFORE it sets the new rotation, so without an
// explicit matrix update the view matrix held the new position with the OLD yaw until the renderer redrew: the marks swung back and forth
// while the camera turned. These tests pin that toScreen always uses the camera exactly as it will be drawn.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createRealmCamera } from '../realm/realmCamera.ts';
import { createCameraRig } from './cameraRig.ts';

const P = new THREE.Vector3(3, 0.8, 2);

/** Where the point lands when the camera's matrices are rebuilt from its current position and rotation (what the renderer draws). */
function drawnAt(camera: THREE.Camera, w: number, h: number, p: THREE.Vector3): { x: number; y: number } {
  const c = camera.clone();
  c.updateMatrixWorld(true);
  const v = p.clone().project(c);
  return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
}

describe('camera rigs project with the up-to-date camera', () => {
  it('the room rig: after a twist, a drag and an eased update, toScreen = what is drawn', () => {
    const rig = createCameraRig({ x: 4, z: 4 });
    rig.setSize(412, 915);
    rig.update(1 / 60, null);
    for (const step of [() => rig.rotate(0.3), () => rig.drag(-40), () => rig.update(1 / 60, { x: 5, z: 3 }), () => rig.rotate(-0.7)]) {
      step();
      const got = rig.toScreen(P);
      const want = drawnAt(rig.camera, 412, 915, P);
      expect(got.x).toBeCloseTo(want.x, 6);
      expect(got.y).toBeCloseTo(want.y, 6);
    }
  });

  it('the room rig: a turn eased over frames never leaves the projection one frame behind', () => {
    const rig = createCameraRig({ x: 0, z: 0 });
    rig.setSize(800, 600);
    rig.turn(1);
    for (let i = 0; i < 20; i++) {
      rig.update(1 / 60, null);
      const got = rig.toScreen(P);
      const want = drawnAt(rig.camera, 800, 600, P);
      expect(got.x).toBeCloseTo(want.x, 6);
      expect(got.y).toBeCloseTo(want.y, 6);
    }
  });

  it('the realm camera: after a twist, toScreen = what is drawn', () => {
    const cam = createRealmCamera(new THREE.Vector3(2, 1, 2));
    cam.setSize(412, 915);
    cam.rotate(0.45);
    const got = cam.toScreen(P);
    const want = drawnAt(cam.camera, 412, 915, P);
    expect(got.x).toBeCloseTo(want.x, 6);
    expect(got.y).toBeCloseTo(want.y, 6);
  });
});
