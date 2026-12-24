// The nodes that were hit, cracked or nearly broken (mineRocks.ts states 1 and 2), all in ONE mesh: each is another shape, so they cannot be
// instances, and a mesh per kind and state would cost draw calls. There are only a few, so they are written out in world space when one changes.
import * as THREE from 'three';

interface Hurt {
  cell: number;
  geo: THREE.BufferGeometry;
  at: number;
}

export class HurtNodes3d {
  readonly mesh: THREE.Mesh;
  private nodes: Hurt[] = [];
  private room = 0;
  private readonly v = new THREE.Vector3();

  constructor(material: THREE.Material) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** The nodes to draw now (place() each after this). */
  set(list: readonly { cell: number; geo: THREE.BufferGeometry }[]): void {
    let n = 0;
    this.nodes = list.map(({ cell, geo }) => {
      const at = n;
      n += geo.attributes.position!.count;
      return { cell, geo, at };
    });
    this.mesh.visible = n > 0;
    if (n > this.room) {
      this.room = Math.ceil(n * 1.5);
      this.mesh.geometry.dispose();
      const g = (this.mesh.geometry = new THREE.BufferGeometry());
      for (const [name, size] of [['position', 3], ['color', 3], ['aGlow', 1]] as const) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(this.room * size), size).setUsage(THREE.DynamicDrawUsage));
    }
    this.mesh.geometry.setDrawRange(0, n);
    for (const h of this.nodes) (this.mesh.geometry.attributes.aGlow!.array as Float32Array).set(h.geo.attributes.aGlow!.array, h.at);
    if (n > 0) this.mesh.geometry.attributes.aGlow!.needsUpdate = true;
  }

  has(cell: number): boolean {
    return this.nodes.some((h) => h.cell === cell);
  }

  /** Stands a node at `m`; `light` > 1 = the flash of a hit. */
  place(cell: number, m: THREE.Matrix4, light = 1): void {
    const h = this.nodes.find((x) => x.cell === cell);
    if (!h) return;
    const { position, color } = this.mesh.geometry.attributes as Record<string, THREE.BufferAttribute>;
    const [from, tint] = [h.geo.attributes.position as THREE.BufferAttribute, h.geo.attributes.color!.array];
    for (let i = 0; i < from.count; i++) {
      this.v.fromBufferAttribute(from, i).applyMatrix4(m).toArray(position!.array, (h.at + i) * 3);
      for (let k = 0; k < 3; k++) color!.array[(h.at + i) * 3 + k] = tint[i * 3 + k]! * light;
    }
    position!.needsUpdate = color!.needsUpdate = true;
    this.mesh.geometry.boundingSphere = null; // a tap measures what is drawn now
  }

  /** The cell under a hit of this mesh. */
  cellAt(faceIndex: number): number | null {
    const i = faceIndex * 3;
    return this.nodes.find((h) => i >= h.at && i < h.at + h.geo.attributes.position!.count)?.cell ?? null;
  }
}
