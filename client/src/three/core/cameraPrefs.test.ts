// REVIEW 2 DEC M2 / L1 / L2: ONE shared yaw for the room rig, the crypt / mine rigs and the realm camera (cameraPrefs.ts).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createRealmCamera } from '../realm/realmCamera.ts';
import { createCameraRig } from './cameraRig.ts';
import { followShared, rememberYaw, sessionYaw, setCameraSnap, yawSync } from './cameraPrefs.ts';
import { nearestQuarter, YawCtl } from './yawCtl.ts';

const settle = (cam: { update(dt: number, ...a: never[]): void }, ...args: unknown[]): void => {
  for (let i = 0; i < 120; i++) (cam.update as (dt: number, ...a: unknown[]) => void)(1 / 60, ...args);
};

describe('one shared yaw', () => {
  it('a camera built at boot (the crypt rig) opens at the angle the tavern was turned to later', () => {
    const tavern = createCameraRig({ x: 0, z: 0 });
    const crypt = createCameraRig({ x: 0, z: 0 }); // built at boot, before the turn
    tavern.turn(1);
    tavern.turn(1);
    settle(tavern, null);
    settle(crypt, null); // the run starts: its first frames
    expect(crypt.yaw).toBeCloseTo(sessionYaw(), 6);
    expect(crypt.yaw).toBeCloseTo(tavern.yaw, 6);
  });

  it('turning the crypt, then going back: the tavern shows the crypt angle and a reload would too (one rule, no stale writer)', () => {
    const tavern = createCameraRig({ x: 0, z: 0 });
    const crypt = createCameraRig({ x: 0, z: 0 });
    crypt.turn(-1);
    settle(crypt, null);
    settle(tavern, null);
    expect(tavern.yaw).toBeCloseTo(crypt.yaw, 6);
    expect(sessionYaw()).toBeCloseTo(crypt.yaw, 6);
  });

  it('the realm camera shares it both ways', () => {
    const room = createCameraRig({ x: 0, z: 0 });
    const realm = createRealmCamera(new THREE.Vector3());
    room.turn(1);
    settle(realm, new THREE.Vector3());
    expect(realm.yaw).toBeCloseTo(sessionYaw(), 6);
    realm.turn(1);
    settle(realm, new THREE.Vector3());
    settle(room, null);
    expect(room.yaw).toBeCloseTo(realm.yaw, 6);
  });

  it('a camera never adopts its own write back mid-ease (no jump)', () => {
    const ctl = new YawCtl(0);
    const me = {};
    const s = yawSync();
    ctl.nudge(1, false);
    rememberYaw(ctl.goal, me);
    followShared(ctl, s, me);
    expect(ctl.yaw).toBe(0); // still easing toward the goal
  });

  it('adopting stops a spin that was left on an off-screen camera (L2)', () => {
    const ctl = new YawCtl(0);
    const s = yawSync();
    ctl.spin(1, false);
    rememberYaw(1.234, {});
    followShared(ctl, s, {});
    expect(ctl.spinning).toBe(0);
    expect(ctl.yaw).toBe(1.234);
  });

  it('L1: Snap on while a run is on screen: the room rig snaps and the run camera follows at its next frame', () => {
    const room = createCameraRig({ x: 0, z: 0 });
    const run = createCameraRig({ x: 0, z: 0 });
    setCameraSnap(false);
    run.turn(1); // a free step: between quarters
    settle(run, null);
    setCameraSnap(true);
    room.snapNow(); // Settings -> Snap to quarters (main.ts calls the room rig)
    settle(run, null);
    expect(run.yaw).toBeCloseTo(nearestQuarter(run.yaw), 6);
    setCameraSnap(false);
  });
});
