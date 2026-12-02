// SHADOWS ONLY ON CHANGE (ROADMAP 4.7, CP8; docs/PERF-2DEC.md): the sun's shadow map is drawn again only when a shadow caster moved,
// turned, scaled, appeared, disappeared or changed shape, or the shadow light changed. The shadow pass draws every caster once more
// (in the tavern about half of all draw calls and triangles), so a still frame skips it. A cheap signature over the visible casters
// (count, geometry ids and versions, world matrices, instance matrices) is compared each frame; the room's scene.onBeforeRender runs
// it after the world matrices are updated and before the shadow pass. No game rules.
import * as THREE from 'three';

/** One number that changes when any visible shadow caster (or a shadow-casting light) changed. Exported for the tests. */
export function casterSignature(scene: THREE.Object3D): number {
  let h = 0;
  let n = 0;
  scene.traverseVisible((o) => {
    if (o instanceof THREE.Light) {
      if (!o.castShadow) return;
      const e = o.matrixWorld.elements;
      h += (e[12]! * 3.1 + e[13]! * 5.3 + e[14]! * 7.7) * (n + 1) + 97;
      n++;
      return;
    }
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.castShadow) return;
    n++;
    const g = m.geometry;
    const pos = g.attributes.position;
    h += g.id * 0.618 + (pos ? (pos as THREE.BufferAttribute).version * 0.37 : 0) + (g.index ? g.index.version * 0.11 : 0);
    const e = m.matrixWorld.elements;
    let s = 0;
    for (let i = 0; i < 16; i++) s += e[i]! * (i + 1.3);
    h += s * (1 + (n % 7) * 0.13);
    // A skinned body moves through its bones, not its own matrix.
    if (m instanceof THREE.SkinnedMesh) {
      let b = 0;
      for (const [i, bone] of m.skeleton.bones.entries()) {
        const be = bone.matrixWorld.elements;
        for (let k = 0; k < 16; k++) b += be[k]! * (k + 1.7) * (1 + (i % 5) * 0.21);
      }
      h += b;
    }
    if (m instanceof THREE.InstancedMesh) {
      const a = m.instanceMatrix.array;
      const len = Math.min(a.length, m.count * 16);
      let t = m.count * 1.7;
      for (let i = 0; i < len; i++) t += a[i]! * ((i % 16) + 1.1);
      h += t;
    }
  });
  return h + n * 1013;
}

export class ShadowDirty3d {
  private last = Number.NaN;
  /** Forces the next check to report a change (a new shadow map size, a caster toggled outside the scene graph). */
  force(): void {
    this.last = Number.NaN;
  }
  /** True when the casters changed since the last call (and on the first call). */
  changed(scene: THREE.Object3D): boolean {
    const s = casterSignature(scene);
    const c = s !== this.last;
    this.last = s;
    return c;
  }
}
