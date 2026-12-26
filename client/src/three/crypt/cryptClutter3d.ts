// MOBS + WORLD 22 DEC: the crypt's small breakable clutter (pots, skulls, books, bottles, stools) along the walls. SCENERY ONLY: it holds
// nothing, no rule knows it and it glows nowhere (the breakables with loot keep their ember cracks, cryptLife3d.ts). It bursts when you
// walk, roll or swing into it and leaves a few shards. Placement: cryptRooms.clutterSpots. One instanced draw call per kind in view + one
// for the shards.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hex } from '../kit.ts';
import { lumpGeo } from '../mobs/mobKit.ts';
import type { BurstStyle } from './cryptFx3d.ts';
import { fadeToFog, type FadeUniforms } from './cryptGround3d.ts';
import { CLUTTER_MAX, type Clutter, type ClutterKind } from './cryptRooms.ts';

/** How near your middle breaks one: walking or rolling through, and with a swing. */
const WALK_REACH = 0.3;
const SWING_REACH = 0.85;
const SHARDS = 4;

const paint = (g0: THREE.BufferGeometry, c: PaletteName): THREE.BufferGeometry => {
  const g = g0.index ? g0.toNonIndexed() : g0;
  g.deleteAttribute('uv');
  const n = g.attributes.position!.count;
  const nr = g.attributes.normal!;
  const col = new THREE.Color(hex(c));
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const s = 0.88 + 0.18 * nr.getY(i);
    a.set([col.r * s, col.g * s, col.b * s], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
const turn = (pts: readonly (readonly [number, number])[], sides = 8): THREE.BufferGeometry => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z);

const SHAPES: Readonly<Record<ClutterKind, () => THREE.BufferGeometry>> = {
  pot: () =>
    mergeGeometries([
      paint(turn([[0.08, 0], [0.155, 0.12], [0.08, 0.27], [0.115, 0.32]], 7), 'clay'),
      paint(turn([[0.158, 0.1], [0.146, 0.16]], 7), 'sand'),
      paint(new THREE.CircleGeometry(0.1, 7).rotateX(-Math.PI / 2).translate(0, 0.302, 0), 'outline'),
    ])!,
  skull: () =>
    mergeGeometries([
      paint(lumpGeo(0.24, 0.21, 0.23, 2.7, 8, 5).translate(0, 0.14, 0), 'cream'),
      paint(box(0.14, 0.07, 0.1, 0, 0.04, 0.05), 'sand'),
      ...[-1, 1].map((s) => paint(box(0.06, 0.065, 0.03, s * 0.052, 0.13, 0.105), 'outline')),
    ])!,
  books: () =>
    mergeGeometries([
      ...([['crimson', 0.3, 0.035, 0.2], ['navy', 0.27, 0.1, -0.15], ['forest', 0.24, 0.16, 0.4]] as const).flatMap(([c, w, y, r]) => [paint(box(w, 0.055, w * 0.72, 0, y, 0, r), c), paint(box(w * 0.9, 0.035, w * 0.74, 0.01, y, 0.008, r), 'cream')]),
    ])!,
  bottle: () =>
    mergeGeometries([
      paint(turn([[0.06, 0], [0.075, 0.17], [0.03, 0.23], [0.028, 0.3]], 6), 'forest'),
      paint(new THREE.CylinderGeometry(0.03, 0.026, 0.05, 6).translate(0, 0.31, 0), 'tan'),
      paint(box(0.09, 0.07, 0.03, 0, 0.1, 0.062), 'cream'),
    ])!,
  stool: () =>
    mergeGeometries([
      paint(new THREE.CylinderGeometry(0.17, 0.16, 0.05, 9).translate(0, 0.27, 0), 'oak'),
      ...[0.5, 2.6, 4.7].map((a) => paint(box(0.045, 0.26, 0.045, Math.sin(a) * 0.1, 0.13, Math.cos(a) * 0.1, a), 'walnut')),
    ])!,
};
/** The burst of each: its two tones and how it flies (cryptFx3d kill style). */
const BREAK: Readonly<Record<ClutterKind, { tones: readonly [PaletteName, PaletteName]; style: BurstStyle }>> = {
  pot: { tones: ['clay', 'sand'], style: { splinters: false, count: 9, dust: hex('clay') } },
  skull: { tones: ['cream', 'sand'], style: { splinters: false, count: 8, dust: hex('silver') } },
  books: { tones: ['cream', 'crimson'], style: { splinters: false, count: 9, dust: hex('cream') } },
  bottle: { tones: ['forest', 'silver'], style: { splinters: false, count: 7, dust: hex('silver') } },
  stool: { tones: ['oak', 'walnut'], style: { splinters: true, count: 8, dust: hex('tan') } },
};

export interface ClutterBreak {
  at: { x: number; y: number; z: number };
  tones: readonly [string, string];
  style: BurstStyle;
}

export class CryptClutter3d {
  private spots: (Clutter & { broken: boolean })[] = [];
  private readonly meshes = new Map<ClutterKind, THREE.InstancedMesh>();
  private readonly shards: THREE.InstancedMesh;
  private readonly mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  private readonly shardMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  private key = '';
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();

  constructor(parent: THREE.Object3D, dim: FadeUniforms) {
    fadeToFog(this.mat, dim);
    fadeToFog(this.shardMat, dim);
    for (const k of Object.keys(SHAPES) as ClutterKind[]) {
      const mesh = new THREE.InstancedMesh(SHAPES[k](), this.mat, CLUTTER_MAX);
      mesh.name = `crypt-clutter-${k}`;
      this.meshes.set(k, mesh);
    }
    this.shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.06), this.shardMat, CLUTTER_MAX * SHARDS);
    this.shards.name = 'crypt-clutter-shards';
    for (const mesh of [...this.meshes.values(), this.shards]) {
      mesh.count = 0;
      mesh.visible = false;
      mesh.frustumCulled = false;
      parent.add(mesh);
    }
  }

  setFloor(spots: readonly Clutter[]): void {
    this.spots = spots.map((s) => ({ ...s, broken: false }));
    this.key = '';
  }

  /** Breaks what stands within reach of you (`swing` = you struck just now, towards dir). Returns what broke, for the burst and the sound. */
  hit(at: { x: number; z: number }, swing: { x: number; z: number } | null, seen: ReadonlySet<number>): ClutterBreak[] {
    const out: ClutterBreak[] = [];
    for (const s of this.spots) {
      if (s.broken || !seen.has(s.cell)) continue;
      const dx = s.x - at.x;
      const dz = s.z - at.z;
      const d = Math.hypot(dx, dz);
      const struck = swing !== null && d < SWING_REACH && (dx * swing.x + dz * swing.z) / Math.max(0.01, d) > 0.2;
      if (d > WALK_REACH && !struck) continue;
      s.broken = true;
      this.key = '';
      const b = BREAK[s.kind];
      out.push({ at: { x: s.x, y: 0.25, z: s.z }, tones: [hex(b.tones[0]), hex(b.tones[1])], style: b.style });
    }
    return out;
  }

  /** Shows the seen ones within `reach`, the farthest corner of the picture (rebuilt only when the seen set or the picture grew, something broke or you moved two units on). */
  refresh(seen: ReadonlySet<number>, avatar: { x: number; z: number }, reach: number): void {
    const key = `${Math.ceil(reach)}|${seen.size}|${Math.floor(avatar.x / 2)}|${Math.floor(avatar.z / 2)}`;
    if (key === this.key) return;
    this.key = key;
    const n = new Map<ClutterKind, number>();
    let sn = 0;
    for (const s of this.spots) {
      if (!seen.has(s.cell) || Math.hypot(s.x - avatar.x, s.z - avatar.z) > Math.ceil(reach) + 3) continue;
      if (s.broken) {
        const b = BREAK[s.kind];
        for (let i = 0; i < SHARDS; i++) {
          const a = s.yaw + i * 1.7;
          this.q.setFromEuler(this.e.set(a, a * 2, 0));
          const far = 0.07 + (i % 3) * 0.05;
          this.m.compose(this.v.set(s.x + Math.cos(a) * far, 0.025, s.z + Math.sin(a) * far), this.q, this.s.set(1.1, 0.7, 0.9));
          this.shards.setMatrixAt(sn, this.m);
          this.shards.setColorAt(sn++, this.c.set(hex(b.tones[i % 2]!)));
        }
        continue;
      }
      const i = n.get(s.kind) ?? 0;
      this.q.setFromEuler(this.e.set(0, s.yaw, 0));
      this.meshes.get(s.kind)!.setMatrixAt(i, this.m.compose(this.v.set(s.x, 0, s.z), this.q, this.s.setScalar(s.size)));
      n.set(s.kind, i + 1);
    }
    for (const [k, mesh] of this.meshes) this.show(mesh, n.get(k) ?? 0);
    this.show(this.shards, sn);
  }

  private show(mesh: THREE.InstancedMesh, n: number): void {
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}
