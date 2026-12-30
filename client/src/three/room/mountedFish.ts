// The fish on the CATCH WALL (models/showcase.ts catchWall): the held-up catch's own model, as long as the record says. Look only.
import * as THREE from 'three';
import { getCatchType, TROPHY_LENGTH, trophyLength } from '@pixel-hotel/shared';
import { buildFish3d } from '../game/catchShow3d.ts';
import { PANEL_Z, PLATE_Y, RIM, RIM_Z } from '../models/showcase.ts';

/** The tail of a big fish passes in front of the rim; its foot stays above the plate. */
const FISH_Z = RIM_Z + RIM + 0.03;
const FISH_FOOT = PLATE_Y + 0.08;
const FISH_Y = 0.585;
/** No tail reaches further than this from the board's middle (a slim swordfish is the longest). */
const TAIL_END = 0.8;
/** The tallest a fish may stand on the board: deep fish (koi, bream) are kept in proportion to their own species' biggest. */
const FISH_TALL = 0.72;

/** The trophy: the species' own model, level, as long as the record says (shared trophyLength), its hidden half cut flat on the board. */
export function mountedFish(id: string, cm: number): THREE.Group {
  const type = getCatchType(id);
  const fish = buildFish3d(id, type.icon.colors);
  for (const o of fish.children) o.rotation.z = 0;
  const box = new THREE.Box3().setFromObject(fish, true);
  const size = box.getSize(new THREE.Vector3());
  const tallest = trophyLength(id, Math.max(cm, type.maxCm ?? cm)) * (size.y / size.x);
  const long = trophyLength(id, cm) * Math.min(1, FISH_TALL / tallest);
  const k = long / size.x;
  const mid = box.getCenter(new THREE.Vector3());
  const back = (PANEL_Z - 0.02 - FISH_Z) / k;
  const v = new THREE.Vector3();
  fish.updateMatrixWorld(true);
  fish.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const geo = m.geometry.clone();
    const p = geo.getAttribute('position');
    const inv = m.matrixWorld.clone().invert();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
      if (v.z >= back) continue;
      v.z = back;
      v.applyMatrix4(inv);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    m.geometry = geo;
    m.userData.ownShape = true; // its picture is every such fish's
  });
  const g = new THREE.Group();
  fish.scale.setScalar(k);
  // A long fish hangs a little to the tail's side: its nose stays inside the rim and the tail goes over it.
  const shift = Math.min(0.16 * (long - TROPHY_LENGTH.min) / (TROPHY_LENGTH.max - TROPHY_LENGTH.min), TAIL_END - long / 2);
  fish.position.set(shift - mid.x * k, Math.max(FISH_Y, FISH_FOOT + (size.y * k) / 2) - mid.y * k, FISH_Z);
  g.add(fish);
  return g;
}
