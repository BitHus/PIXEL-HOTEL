// SEE WHO STRIKES (24 Dec): the ONE foe that is winding up wears a pale edge round its whole outline; nobody else has one. A back-face copy of
// its own meshes (shared geometry), pushed out along the normals and a little away from the camera, so only the outer edge shows and never a
// line across the body. Built the first time a foe winds up, hidden in between: no draw call outside a wind-up (the rule allows two at once).
import * as THREE from 'three';

/** How wide the edge is (world units; about 2.5 px on a phone). */
const WIDE = 0.045;
/** How far behind the body it hangs (units toward the far side), so arms and jaws draw no lines over the chest. */
const BEHIND = 0.45;
/** The last share of the wind-up it blinks. */
export const RIM_HOT = 0.7;

const PALE = new THREE.Color('#ffffff');
const LATER = new THREE.Color('#8b9bb4');
const HOT = new THREE.Color('#ff5a4a');

export class FoeRim3d {
  private shells: THREE.Mesh[] | null = null;
  private readonly mat = new THREE.MeshBasicMaterial({ color: PALE, side: THREE.BackSide, fog: false, toneMapped: false });

  constructor(private readonly root: THREE.Object3D) {
    const wide = WIDE * ((root.userData.rimScale as number | undefined) ?? 1); // a body that is scaled up from its file says so
    this.mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${wide.toFixed(5)};`)
        .replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);\n  mvPosition.z -= ${BEHIND};\n  gl_Position = projectionMatrix * mvPosition;`);
    };
    this.mat.customProgramCacheKey = () => `foe-rim1|${wide.toFixed(5)}`;
  }

  private build(): THREE.Mesh[] {
    const own: THREE.Mesh[] = [];
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh && (o.userData.layer === 'lit' || o.userData.layer === 'jelly')) own.push(o);
    });
    return own.map((o) => {
      const s = o instanceof THREE.SkinnedMesh ? new THREE.SkinnedMesh(o.geometry, this.mat) : new THREE.Mesh(o.geometry, this.mat);
      if (s instanceof THREE.SkinnedMesh && o instanceof THREE.SkinnedMesh) {
        s.bind(o.skeleton, o.bindMatrix);
        s.morphTargetInfluences = o.morphTargetInfluences;
        s.frustumCulled = false;
      }
      s.raycast = () => {};
      s.name = 'foe-rim';
      o.add(s);
      return s;
    });
  }

  /** `k` 0..1 = how far the wind-up is (0 = none). Reduced motion: it changes colour once, no blinking. `later` = another blow falls first: a grey edge. */
  update(k: number, t: number, reduced: boolean, later = false): void {
    if (k <= 0) {
      if (this.shells) for (const s of this.shells) s.visible = false;
      return;
    }
    this.shells ??= this.build();
    for (const s of this.shells) s.visible = true;
    this.mat.color.copy(later ? LATER : k > RIM_HOT && (reduced || Math.sin(t * 38) > 0) ? HOT : PALE);
  }

  dispose(): void {
    if (this.shells) for (const s of this.shells) s.removeFromParent(); // the geometry is the body's own
    this.shells = null;
    this.mat.dispose();
  }
}
