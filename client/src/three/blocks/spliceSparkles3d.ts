// SPLICE AT ONCE (owner 17 Dec): the sparkle burst of a splice (spliceFx.ts poses). Small unlit four-point stars (two crossed flat
// diamonds) that spread, rise, twinkle and fade round the new plant; a rarer result throws more, in its rank colour. Pooled: at most
// SPARKLES_MAX live at once, a mesh is reused, never created per frame.
import * as THREE from 'three';
import type { Rank } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { sparkleColors, sparkleCount, sparklePose, sparkleSeed } from './spliceFx.ts';

const SPARKLES_MAX = 96;
const R = 0.11;

let starGeo: THREE.BufferGeometry | null = null;
/** A flat four-point star in x / y (a thin diamond cross), seen from every side once it faces the camera. */
function star(): THREE.BufferGeometry {
  if (starGeo) return starGeo;
  const t = R * 0.28;
  const v = [0, R, 0, t, t, 0, -t, t, 0, R, 0, 0, t, -t, 0, -R, 0, 0, -t, -t, 0, 0, -R, 0];
  // centre fan: top, right, bottom, left points with the four inner corners
  const pos = [0, 0, 0];
  const idx: number[] = [];
  for (let i = 0; i < v.length; i += 3) pos.push(v[i]!, v[i + 1]!, v[i + 2]!);
  // points in order round the star: top(1) tr(2) right(4) br(5) bottom(8) bl(7) left(6) tl(3)
  const ring = [1, 2, 4, 5, 8, 7, 6, 3];
  for (let i = 0; i < ring.length; i++) idx.push(0, ring[(i + 1) % ring.length]!, ring[i]!);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  starGeo = g;
  return g;
}

const mats = new Map<string, THREE.MeshBasicMaterial>();
function starMat(name: string): THREE.MeshBasicMaterial {
  let m = mats.get(name);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: hex(name as never), side: THREE.DoubleSide, depthWrite: false, fog: false });
    mats.set(name, m);
  }
  return m;
}

interface Live {
  mesh: THREE.Mesh;
  seed: ReturnType<typeof sparkleSeed>;
  at: THREE.Vector3;
  age: number;
}

export class SpliceSparkles3d {
  readonly group = new THREE.Group();
  private readonly live: Live[] = [];
  private readonly free: THREE.Mesh[] = [];
  /** The camera the stars face (null = they keep their turn). */
  camera: THREE.Camera | null = null;

  constructor(parent: THREE.Object3D) {
    this.group.name = 'spliceSparkles';
    parent.add(this.group);
  }

  /** A burst at a plant's foot (world units of the parent). Reduced motion: a third of the stars. */
  burst(x: number, y: number, z: number, rank: Rank, reduced = false): void {
    const n = Math.max(3, Math.round(sparkleCount(rank) / (reduced ? 3 : 1)));
    const colors = sparkleColors(rank);
    for (let i = 0; i < n; i++) {
      if (this.live.length >= SPARKLES_MAX) this.retire(0);
      const mesh = this.free.pop() ?? new THREE.Mesh(star());
      mesh.material = starMat(colors[i % colors.length]!);
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.group.add(mesh);
      this.live.push({ mesh, seed: sparkleSeed(i, n), at: new THREE.Vector3(x, y, z), age: 0 });
    }
  }

  private retire(i: number): void {
    const l = this.live[i]!;
    this.group.remove(l.mesh);
    this.free.push(l.mesh);
    this.live.splice(i, 1);
  }

  update(dtS: number): void {
    const q = this.camera?.quaternion;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const l = this.live[i]!;
      l.age += dtS * 1000;
      const p = sparklePose(l.seed, l.age);
      if (!p) {
        if (l.age > l.seed.delay) this.retire(i);
        else l.mesh.visible = false;
        continue;
      }
      l.mesh.visible = true;
      l.mesh.position.set(l.at.x + p.x, l.at.y + p.y, l.at.z + p.z);
      l.mesh.scale.setScalar(Math.max(0.001, p.s));
      if (q) l.mesh.quaternion.copy(q);
    }
  }

  clear(): void {
    while (this.live.length) this.retire(0);
  }
}
