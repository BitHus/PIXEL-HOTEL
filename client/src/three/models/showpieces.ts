// SHOWPIECES (owner 28 Dec): big statues that are only earned (shared/data/trophies.json showpieces). Their shapes come from Meshy, cleaned and made
// light in Blender (art-src/blender/build_dragon_statue.py, build_frog_butler.py): one mesh, one material, at most 4000 triangles, about 300 KB each.
// Few players own one, so each file is fetched only when a room, the bag or a ready row in the Book asks for it (the way of playgroundFurniture.ts):
// until then the blocks of its data stand in, and the room draws the piece again when it is in.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { fire, type Build } from './common.ts';

const FILES: Readonly<Record<string, () => Promise<{ default: string }>>> = {
  stone_dragon: () => import('../../assets/models/dragon-statue.glb?url'),
  frog_butler: () => import('../../assets/models/frog-butler.glb?url'),
  fire_dragon: () => import('../../assets/models/fire-dragon.glb?url'), // as Meshy's helper left it (Desktop/meshy/draakb-28dec)
};
export const SHOWPIECE_IDS: ReadonlySet<string> = new Set(Object.keys(FILES));
/** The pieces whose file is in. */
export const SHOWPIECE_MODELS: Record<string, Build> = {};
export const showpieceLate = (id: string): boolean => SHOWPIECE_IDS.has(id) && !SHOWPIECE_MODELS[id];

const coming = new Map<string, Promise<void>>();
const told: (() => void)[] = [];
/** Runs each time a shape comes in. */
export function onShowpiece(then: () => void): void {
  told.push(then);
}

/** Gets the shape of a showpiece, once; nothing for any other id. A load that failed may be tried again. */
export function loadShowpiece(id: string): Promise<void> {
  const file = FILES[id];
  if (!file || !showpieceLate(id)) return Promise.resolve();
  let p = coming.get(id);
  if (!p) {
    p = Promise.all([import('three/addons/loaders/GLTFLoader.js'), file()])
      .then(([{ GLTFLoader }, { default: url }]) => new GLTFLoader().loadAsync(url))
      .then((gltf) => {
        SHOWPIECE_MODELS[id] = buildOf(gltf.scene, id);
        for (const then of told) then();
      })
      .finally(() => coming.delete(id));
    coming.set(id, p);
  }
  return p;
}

/** The scene as a furniture build. A node called 'fire' is where our own flame comes out: the stone dragon breathes it up and a little forward, the fire dragon guards it in its bowl. */
export function buildOf(scene: GLTF['scene'], id = 'stone_dragon'): Build {
  return (g) => {
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (o.name === 'fire') {
        const { x, y, z } = o.position;
        if (id === 'fire_dragon') fire(g, x, y, z, 0.26, 1.6, 4);
        else fire(g, x, y, z, 0.34, 1.6, 4, 'breath', 0.42);
      }
      if (!(o instanceof THREE.Mesh)) return;
      const mesh = new THREE.Mesh((o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld), o.material as THREE.Material);
      g.add(mesh);
    });
  };
}
