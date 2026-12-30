// G6 WILD PATCHES in the realm: every forage spot of the island is a small tuft of three bobbing blobs on its ground block, ONE
// InstancedMesh for all of them (instance colour = the patch kind: herbs lime, berries red, mushrooms tan). A ripe patch is full size; a
// resting spot shows only a small grey sprout and grows back to full when the API says it regrew. The tap/punch itself goes through
// api.realmForage (realm3d.ts); this file only draws what getRealmForage says. Draws only: no rule here.
import * as THREE from 'three';
import type { ForageKind, ForageView } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

const BLOBS = 3;
/** Blob offsets (x, z, height) around the middle of the block top, in blocks. */
const OFFSETS: readonly [number, number, number][] = [
  [-0.18, -0.08, 0.2],
  [0.2, 0.0, 0.16],
  [0.0, 0.2, 0.24],
];
const KIND_COLOR: Record<ForageKind, string> = { mint: hex('green'), herb: hex('lime'), berry: hex('red'), mushroom: hex('tan') };
const REST_COLOR = hex('slate');
/** How often the shown patches are asked for again (a spot regrows while you stand there). */
export const FORAGE_POLL_MS = 30_000;

export class Forage3d {
  readonly group = new THREE.Group();
  private mesh: THREE.InstancedMesh | null = null;
  private views: ForageView[] = [];
  private readonly dummy = new THREE.Object3D();
  private lastPoll = -Infinity;

  constructor(parent: THREE.Object3D) {
    this.group.name = 'realmForage';
    parent.add(this.group);
  }

  get count(): number {
    return this.views.length;
  }

  /** The spots shown now (e2e / tests). */
  list(): { id: string; kind: ForageKind; ready: boolean }[] {
    return this.views.map((v) => ({ id: v.spot.id, kind: v.kind, ready: v.ready }));
  }

  /** Redraws from the API's view (an empty list clears the markers). */
  set(views: readonly ForageView[]): void {
    this.views = [...views];
    const n = views.length * BLOBS;
    if (!this.mesh || this.mesh.count !== n) {
      if (this.mesh) {
        this.group.remove(this.mesh);
        this.mesh.dispose();
      }
      const geo = new THREE.IcosahedronGeometry(0.5, 0);
      const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
      this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
      this.mesh.count = n;
      this.mesh.frustumCulled = false;
      this.group.add(this.mesh);
    }
    const col = new THREE.Color();
    views.forEach((v, i) => {
      OFFSETS.forEach(([ox, oz, size], b) => {
        const s = v.ready ? size : size * 0.4;
        this.dummy.position.set(v.spot.x + 0.5 + ox, v.spot.y + 1 + s * 0.5, v.spot.z + 0.5 + oz);
        this.dummy.scale.set(s, s, s);
        this.dummy.updateMatrix();
        this.mesh!.setMatrixAt(i * BLOBS + b, this.dummy.matrix);
        this.mesh!.setColorAt(i * BLOBS + b, col.set(v.ready ? KIND_COLOR[v.kind] : REST_COLOR));
      });
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** Per frame: true when it is time to ask the API again (every FORAGE_POLL_MS). */
  due(nowMs: number): boolean {
    if (nowMs - this.lastPoll < FORAGE_POLL_MS) return false;
    this.lastPoll = nowMs;
    return true;
  }

  dispose(): void {
    if (this.mesh) {
      this.mesh.geometry.dispose();
      (this.mesh.material as THREE.Material).dispose();
      this.group.remove(this.mesh);
      this.mesh = null;
    }
    this.group.parent?.remove(this.group);
  }
}
