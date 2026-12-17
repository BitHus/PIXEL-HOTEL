import * as THREE from 'three';
import type { RealmCell, RealmGrid } from '@pixel-hotel/shared';
import { type InstancedParts, setInstColor } from './instancedParts.ts';
import { waterGauge } from './waterGauge.ts';

type Reading = RealmCell & NonNullable<ReturnType<typeof waterGauge>>;
const unit = new THREE.BoxGeometry(1, 1, 1);
const enamel = new THREE.MeshBasicMaterial();
const ink = new THREE.Color('#212138');
const ivory = new THREE.Color('#fff5d6');
const signals = {
  dry: { y: 0.19, tint: new THREE.Color('#ff743e') },
  flow: { y: 0.5, tint: new THREE.Color('#24dffe') },
  source: { y: 0.81, tint: new THREE.Color('#89f451') },
};

/** A sliding striped float around the post. Its top button stays readable from a steep camera.
 * All marks share one instanced bucket, including at night. No lights or extra hit shapes. */
function model(post: Reading) {
  const root = new THREE.Group();
  root.position.set(post.x + 0.5, post.y, post.z + 0.5);
  const { y, tint } = signals[post.kind];
  const block = (parent: THREE.Group, size: number, height: number, at: number, color: THREE.Color) => {
    const mesh = new THREE.Mesh(unit, enamel);
    mesh.scale.set(size, height, size);
    mesh.position.y = at;
    setInstColor(mesh, color);
    parent.add(mesh);
  };
  // The collar moves inside the height of the post, never into the path above.
  const float = new THREE.Group();
  root.add(float);
  float.position.y = y;
  block(float, 1.055, 0.28, 0, ink);
  block(float, 1.075, 0.21, 0, tint);
  block(float, 1.085, 0.05, 0, ivory);
  block(root, 0.59, 0.035, 1.005, ink);
  block(root, 0.47, 0.035, 1.025, tint);
  block(root, 0.16, 0.04, 1.045, ivory);
  return { root, float, y };
}

export class WaterGauges {
  private readonly views = new Map<number, ReturnType<typeof model> & { reading: Reading }>();

  constructor(private readonly parts: InstancedParts) {}

  list() { return Array.from(this.views.values(), v => ({ ...v.reading })); }

  sync(g: RealmGrid, flows?: (x: number, y: number, z: number) => boolean) {
    const index = g.palette.indexOf('rope_post');
    const keep = new Set<number>();
    if (index >= 0) {
      for (let i = g.cells.indexOf(index); i >= 0; i = g.cells.indexOf(index, i + 1)) {
        const post = { x: i % g.w, y: Math.floor(i / (g.w * g.d)), z: Math.floor(i / g.w) % g.d };
        const data = waterGauge(g, post, flows);
        if (!data) continue;
        const reading = { ...post, ...data };
        keep.add(i);
        const previous = this.views.get(i);
        if (previous && previous.reading.kind === reading.kind) {
          previous.reading = reading;
          previous.root.position.set(post.x + 0.5, post.y, post.z + 0.5);
          continue;
        }
        if (previous) this.parts.remove(previous.root);
        const view = model(reading);
        this.views.set(i, { ...view, reading });
        this.parts.add(view.root);
      }
    }
    for (const [i, v] of this.views) if (!keep.has(i)) {
      this.parts.remove(v.root);
      this.views.delete(i);
    }
  }

  update(t: number, reduced: boolean) {
    for (const v of this.views.values()) {
      if (v.reading.kind === 'flow') v.float.position.y = v.y + (reduced ? 0 : Math.sin(t * 4) * 0.075);
    }
  }

  clear() {
    for (const v of this.views.values()) this.parts.remove(v.root);
    this.views.clear();
  }
}
