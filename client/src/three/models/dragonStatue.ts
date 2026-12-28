// THE STONE DRAGON (owner 28 Dec, sheet Bladen/nieuw-meubel-pronk-draak-a.png): a showpiece two dolls high that breathes our own fire.
// The stone comes from Meshy, cleaned and made light in Blender (art-src/blender/build_dragon_statue.py): one mesh, one material, 3999 triangles.
// Not a furniture type yet: an id needs a SAVE bump.
import * as THREE from 'three';
import { flame } from '../kit.ts';

let file: Promise<THREE.Group> | null = null;
/** Fetched once; every statue shares its geometry and textures (never dispose them). */
function stone(): Promise<THREE.Group> {
  file ??= Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('../../assets/models/dragon-statue.glb?url')])
    .then(([{ GLTFLoader }, { default: url }]) => new GLTFLoader().loadAsync(url))
    .then(({ scene }) => scene);
  file.catch(() => { file = null; }); // the next statue tries again
  return file;
}

/** Origin on the floor in the middle, face to +z. `light` > 0 also gives a real lamp (they are few: ask only where it matters). kit.dropFlames when it goes. */
export async function dragonStatue(light = 0): Promise<THREE.Group> {
  const g = (await stone()).clone(true);
  g.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true; });
  const mouth = g.getObjectByName('fire')!;
  mouth.rotation.x = 0.42; // up and a little forward, as the head looks
  flame(mouth, 0, 0, 0, 0.34, light, 4, 'breath');
  return g;
}
