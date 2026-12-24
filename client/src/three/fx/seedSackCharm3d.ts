// FV4 SEED SACKS: the bag / Book picture of a crop seed = a small seed sack DYED in the seed's two crops.json colours (rope-tied neck,
// a burlap band round the belly, open top heaped with pale seeds) with the HARVESTED crop (blocks/cropModels3d.ts cropProduce, the same
// model the farm grows and the ground drop shows) leaning against its front. Soft-bake style: a colour per triangle, a baked height
// shade, one vertex-colour material. Dev bake only (fx/iconBake.ts, `node e2e/tools/icon-bake.mjs --set=seed --live <port>`).
import * as THREE from 'three';
import { CROP_TYPES, type PaletteName } from '@pixel-hotel/shared';
import { cropProduce } from '../blocks/cropModels3d.ts';
import { bean, heightShade, SoftPart } from '../models/softBake.ts';

let sackMat: THREE.MeshStandardMaterial | null = null;
const MAT = (): THREE.MeshStandardMaterial => (sackMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));

/** Small or long crops lean on the sack a little bigger (they read as a speck at 32 px otherwise). */
const BIG: Readonly<Record<string, number>> = { leek: 0.95, honey_root: 0.92, potato: 0.86, brown_cap: 0.86, glowcap: 0.8, barley: 0.95, wheat: 0.95, parsnip: 0.92, hedge_plum: 0.86 };

/** The crop a seed item grows (crops.json seed id), with the seed's two icon colours. */
export function seedSackInfo(seed: string): { crop: string; colors: readonly [PaletteName, PaletteName] } | null {
  const c = CROP_TYPES.find((x) => x.seed === seed);
  if (!c) return null;
  const cols = (c as { seedIcon?: { colors?: readonly string[] } }).seedIcon?.colors ?? ['sand', 'oak'];
  return { crop: c.id, colors: [cols[0] as PaletteName, (cols[1] ?? cols[0]) as PaletteName] };
}

/** The sack charm for a crop seed; `front` = the unit direction toward the camera (the crop sits there). Null for a non-crop seed. */
export function seedSack(seed: string, front: THREE.Vector3): THREE.Group | null {
  const info = seedSackInfo(seed);
  if (!info) return null;
  const [s0, s1] = info.colors;
  const p = new SoftPart();
  // the sack: round belly, pinched neck, the top flared open (double sided: the rim's inside shows)
  const prof = [[0.0, 0], [0.3, 0.02], [0.41, 0.13], [0.43, 0.32], [0.35, 0.5], [0.2, 0.6], [0.17, 0.64], [0.23, 0.72], [0.27, 0.76]];
  const lathe = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 10);
  p.add(lathe, (c, n) => {
    // critic FV4: the sack body is DYED in the seed's colour (the old sacks were told apart by colour; plain burlap went identical in
    // grayscale); a burlap band round the belly and a burlap rim keep the sack read
    if (c.y > 0.22 && c.y < 0.32) return 'sand';
    if (c.y > 0.66) return n.y < 0 ? 'oak' : 'tan';
    return n.y > 0.5 ? s1 : s0;
  });
  // the rope round the neck, its knot hanging in front
  p.add(new THREE.TorusGeometry(0.185, 0.035, 4, 10).rotateX(Math.PI / 2).translate(0, 0.635, 0), (_c, n) => (n.y > 0.3 ? 'sand' : 'oak'));
  p.add(bean(0.045, 0.06, 0.045, 5, 3).translate(front.x * 0.2, 0.6, front.z * 0.2), 'oak');
  // the seeds heaped in the open top: a mound in the first colour, a few loose seeds in the second
  p.add(bean(0.22, 0.09, 0.22, 8, 4).translate(0, 0.72, 0), (_c, n) => (n.y > 0.75 ? 'sand' : 'tan'));
  for (const [x, z] of [[0.08, 0.05], [-0.07, 0.07], [0.02, -0.09]] as const) p.add(bean(0.045, 0.03, 0.06, 5, 3).translate(x, 0.79, z), 'oak');
  const g = new THREE.Group();
  g.name = `sack:${seed}`;
  g.add(p.mesh(MAT(), heightShade(0, 0.5, 0.82, 1.04)));
  // the harvested crop leaning on the sack's front (a little to the right), about 0.74 of the sack's size (BIG)
  const crop = cropProduce(info.crop, true);
  if (crop) {
    const b = crop.geometry.boundingBox!;
    const s = (BIG[info.crop] ?? 0.74) / Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
    crop.scale.setScalar(s);
    const right = new THREE.Vector3(front.z, 0, -front.x);
    crop.position.copy(front).multiplyScalar(0.4).addScaledVector(right, 0.16);
    g.add(crop);
  }
  return g;
}
