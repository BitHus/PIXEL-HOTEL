// TESTER 7 DEC H2: the castle square's north-facing first view (faceYaw 0) is the SQUARE'S OWN yaw: it never becomes the shared
// session yaw, and the next place's arrival (setHomeYaw(null)) turns back to the player's own yaw.
import { describe, expect, it } from 'vitest';
import { createCameraRig } from './cameraRig.ts';
import { rememberYaw, sessionYaw } from './cameraPrefs.ts';
import { ISO_YAW0 } from './isoCamera.ts';

const settle = (rig: ReturnType<typeof createCameraRig>): void => {
  for (let i = 0; i < 120; i++) rig.update(1 / 60, null);
};

describe('a place yaw stays local (H2)', () => {
  it('the square faces north without writing the shared yaw; the tavern after it opens at the player yaw again', () => {
    rememberYaw(ISO_YAW0);
    const rig = createCameraRig({ x: 0, z: 0 });
    rig.setHomeYaw(0);
    rig.faceYaw(0);
    settle(rig);
    expect(rig.yaw).toBeCloseTo(0, 5);
    expect(rig.placeYaw).toBe(true);
    expect(sessionYaw()).toBeCloseTo(ISO_YAW0, 5);
    // A new camera (the land, the crypt) starts at the player's yaw, not the square's.
    expect(createCameraRig({ x: 0, z: 0 }).yaw).toBeCloseTo(ISO_YAW0, 5);
    // The tavern arrives: no place yaw.
    rig.setHomeYaw(null);
    settle(rig);
    expect(rig.placeYaw).toBe(false);
    expect(Math.cos(rig.yaw - ISO_YAW0)).toBeCloseTo(1, 5);
  });
  it('turning the camera on the square does not overwrite the session yaw either', () => {
    rememberYaw(ISO_YAW0);
    const rig = createCameraRig({ x: 0, z: 0 });
    rig.setHomeYaw(0);
    rig.faceYaw(0);
    rig.turn(1);
    settle(rig);
    expect(sessionYaw()).toBeCloseTo(ISO_YAW0, 5);
    rig.setHomeYaw(null);
    expect(Math.cos(rig.yaw - ISO_YAW0)).toBeCloseTo(1, 5);
  });
  it('without a place yaw the player turn is shared as before', () => {
    rememberYaw(ISO_YAW0);
    const rig = createCameraRig({ x: 0, z: 0 });
    rig.turn(1);
    settle(rig);
    expect(sessionYaw()).not.toBeCloseTo(ISO_YAW0, 3);
  });
});
