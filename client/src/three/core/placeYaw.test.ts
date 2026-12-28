// TESTER 7 DEC H2: the castle square's north-facing first view (faceYaw 0) is the SQUARE'S OWN yaw: it never becomes the shared
// session yaw, and the next place's arrival (setHomeYaw(null)) turns back to the player's own yaw.
import { describe, expect, it } from 'vitest';
import { createCameraRig } from './cameraRig.ts';
import { hasChosenYaw, rememberYaw, sessionYaw } from './cameraPrefs.ts';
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
  it.each(['key', 'twist', 'drag', 'spin'])('keeps a %s turn across the square, tavern and land', (mode) => {
    rememberYaw(ISO_YAW0);
    const rig = createCameraRig({ x: 0, z: 0 });
    rig.setHomeYaw(0);
    rig.faceYaw(0);
    if (mode === 'twist') { rig.rotate(0.35); rig.rotateEnd(); }
    if (mode === 'drag') { rig.drag(40); rig.dragEnd(); }
    if (mode === 'spin') { rig.spin(1); rig.update(0.1, null); rig.spin(0); }
    if (mode === 'key') rig.turn(1);
    settle(rig);
    expect(rig.placeYaw).toBe(false);
    expect(hasChosenYaw()).toBe(true);
    const chosen = rig.yaw;
    expect(chosen).not.toBeCloseTo(0, 5);
    expect(sessionYaw()).toBeCloseTo(chosen, 5);
    expect(createCameraRig({ x: 0, z: 0 }).yaw).toBeCloseTo(chosen, 5);
    rig.setHomeYaw(null);
    expect(rig.yaw).toBeCloseTo(chosen, 5);
    rig.setHomeYaw(0);
    rig.resetYaw();
    settle(rig);
    expect(rig.yaw).toBeCloseTo(0, 5);
  });
  it('ignores a pinch without a twist on the north arrival view', () => {
    rememberYaw(ISO_YAW0);
    const rig = createCameraRig({ x: 0, z: 0 });
    rig.setHomeYaw(0);
    rig.faceYaw(0);
    rig.rotate(0);
    rig.rotateEnd();
    expect(rig.placeYaw).toBe(true);
    expect(sessionYaw()).toBeCloseTo(ISO_YAW0, 5);
  });
  it('without a place yaw the player turn is shared as before', () => {
    rememberYaw(ISO_YAW0);
    const rig = createCameraRig({ x: 0, z: 0 });
    rig.turn(1);
    settle(rig);
    expect(sessionYaw()).not.toBeCloseTo(ISO_YAW0, 3);
  });
  it('PLAY TEST 28 DEC: a compass tap lets the own turn go, so the next place opens at its own first view', () => {
    rememberYaw(ISO_YAW0);
    const rig = createCameraRig({ x: 0, z: 0 });
    rig.setHomeYaw(-0.6);
    rig.turn(1);
    settle(rig);
    expect(hasChosenYaw()).toBe(true);
    rig.resetYaw();
    settle(rig);
    expect(rig.yaw).toBeCloseTo(-0.6, 3);
    expect(hasChosenYaw()).toBe(false);
    expect(sessionYaw()).toBeCloseTo(ISO_YAW0, 5);
    rig.setHomeYaw(null);
    settle(rig);
    expect(Math.cos(rig.yaw - ISO_YAW0)).toBeCloseTo(1, 5);
    // a turn after it counts again
    rig.turn(1);
    expect(hasChosenYaw()).toBe(true);
  });
});
