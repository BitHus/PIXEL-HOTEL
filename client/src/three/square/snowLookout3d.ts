import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getClothing, ownedClothing, snowmanHat, snowmanTap, type PaletteName, type Player, type SnowmanStage } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { snowmanGeometry } from './snow3d.ts';

// Beside South Beach's trail, above the cove (cells of shared/data/southBeach.json). The visitor stands on the left so the figure remains in view.
export const lookoutPile = [43.5, 17.4] as const;
export const lookoutStand = [42.5, 17.8] as const;
const offset = 0.83;

/** The keeper's striped scarf rests on the drift until the head goes on. One mesh for the entire visit. */
function lookoutGeometry(stage: SnowmanStage, hat: string | null) {
  const parts = [snowmanGeometry(stage, hat, offset)];
  const stripe = (colour: PaletteName, width: number, height: number, depth: number, x: number, y: number, z: number) => {
    const box = new THREE.BoxGeometry(width, height, depth);
    const g = box.toNonIndexed();
    box.dispose();
    g.deleteAttribute('uv');
    g.translate(x, y, z);
    const c = new THREE.Color(hex(colour));
    const colours = new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3), 3);
    for (let i = 0; i < colours.count; i++) colours.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute('color', colours);
    parts.push(g);
  };
  if (stage === 3) {
    stripe('crimson', 0.4, 0.072, 0.37, offset, 0.815, 0);
    stripe('red', 0.12, 0.23, 0.065, offset + 0.09, 0.70, 0.202);
    stripe('cream', 0.125, 0.04, 0.07, offset + 0.09, 0.635, 0.202);
  } else {
    const y = 0.26 - stage * 0.024;
    stripe('red', 0.49, 0.095, 0.17, 0, y, 0);
    for (const x of [-0.15, 0.15]) stripe('cream', 0.045, 0.102, 0.18, x, y, 0);
  }
  const geo = mergeGeometries(parts, false)!;
  for (const part of parts) part.dispose();
  return geo;
}

/** Purely local snow play. No collision, tide slot, wardrobe edit or event credit. */
export function createSnowLookout(scene: THREE.Object3D, winter: boolean) {
  if (!winter) return null;
  let stage: SnowmanStage = 0;
  let hat: string | null = null;
  let wearing = false;
  const mesh = new THREE.Mesh(lookoutGeometry(stage, null), new THREE.MeshStandardMaterial({ vertexColors: true }));
  mesh.name = 'shore-snow-lookout';
  mesh.position.set(lookoutPile[0], 0, lookoutPile[1]);
  mesh.scale.setScalar(1.5);
  scene.add(mesh);
  return {
    wardrobe(player: Player, worn?: string) {
      const owned = ownedClothing(player);
      const id = snowmanHat(owned, worn && owned.includes(worn) ? worn : null);
      const colour = id && getClothing(id)?.icon.colors?.[0];
      hat = id ? hex((colour || 'navy') as PaletteName) : null;
    },
    hit(ray: THREE.Raycaster, ground?: THREE.Vector3) {
      if (ground && Math.hypot(ground.x - lookoutPile[0], ground.z - lookoutPile[1]) <= 0.59) return true;
      return ray.intersectObject(mesh, false).length > 0;
    },
    get stage() { return stage; },
    advance() {
      if (stage === 3 && !hat) return 'wave';
      if (stage === 3) wearing = !wearing;
      else stage = snowmanTap(stage);
      mesh.geometry.dispose();
      mesh.geometry = lookoutGeometry(stage, wearing ? hat : null);
      return stage === 3 ? 'wave' : 'build';
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
