// SQ3 BUDGET ROOM: the contact shadows of the square's dolls (sellers, townsfolk) drawn as ONE instanced mesh instead of one draw call
// per doll (a phone window held about 11 of them). Each doll keeps its own shadow mesh (Character places, lifts and scales it); that mesh
// is hidden and its world matrix is copied into the shared instanced mesh after the dolls' update. Same geometry, same material, same
// look. No rules here.
import * as THREE from 'three';

export interface DollShadows {
  readonly mesh: THREE.InstancedMesh | null;
  /** Copies every doll's shadow into the instanced mesh (call after the dolls moved). */
  sync(): void;
  dispose(): void;
}

/** Takes over the contact shadows of these doll roots (people/contactShadow.ts, named 'contactShadow'). */
export function mergeDollShadows(parent: THREE.Object3D, roots: readonly THREE.Object3D[]): DollShadows {
  const shadows: THREE.Mesh[] = [];
  for (const r of roots) {
    const s = r.children.find((o) => o.name === 'contactShadow' && (o as THREE.Mesh).isMesh) as THREE.Mesh | undefined;
    if (s) shadows.push(s);
  }
  if (shadows.length === 0) return { mesh: null, sync() {}, dispose() {} };
  const first = shadows[0]!;
  const mesh = new THREE.InstancedMesh(first.geometry, first.material, shadows.length);
  mesh.name = 'town-doll-shadows';
  mesh.renderOrder = first.renderOrder;
  // A few hundred triangles at most: always drawn, never a bounds question.
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  for (const s of shadows) {
    s.visible = false;
    s.userData.merged = true;
  }
  parent.add(mesh);
  const inv = new THREE.Matrix4();
  const m = new THREE.Matrix4();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const sync = (): void => {
    parent.updateWorldMatrix(true, false);
    inv.copy(parent.matrixWorld).invert();
    shadows.forEach((s, i) => {
      // SQ9: a doll that is out of the hour (its root hidden) leaves no shadow; nor does one the sun already draws (character.ts).
      if ((s.parent && !s.parent.visible) || s.userData.sunCast) {
        mesh.setMatrixAt(i, ZERO);
        return;
      }
      s.updateWorldMatrix(true, false);
      mesh.setMatrixAt(i, m.multiplyMatrices(inv, s.matrixWorld));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  sync();
  return {
    mesh,
    sync,
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
    },
  };
}
