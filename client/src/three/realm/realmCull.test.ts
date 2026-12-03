// G2-1 CHUNK CULLING: the view test (frustum + fog distance + the sun shadow sweep) on the realm's orthographic camera.
import * as THREE from 'three';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cameraOffset, ISO_DISTANCE, ISO_VIEW_H } from '../core/isoCamera.ts';
import { chunkBox, minDepth, REALM_SUN_OFFSET, RealmView, sweepBox } from './realmCull.ts';

/** The realm camera as realmCamera.ts sets it up: orthographic, ISO_DISTANCE from the target, phone aspect. */
function realmCam(target: THREE.Vector3, yaw = Math.PI / 4, zoom = 1, aspect = 412 / 915): THREE.OrthographicCamera {
  const hh = ISO_VIEW_H / 2;
  const cam = new THREE.OrthographicCamera(-hh * aspect, hh * aspect, hh, -hh, 0.1, ISO_DISTANCE * 3);
  cam.zoom = zoom;
  cam.updateProjectionMatrix();
  const o = cameraOffset(yaw);
  cam.position.set(target.x + o.x, target.y + o.y, target.z + o.z);
  cam.lookAt(target);
  cam.updateMatrixWorld();
  return cam;
}

const FOG_FAR = 88;

describe('realm cull', () => {
  it('minDepth is the nearest corner along the forward axis', () => {
    const b = new THREE.Box3(new THREE.Vector3(1, 2, 3), new THREE.Vector3(4, 5, 6));
    expect(minDepth(b, new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0))).toBe(1);
    expect(minDepth(b, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1))).toBe(-6);
    fc.assert(
      fc.property(fc.float({ min: -1, max: 1, noNaN: true }), fc.float({ min: -1, max: 1, noNaN: true }), fc.float({ min: -1, max: 1, noNaN: true }), (x, y, z) => {
        const f = new THREE.Vector3(x, y, z);
        if (f.lengthSq() < 1e-4) return;
        f.normalize();
        const cam = new THREE.Vector3(-3, 7, 2);
        let lo = Infinity;
        for (const cx of [1, 4]) for (const cy of [2, 5]) for (const cz of [3, 6]) lo = Math.min(lo, new THREE.Vector3(cx, cy, cz).sub(cam).dot(f));
        expect(minDepth(b, cam, f)).toBeCloseTo(lo, 5);
      }),
    );
  });

  it('sweepBox holds the box and every point of its shadow down to the floor', () => {
    const light = new THREE.Vector3(-REALM_SUN_OFFSET.x, -REALM_SUN_OFFSET.y, -REALM_SUN_OFFSET.z).normalize();
    const b = new THREE.Box3(new THREE.Vector3(10, 4, 10), new THREE.Vector3(11, 9, 11));
    const out = sweepBox(b, light, 0, new THREE.Box3());
    expect(out.containsBox(b)).toBe(true);
    // The top corner's shadow on the floor.
    const s = 9 / -light.y;
    const p = new THREE.Vector3(10.5, 9, 10.5).addScaledVector(light, s);
    expect(p.y).toBeCloseTo(0, 6);
    expect(out.containsPoint(p)).toBe(true);
    // The sun stands at +z: shadows fall toward -z.
    expect(out.min.z).toBeLessThan(b.min.z - 5);
    // Light from below or a box under the floor: unchanged.
    expect(sweepBox(b, new THREE.Vector3(0, 1, 0), 0, new THREE.Box3()).equals(b)).toBe(true);
  });

  it('keeps the chunk under the camera target and drops chunks behind the camera and past the fog', () => {
    const t = new THREE.Vector3(48, 10, 48);
    const v = new RealmView();
    v.update(realmCam(t), FOG_FAR);
    const box = new THREE.Box3();
    expect(v.needs(chunkBox(3, 3, 16, 0, 25, 0, box), true)).toBe(true);
    // Far behind the target (seen from the camera at yaw 45: the camera stands at +x +z, so -x -z is away from it, past the fog).
    const far = chunkBox(-3, -3, 16, 0, 12, 0, box);
    expect(minDepth(far, v.camPos, v.fwd)).toBeGreaterThan(FOG_FAR);
    expect(v.needs(far, false)).toBe(false);
    // Off to the side of a narrow phone view: outside the frustum.
    expect(v.needs(chunkBox(6, 0, 16, 0, 12, 0, box), false)).toBe(false);
    v.enabled = false;
    expect(v.needs(chunkBox(6, 0, 16, 0, 12, 0, box), false)).toBe(true);
  });

  it('keeps a caster just out of view whose shadow falls into it', () => {
    const t = new THREE.Vector3(48, 0, 48);
    const v = new RealmView();
    v.update(realmCam(t, Math.PI / 4, 1, 1), FOG_FAR);
    // Tall thin boxes stepping toward +z (the sun's side): find one that is out of view but whose shadow lands in it.
    let found = false;
    for (let dz = 0; dz < 40 && !found; dz++) {
      const b = new THREE.Box3(new THREE.Vector3(48, 0, 48 + dz), new THREE.Vector3(49, 12, 49 + dz));
      if (!v.sees(b) && v.needs(b, true)) {
        found = true;
        expect(v.needs(b, false)).toBe(false);
      }
    }
    expect(found).toBe(true);
  });

  it('a box at the view never drops, whatever the yaw and zoom (property)', () => {
    fc.assert(
      fc.property(fc.float({ min: 0, max: Math.fround(Math.PI * 2), noNaN: true }), fc.float({ min: Math.fround(0.35), max: 3, noNaN: true }), (yaw, zoom) => {
        const t = new THREE.Vector3(40, 8, 40);
        const v = new RealmView();
        v.update(realmCam(t, yaw, zoom), FOG_FAR);
        expect(v.needs(new THREE.Box3(new THREE.Vector3(39.5, 7.5, 39.5), new THREE.Vector3(40.5, 8.5, 40.5)), false)).toBe(true);
      }),
    );
  });
});
