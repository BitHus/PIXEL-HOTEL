// DEV-ONLY: models that are not furniture types (the cat, statues) for the 3D model gallery: ?only=cat_sit,fountain_statue works like a
// furniture id (e2e/tools/furn-tiles.mjs renders them as tiles). Never shipped (three-models.html is not in the vite build).
import * as THREE from 'three';
import { ANIMAL_KINDS, animalGeometry } from '../animals/animals3d.ts';
import { applyCatPose, buildCat } from '../cat/catModel.ts';
import { buildEnemy, buildProp } from '../crypt/cryptModels.ts';
import { fountainStatue } from '../square/fountainStatue3d.ts';
import { cyl } from '../kit.ts';
import { CRITTER_MODELS } from '../realm/critterPlan.ts';
import { RARE_CRITTER_KINDS, type RareCritterKind } from '@pixel-hotel/shared';
import { palColour } from '../realm/boxBatch.ts';
import { rareCritterGeometry, rareGlowMat } from '../realm/rareCritterModel.ts';
import { softMat } from './softBake.ts';

/** WA3 rare critters at 2.2x (they are small): `rare_<kind>` = the soft model, `rare_<kind>_box` = the old placeholder boxes. */
const RARE_SHOW = 2.2;
const rareSoft = (k: RareCritterKind) => (g: THREE.Group): void => {
  const m = new THREE.Mesh(rareCritterGeometry(k), k === 'glow_frog' ? rareGlowMat() : softMat());
  m.scale.setScalar(RARE_SHOW);
  g.add(m);
};
const rareBox = (k: RareCritterKind) => (g: THREE.Group): void => {
  for (const pt of CRITTER_MODELS[k]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(pt.sx, pt.sy, pt.sz), new THREE.MeshStandardMaterial({ color: palColour(pt.pal, (pt as { glow?: number }).glow ?? 1), roughness: 0.85 }));
    b.position.set(pt.x * RARE_SHOW, pt.y * RARE_SHOW, pt.z * RARE_SHOW);
    b.rotation.set(pt.rx ?? 0, pt.ry ?? 0, pt.rz ?? 0);
    b.scale.setScalar(RARE_SHOW);
    g.add(b);
  }
};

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
  // FIXLIST S-20: crypt props (crate variants by seed: 0 sack, 3 stacked, 6 straw; the gate between two wall blocks, as in a passage).
  crypt_crate: (g) => void buildProp(g, 'crate', 0),
  crypt_crate_stack: (g) => void buildProp(g, 'crate', 3),
  crypt_crate_straw: (g) => void buildProp(g, 'crate', 6),
  crypt_fungus: (g) => void buildProp(g, 'fungus', 2),
  crypt_gate: (g) => {
    for (const s of [-1, 1]) cyl(g, 0.7071, 0.7071, 1.6, 'dusk', s, 0, 0, 4).rotation.y = Math.PI / 4;
    void buildProp(g, 'gate', 1);
  },
  enemy_slime: (g) => void g.add(buildEnemy('slime', false)),
  enemy_bat: (g) => void g.add(buildEnemy('bat', false)),
  enemy_skeleton: (g) => void g.add(buildEnemy('skeleton', false)),
  enemy_mimic: (g) => void g.add(buildEnemy('skeleton', true)),
  enemy_bone_king: (g) => void g.add(buildEnemy('bone_king', false)),
  // ANIMALS 24 DEC: `animal_<kind>` at 2x (animals/animals3d.ts).
  ...Object.fromEntries(ANIMAL_KINDS.map((k) => [`animal_${k}`, (g: THREE.Group): void => {
    const m = new THREE.Mesh(animalGeometry(k), softMat());
    m.scale.setScalar(2);
    g.add(m);
  }])),
  ...Object.fromEntries(RARE_CRITTER_KINDS.flatMap((k) => [[`rare_${k}`, rareSoft(k)], [`rare_${k}_box`, rareBox(k)]])),
};
