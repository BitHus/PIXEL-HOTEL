// INSTANCED PARTS (OW4, docs/RESEARCH-ONE-WORLD-TECH.md): many small prop groups (plants, drops, later trees) drawn as ONE InstancedMesh
// per (geometry, material) pair instead of one draw call per mesh per prop. Callers keep building and animating ordinary THREE.Group
// "proxies" (clones of a cached template, so their meshes SHARE geometry and material); the proxies are never in the scene: sync() reads
// each visible mesh's world matrix into its bucket every frame. A mesh with userData.instColor (a THREE.Color) gets that per-instance
// colour (a shared material with a per-prop tint, e.g. an additive glow whose strength is baked into the colour). Buckets grow by doubling.
// The proxies' geometries and materials belong to the caller's templates: dispose() frees only the instance buffers. Draws only.
import * as THREE from 'three';

interface Bucket {
  mesh: THREE.InstancedMesh;
  cap: number;
  n: number;
  colored: boolean;
}

const WHITE = new THREE.Color(1, 1, 1);
/** G2-1 cull box round a proxy's origin: sideways / down half-size and the height above it (a grown plant, a bobbing drop). */
export const CULL_HALF = 1.5;
export const CULL_UP = 3;
const cullPos = new THREE.Vector3();
const cullBox = new THREE.Box3();

/** The colour sync() gives a proxy mesh's instance (set userData.instColor on the mesh; the bucket then carries instance colours). */
export function setInstColor(mesh: THREE.Object3D, c: THREE.Color): void {
  mesh.userData.instColor = c;
}

export class InstancedParts {
  private readonly roots = new Set<THREE.Object3D>();
  private readonly buckets = new Map<string, Bucket>();

  /** `parent` holds the instanced meshes (keep it at the origin: proxies are placed in its space). */
  constructor(private readonly parent: THREE.Object3D) {}

  add(root: THREE.Object3D): void {
    this.roots.add(root);
  }

  remove(root: THREE.Object3D): void {
    this.roots.delete(root);
  }

  /** Forgets every proxy (the buckets stay, empty). */
  clear(): void {
    this.roots.clear();
    for (const b of this.buckets.values()) {
      b.n = 0;
      b.mesh.count = 0;
      b.mesh.visible = false;
    }
  }

  get size(): number {
    return this.roots.size;
  }

  /** Instanced meshes drawn now (one draw call each, plus the shadow pass). */
  get drawn(): number {
    let n = 0;
    for (const b of this.buckets.values()) if (b.n > 0) n++;
    return n;
  }

  private bucket(m: THREE.Mesh): Bucket {
    const mat = m.material as THREE.Material;
    const colored = m.userData.instColor instanceof THREE.Color;
    const key = `${m.geometry.uuid}|${mat.uuid}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}${colored ? 'c' : ''}`;
    let b = this.buckets.get(key);
    if (!b) {
      b = { mesh: this.make(m, 16), cap: 16, n: 0, colored };
      this.buckets.set(key, b);
    }
    if (b.n >= b.cap) {
      const cap = b.cap * 2;
      const next = this.make(m, cap);
      next.instanceMatrix.array.set(b.mesh.instanceMatrix.array);
      if (b.colored && b.mesh.instanceColor) {
        next.setColorAt(0, WHITE);
        next.instanceColor!.array.set(b.mesh.instanceColor.array);
      }
      this.parent.remove(b.mesh);
      b.mesh.dispose();
      b.mesh = next;
      b.cap = cap;
    }
    return b;
  }

  private make(m: THREE.Mesh, cap: number): THREE.InstancedMesh {
    const im = new THREE.InstancedMesh(m.geometry, m.material, cap);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.castShadow = m.castShadow;
    im.receiveShadow = m.receiveShadow;
    // Instances move every frame across the land: no per-mesh culling sphere to keep fresh.
    im.frustumCulled = false;
    im.count = 0;
    im.name = m.name;
    im.renderOrder = m.renderOrder; // S4: the ripe tag billboards draw over the plants like the sprites did
    this.parent.add(im);
    return im;
  }

  /**
   * G2-1: the realm's view test (realmCull.ts RealmView.needs). A proxy whose box (its world origin +- CULL_HALF sideways, CULL_UP high,
   * as a shadow caster) is not needed this frame is left out of every bucket, so the buckets hold only the props in view (and those whose
   * shadow can reach it): no extra draw calls, fewer instances. Null = draw every visible proxy (the old way).
   */
  cull: ((box: THREE.Box3, casts: boolean) => boolean) | null = null;

  /** Writes every visible proxy mesh into its bucket (call once per frame, after the proxies were animated). */
  sync(): void {
    for (const b of this.buckets.values()) b.n = 0;
    for (const root of this.roots) {
      if (!root.visible) continue;
      root.updateMatrixWorld(true);
      if (this.cull) {
        cullPos.setFromMatrixPosition(root.matrixWorld);
        cullBox.min.set(cullPos.x - CULL_HALF, cullPos.y - CULL_HALF, cullPos.z - CULL_HALF);
        cullBox.max.set(cullPos.x + CULL_HALF, cullPos.y + CULL_UP, cullPos.z + CULL_HALF);
        if (!this.cull(cullBox, true)) continue;
      }
      root.traverseVisible((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const b = this.bucket(m);
        b.mesh.setMatrixAt(b.n, m.matrixWorld);
        if (b.colored) b.mesh.setColorAt(b.n, (m.userData.instColor as THREE.Color | undefined) ?? WHITE);
        b.n++;
      });
    }
    for (const b of this.buckets.values()) {
      b.mesh.count = b.n;
      b.mesh.visible = b.n > 0;
      if (b.n === 0) continue;
      b.mesh.instanceMatrix.needsUpdate = true;
      if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Frees the instance buffers (not the shared geometries and materials). */
  dispose(): void {
    for (const b of this.buckets.values()) {
      this.parent.remove(b.mesh);
      b.mesh.dispose();
    }
    this.buckets.clear();
    this.roots.clear();
  }
}
