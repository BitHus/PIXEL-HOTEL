import * as THREE from 'three';
import { easeRoof } from '../realm/roofFade3d.ts';
import { FADE_OPACITY } from '../square/townFade3d.ts';

/** One range per tree in a merged chunk, or one entry per choppable instance. */
export interface ParkTree {
  box: THREE.Box3;
  start: number;
  end: number;
}

export function treeFade(geo: THREE.BufferGeometry, trees: ParkTree[], instances = false) {
  const Attribute = instances ? THREE.InstancedBufferAttribute : THREE.BufferAttribute;
  const alpha = new Attribute(new Uint8Array(instances ? trees.length : geo.getAttribute('position').count).fill(255), 1, true);
  geo.setAttribute('aTreeOpacity', alpha);
  // Keep the easing in floats so small frame steps still reach full opacity.
  const opacity = new Float32Array(trees.length).fill(1);
  const ray = new THREE.Ray();
  const bounds = new THREE.Box3();
  const centre = new THREE.Vector3();
  return (me: THREE.Vector3, toCam: THREE.Vector3, dt: number): void => {
    // Skip the first 0.2 units once. A wider box can then only add hits,
    // even when its near face moves inside that distance.
    ray.set(me, toCam).recast(0.2);
    for (let i = 0; i < trees.length; i++) {
      const { box, start, end } = trees[i]!;
      const now = opacity[i]!;
      // Allow for the width of the doll and hold the fade a little longer at the edge.
      bounds.copy(box).expandByScalar(now < 1 ? 0.32 : 0.2);
      // A wide crown can surround the doll even when the tree is behind it.
      box.getCenter(centre).sub(me);
      const blocked = centre.x * toCam.x + centre.z * toCam.z > 0 && ray.intersectsBox(bounds);
      const goal = blocked ? FADE_OPACITY : 1;
      if (now === goal) continue;
      opacity[i] = easeRoof(now, goal, dt);
      const next = Math.round(opacity[i]! * 255);
      if (next === alpha.array[start]) continue;
      alpha.array.fill(next, start, end);
      alpha.needsUpdate = true;
    }
  };
}
