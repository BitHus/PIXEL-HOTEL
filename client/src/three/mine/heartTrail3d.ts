// VEIN HEARTS: the colour trail on the cave floor: soft stains in the rock and small crumbs of ore, thicker toward the heart (veinHearts.ts
// says where). Two instanced meshes, so two draw calls at most. Draws only.
import * as THREE from 'three';
import type { DungeonRun, MineBlockId } from '@pixel-hotel/shared';
import { crumbGeometry, nodeMaterial, oreColour } from './caveNodes.ts';
import { mist } from './mineMist3d.ts';
import { STAIN, trailMarks, type TrailMark } from './veinHearts.ts';

/** A ragged spot of radius 1 on the floor, full in the middle and gone at its edge. */
function stainGeometry(): THREE.BufferGeometry {
  const N = 9;
  const ring = (k: number): number[][] => Array.from({ length: N }, (_, i) => {
    const r = k * (0.78 + 0.22 * Math.sin(i * 2.4 + 1));
    return [Math.sin((i / N) * Math.PI * 2) * r, 0, Math.cos((i / N) * Math.PI * 2) * r];
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([[0, 0, 0], ...ring(0.62), ...ring(1)].flat(), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 2 * N + 1 }, () => [0, 1, 0]).flat(), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 2 * N + 1 }, (_, i) => [1, 1, 1, i <= N ? 1 : 0]).flat(), 4));
  const at: number[] = [];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    at.push(0, 1 + i, 1 + j, 1 + i, 1 + N + i, 1 + N + j, 1 + i, 1 + N + j, 1 + j);
  }
  g.setIndex(at);
  return g;
}

/** Just over the cave floor (its tiles sit at -0.03). */
const FLOOR_Y = -0.022;
/** Room: at most 9 cells x 8 marks per heart, and never more than a handful of hearts. */
const MAX_MARKS = 480;

export class HeartTrail3d {
  private readonly stains: THREE.InstancedMesh;
  private readonly crumbs: THREE.InstancedMesh;
  private marks: TrailMark[] = [];
  private hearts = -1;

  constructor(parent: THREE.Object3D) {
    const flat = mist(new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.78, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), 0.6);
    this.stains = new THREE.InstancedMesh(stainGeometry(), flat, MAX_MARKS);
    this.crumbs = new THREE.InstancedMesh(crumbGeometry(), nodeMaterial(0.45), MAX_MARKS);
    for (const m of [this.stains, this.crumbs]) {
      m.count = 0;
      m.frustumCulled = false;
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      parent.add(m);
    }
  }

  setFloor(run: DungeonRun): void {
    this.marks = trailMarks(run);
    this.hearts = run.dig?.hearts?.length ?? 0;
    this.stains.count = this.crumbs.count = 0;
  }

  /** The marks on the seen cells (called when the view of the cave changes). */
  show(run: DungeonRun, seen: ReadonlySet<number>): void {
    if ((run.dig?.hearts?.length ?? 0) !== this.hearts) this.setFloor(run); // a heart was taken: its trail goes
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const [v, s, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()];
    const n = { stain: 0, crumb: 0 };
    for (const k of this.marks) {
      if (!seen.has(k.cell)) continue;
      const [mesh, i] = k.crumb ? [this.crumbs, n.crumb++] : [this.stains, n.stain++];
      if (i >= MAX_MARKS) continue;
      // Each stain a hair higher than the last, so two that overlap never flicker.
      m.compose(v.set(k.x, k.crumb ? FLOOR_Y : FLOOR_Y + (i % 40) * 0.0002, k.z), q.setFromAxisAngle(up, k.yaw), s.setScalar(k.size));
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c.set(k.crumb ? oreColour(k.kind) : STAIN[k.kind as MineBlockId] ?? oreColour(k.kind)));
    }
    this.stains.count = Math.min(MAX_MARKS, n.stain);
    this.crumbs.count = Math.min(MAX_MARKS, n.crumb);
    for (const mesh of [this.stains, this.crumbs]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  calls(): number {
    return (this.stains.count > 0 ? 1 : 0) + (this.crumbs.count > 0 ? 1 : 0);
  }
}
