// DEV-ONLY: models that are not furniture types (the cat, statues) for the 3D model gallery: ?only=cat_sit,fountain_statue works like a
// furniture id (e2e/tools/furn-tiles.mjs renders them as tiles). Never shipped (three-models.html is not in the vite build).
import * as THREE from 'three';
import { applyCatPose, buildCat } from '../cat/catModel.ts';
import { buildEnemy, buildProp } from '../crypt/cryptModels.ts';
import { fountainStatue } from '../square/fountainStatue3d.ts';
import { cyl } from '../kit.ts';

const cat = (walk: number, sit: number, sleep: number, t: number) => (g: THREE.Group): void => {
  const p = buildCat();
  applyCatPose(p, { walk, sit, sleep }, t, false);
  g.add(p.root);
};

/** Extra gallery entries: id -> builder (into a group standing on the slot's floor). */
export const EXTRA_MODELS: Record<string, (g: THREE.Group) => void> = {
  cat_stand: cat(0, 0, 0, 1),
  cat_walk: cat(1, 0, 0, 0.11),
  cat_sit: cat(0, 1, 0, 1),
  cat_sleep: cat(0, 0, 1, 1),
  fountain_statue: (g) => {
    // On a slice of the fountain's upper bowl (the statue stands in it at y 1.68).
    cyl(g, 0.92, 0.4, 0.24, 'silver', 0, 0, 0, 8);
    g.scale.setScalar(0.7);
    fountainStatue(g, 0, 0.24, 0);
  },
  crypt_statue: (g) => void buildProp(g, 'statue', 1),
  enemy_slime: (g) => void g.add(buildEnemy('slime', false)),
  enemy_bat: (g) => void g.add(buildEnemy('bat', false)),
  enemy_skeleton: (g) => void g.add(buildEnemy('skeleton', false)),
  enemy_mimic: (g) => void g.add(buildEnemy('skeleton', true)),
  enemy_bone_king: (g) => void g.add(buildEnemy('bone_king', false)),
};
