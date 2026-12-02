// DISPOSE HELPERS (CP3, ROADMAP 1.6): three.js frees GPU buffers only when geometry, material and texture are disposed, not when a mesh leaves the scene.
// disposeOwn: for short-lived things that made their OWN geometry and material (poofs, ground drops, markers, rings). disposeGeometry: for things
// that share cached kit materials (kit.ts mat()), where only the geometry is theirs. Never call disposeOwn on a model built from shared materials.
import * as THREE from 'three';

type Drawn = THREE.Object3D & { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };

function each(obj: THREE.Object3D, fn: (o: Drawn) => void): void {
  obj.traverse((o) => fn(o as Drawn));
}

/** Frees the geometry of every mesh in the tree (the materials stay: they are shared). */
export function disposeGeometry(obj: THREE.Object3D): void {
  each(obj, (o) => o.geometry?.dispose());
}

/** Takes the tree out of its parent and frees its geometry, materials and their textures (everything in it is its own). */
export function disposeOwn(obj: THREE.Object3D): void {
  obj.removeFromParent();
  each(obj, (o) => {
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  });
}
