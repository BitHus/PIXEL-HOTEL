// O3 GHOSTS: a figure drawn see-through while the own connection is away (online/remoteAvatars3d.ts). Its own materials wait in mesh.userData.ghostOrig.
import type * as THREE from 'three';

const GHOST_OPACITY = 0.35;
/** Shared see-through copies of the figures' materials (the originals are shared by every doll: never changed themselves). */
const ghosts = new Map<THREE.Material, THREE.Material>();
function ghostOf(m: THREE.Material): THREE.Material {
  let g = ghosts.get(m);
  if (!g) {
    g = m.clone();
    // clone() leaves the shader's extra parts out: without them the see-through doll went dark
    g.onBeforeCompile = m.onBeforeCompile;
    g.customProgramCacheKey = m.customProgramCacheKey;
    g.transparent = true;
    g.opacity = GHOST_OPACITY;
    g.depthWrite = false;
    ghosts.set(m, g);
  }
  return g;
}

/** Fades one mesh, or gives its own materials back. */
export function fadeMesh(m: THREE.Mesh, on: boolean): void {
  const ud = m.userData as { ghostOrig?: THREE.Material | THREE.Material[] };
  if (on && !ud.ghostOrig) {
    ud.ghostOrig = m.material;
    // cloth and metal are two materials on one doll
    m.material = Array.isArray(m.material) ? m.material.map(ghostOf) : ghostOf(m.material);
  } else if (!on && ud.ghostOrig) {
    m.material = ud.ghostOrig;
    delete ud.ghostOrig;
  }
}
