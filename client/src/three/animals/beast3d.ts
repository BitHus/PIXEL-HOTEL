// ONE NEW ANIMAL IN A PLACE: it fetches its file the first time its place is really drawn, gets its shaders and picture ready beside the game (no
// dropped frames), and only then steps in for the small animal that stood there (`ready`). No net = the small one stays. Look only.
import * as THREE from 'three';
import { type BeastKind, type BeastPose, BeastRig, loadBeast } from './beastRig.ts';

/** Calls back once with the renderer, the first time `parent` is drawn (never in the tests: they draw nothing). */
function firstDrawn(parent: THREE.Object3D, then: (r: THREE.WebGLRenderer, s: THREE.Scene, c: THREE.Camera) => void): THREE.Object3D {
  const probe = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  probe.name = 'beast-probe';
  probe.frustumCulled = false;
  probe.raycast = () => {};
  probe.onBeforeRender = (r, s, c) => {
    probe.onBeforeRender = () => {};
    queueMicrotask(() => {
      probe.removeFromParent();
      probe.geometry.dispose();
      probe.material.dispose();
      then(r as THREE.WebGLRenderer, s, c);
    });
  };
  parent.add(probe);
  return probe;
}

/** Shaders and pictures go up beside the game (three compileAsync), one picture a frame. */
export async function warmModel(root: THREE.Object3D, renderer: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera): Promise<void> {
  const maps = new Set<THREE.Texture>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    for (const t of [m.map, m.normalMap]) if (t) maps.add(t);
  });
  for (const t of maps) {
    await new Promise((r) => setTimeout(r, 30));
    renderer.initTexture(t);
  }
  await renderer.compileAsync(root, cam, scene).catch(() => undefined);
}

export class Beast {
  /** Its place and the way it faces: the owner sets position and rotation.y. */
  readonly root = new THREE.Group();
  private rig: BeastRig | null = null;
  private gone = false;

  /** `size` = its scale; `ready` runs once, when it stands there. */
  constructor(readonly kind: BeastKind, parent: THREE.Object3D, private readonly size = 1, private readonly ready: () => void = () => {}) {
    this.root.name = `place:${kind}`;
    this.root.userData.beast = this;
    parent.add(this.root);
    firstDrawn(this.root, (r, s, c) => void this.fetch(r, s, c));
  }

  private async fetch(r: THREE.WebGLRenderer, s: THREE.Scene, c: THREE.Camera): Promise<void> {
    try {
      const file = await loadBeast(this.kind);
      if (this.gone) return;
      const rig = new BeastRig(file, this.kind, this.size);
      await warmModel(rig.root, r, s, c);
      if (this.gone) return rig.dispose();
      this.arrive(rig);
    } catch (err) {
      console.warn(`[animals] the ${this.kind} did not load, the small one stays`, err);
    }
  }

  /** It steps in (the budget tests bring it themselves). */
  arrive(rig: BeastRig): void {
    this.rig = rig;
    rig.pose({}, 0, 0, true);
    this.root.add(rig.root);
    this.ready();
  }

  get here(): boolean {
    return this.rig !== null;
  }

  pose(p: BeastPose, dt: number, t: number, still = false): void {
    this.rig?.pose(p, dt, t, still);
  }

  dispose(): void {
    this.gone = true;
    this.rig?.dispose();
    this.root.removeFromParent();
  }
}
