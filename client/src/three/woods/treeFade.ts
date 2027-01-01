import * as THREE from 'three';
import { easeRoof } from '../realm/roofFade3d.ts';
import { FADE_OPACITY } from '../square/townFade3d.ts';

/** One range per tree in a merged chunk, or one entry per choppable instance. */
export interface ParkTree {
  box: THREE.Box3;
  start: number;
  end: number;
}

/** 1 JAN (crowns filled the lower half of a phone when the view was turned): the open window under and beside the doll on screen, in world units: a wild
 *  tree in front whose top reaches into it goes see-through too, also when it does not stand right before the doll. */
export const WINDOW_ACROSS = 3;
export const WINDOW_DOWN = 4.2;
/** Trees less far before the doll than this only flank it: they stay. */
const WINDOW_FROM = 1.5;
/** Wild crowns can cover most of the foreground. Leave only a trace, keeping harvestable trees easier to spot. */
export const WILD_TREE_OPACITY = 0.06;

/** Does a tree's box reach into the window? `grow` = the hold margin of one that is see-through already. */
export function inWindow(box: THREE.Box3, me: THREE.Vector3, toCam: THREE.Vector3, grow = 0): boolean {
  const flat = Math.hypot(toCam.x, toCam.z);
  if (flat < 1e-6) return false;
  const gx = toCam.x / flat;
  const gz = toCam.z / flat;
  const x = (box.min.x + box.max.x) / 2 - me.x;
  const z = (box.min.z + box.max.z) / 2 - me.z;
  const along = x * gx + z * gz;
  if (along < WINDOW_FROM - grow) return false;
  const half = (box.max.x - box.min.x + box.max.z - box.min.z) / 4;
  const side = Math.max(0, Math.abs(x * gz - z * gx) - half);
  const down = Math.max(0, along * toCam.y - (box.max.y - me.y) * flat);
  return Math.hypot(side / (WINDOW_ACROSS + grow), down / (WINDOW_DOWN + grow)) < 1;
}

export function treeFade(geo: THREE.BufferGeometry, trees: ParkTree[], { instances = false, ghosts = [], open = false }: { instances?: boolean; /** Keep the window round the doll open too (the wild trees; one you can chop only fades when it hides you). */ open?: boolean; ghosts?: readonly THREE.Object3D[] } = {}) {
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
    let any = false;
    for (let i = 0; i < trees.length; i++) {
      const { box, start, end } = trees[i]!;
      const now = opacity[i]!;
      // Allow for the width of the doll and hold the fade a little longer at the edge.
      bounds.copy(box).expandByScalar(now < 1 ? 0.32 : 0.2);
      // A wide crown can surround the doll even when the tree is behind it.
      box.getCenter(centre).sub(me);
      const blocked = centre.x * toCam.x + centre.z * toCam.z > 0 && ray.intersectsBox(bounds) || open && inWindow(box, me, toCam, now < 1 ? 0.3 : 0);
      const goal = blocked ? (open ? WILD_TREE_OPACITY : FADE_OPACITY) : 1;
      if (now !== goal) opacity[i] = easeRoof(now, goal, dt);
      any ||= opacity[i]! < 1;
      if (now === goal) continue;
      const next = Math.round(opacity[i]! * 255);
      if (next === alpha.array[start]) continue;
      alpha.array.fill(next, start, end);
      alpha.needsUpdate = true;
    }
    for (const g of ghosts) g.visible = any;
  };
}
