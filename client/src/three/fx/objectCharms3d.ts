// ICON AUDIT 4 DEC: whole-model bake items (BakeItem.obj = '<kind>:<id>'), built in their own files and posed like 'stand' by fx/iconBake.ts.
import * as THREE from 'three';
import { huntersTableCraft } from '../models/preciousCraft.ts';
import { dishModel } from './dishCharms3d.ts';
import { seedPodModel } from './seedPodCharms3d.ts';
import { garmentModel } from './garmentCharms3d.ts';
import { showcaseIconModel } from './showcaseCharm3d.ts';
import { carrierIconModel } from './surpriseModels3d.ts';
import { buildCompanion, poseCompanion } from '../pet/companionModels.ts';
import { FILE_PET_IDS, loadPet } from '../pet/filePets.ts';

/** The pets from a file for their pictures, without the sparks (iconBake.ts waits for the files), each turned to its best side. */
const PET_TURN: Readonly<Record<string, number>> = { pet_kiwi: -0.3, pet_fox: 0.1, pet_star_ray: 0.3, pet_sky_serpent: -0.3 };
const pets = new Map(FILE_PET_IDS.map((id) => [id, buildCompanion(id)!]));
/** An animal with bones as a plain shape in its pose of now: the bake frames a model by its own points, and those of a skin are unposed. */
function posedCopy(o: THREE.SkinnedMesh): THREE.Mesh {
  o.skeleton.update();
  const g = o.geometry.clone();
  const pos = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    o.getVertexPosition(i, v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, o.material);
  mesh.applyMatrix4(o.matrixWorld);
  return mesh;
}
export const petsReady = async (): Promise<void> => {
  await Promise.all([...pets].map(async ([id, p]) => {
    p.sparks.removeFromParent();
    await loadPet(id, p);
    poseCompanion(p, 0, 0, true);
    p.root.rotation.y = PET_TURN[id] ?? 0;
    p.root.updateMatrixWorld(true);
    const skins: THREE.SkinnedMesh[] = [];
    p.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) skins.push(o); });
    for (const o of skins) {
      o.parent!.attach(posedCopy(o));
      o.removeFromParent();
    }
  }));
};

const KINDS: Readonly<Record<string, (id: string) => THREE.Group | null>> = {
  dish: dishModel,
  seed: seedPodModel,
  wear: garmentModel,
  plaque: showcaseIconModel, // ICON AUDIT R5: a showcase piece with a thing on it (the model stays empty)
  short: () => { const g = new THREE.Group(); huntersTableCraft(g, true); g.rotation.y = 0.72; const o = new THREE.Group(); o.add(g); return o; }, // 27 Dec: a three cell table, shorter for its picture
  pet: (id) => { const o = new THREE.Group(); const p = pets.get(id); if (!p) return null; o.add(p.root); return o; },
  surprise: carrierIconModel, // SURPRISE LADDER V0: 'surprise:<carrier>:<tier>'
};

/** The model of an 'obj' bake item, or null for an unknown kind / id. */
export function objectModel(key: string): THREE.Group | null {
  const i = key.indexOf(':');
  const make = KINDS[key.slice(0, i)];
  return make ? make(key.slice(i + 1)) : null;
}
