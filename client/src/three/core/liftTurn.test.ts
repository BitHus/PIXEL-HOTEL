import { expect, it } from 'vitest';
import * as THREE from 'three';
import { createCameraRig } from './cameraRig.ts';
import { ISO_PITCH } from './isoCamera.ts';

/** Play test 3 (25 Dec 2026): on the lighthouse a turn threw the view out to sea. The loop's own sum (core/frameLoop3d.ts). */
it.each([0, 1.4, 4.2, 9])('a full turn at height %s keeps the avatar on its spot of the screen', (height) => {
  const me = new THREE.Vector3(60, height, 40);
  const rig = createCameraRig({ x: 60, z: 40 });
  rig.setSize(360, 780);
  rig.setBounds(120, 80);
  const here = () => {
    const up = height / Math.tan(ISO_PITCH);
    const g = rig.ground();
    return { x: me.x - g.x * up, z: me.z - g.z * up };
  };
  const step = (): void => rig.update(1 / 60, null, undefined, { at: here(), hold: false, feet: { x: me.x, z: me.z } });
  rig.jumpTo(here());
  step();
  const from = rig.toScreen(me);
  for (let i = 0; i < 90; i++) {
    rig.rotate(Math.PI / 45);
    step();
    const at = rig.toScreen(me);
    expect(Math.hypot(at.x - from.x, at.y - from.y), `step ${i}`).toBeLessThan(2);
  }
  rig.rotateEnd();
  for (let i = 0; i < 6; i++) {
    rig.turn(1);
    for (let f = 0; f < 60; f++) step();
    const at = rig.toScreen(me);
    expect(Math.hypot(at.x - from.x, at.y - from.y), `key ${i}`).toBeLessThan(2);
  }
});
