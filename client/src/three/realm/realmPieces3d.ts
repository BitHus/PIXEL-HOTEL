// GEN 2 PIECES in the realm (3D): the island's seeded decor (shared gen2/land.ts realmPiecesStanding: lantern posts, the woodpile, reeds in
// the pond, flower patches), never blocks and never saved. Code-drawn, chunky and original: every kind is a small template merged per
// material into ONE InstancedMesh (flowers: one stem mesh + one bloom mesh with a per-instance colour), so the whole island costs a handful
// of draw calls whatever its count. Rebuilt when the grid changes (a dug host or a block in the cell hides that piece). Gen 1: nothing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paletteColor, realmPiecesStanding, type PaletteName, type RealmGrid } from '@pixel-hotel/shared';
import { box, cyl, mat } from '../kit.ts';

/** The bloom colour of a flower patch kind. */
export const FLOWER_COLORS: Readonly<Record<string, PaletteName>> = {
  flowers_red: 'red',
  flowers_yellow: 'butter',
  flowers_violet: 'orchid',
  flowers_white: 'white',
};

/** The template a piece kind is drawn with (flowers share one). */
export const pieceTemplate = (kind: string): 'lantern_post' | 'woodpile' | 'reeds' | 'flower' | null =>
  kind in FLOWER_COLORS ? 'flower' : kind === 'lantern_post' || kind === 'woodpile' || kind === 'reeds' ? kind : null;

/** Small stable 0..1 hash of a cell (the jitter of a flower in its cell, the turn of a woodpile). */
export function cellHash(x: number, z: number, salt = 0): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(salt + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

type Part = { geo: THREE.BufferGeometry; mat: THREE.Material; tint: boolean };

/** One template: its meshes merged per material (positions in block units, the foot at y 0, centred on the cell). */
function buildTemplate(t: NonNullable<ReturnType<typeof pieceTemplate>>): Part[] {
  const g = new THREE.Group();
  const bloom = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  if (t === 'lantern_post') {
    box(g, 0.16, 1.15, 0.16, 'walnut', 0, 0, 0, 0);
    box(g, 0.34, 0.08, 0.34, 'slate', 0, 1.15, 0, 0);
    box(g, 0.24, 0.26, 0.24, mat('gold', 0.9), 0, 1.23, 0, 0);
    box(g, 0.3, 0.06, 0.3, 'slate', 0, 1.49, 0, 0);
  } else if (t === 'woodpile') {
    for (const [x, y, z] of [
      [-0.2, 0, 0],
      [0, 0, 0],
      [0.2, 0, 0],
      [-0.1, 0.17, 0],
      [0.1, 0.17, 0],
      [0, 0.34, 0],
    ] as const) {
      const log = cyl(g, 0.1, 0.1, 0.7, 'oak', x, y + 0.1, z, 6);
      log.rotation.x = Math.PI / 2;
      log.position.y = y + 0.1;
    }
  } else if (t === 'reeds') {
    for (const [x, z, h] of [
      [-0.18, -0.1, 0.9],
      [0.05, 0.12, 1.1],
      [0.2, -0.15, 0.75],
      [-0.05, 0.25, 0.65],
    ] as const) {
      box(g, 0.05, h, 0.05, 'green', x, 0, z, 0);
      box(g, 0.08, 0.2, 0.08, 'walnut', x, h - 0.05, z, 0);
    }
  } else {
    for (const [x, z, h] of [
      [-0.2, -0.15, 0.22],
      [0.15, 0.1, 0.3],
      [-0.05, 0.22, 0.18],
    ] as const) {
      box(g, 0.04, h, 0.04, 'forest', x, 0, z, 0);
      box(g, 0.13, 0.08, 0.13, bloom, x, h, z, 0);
    }
  }
  g.updateMatrixWorld(true);
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const geo = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
    const ni = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(ni.attributes)) if (k !== 'position' && k !== 'normal') ni.deleteAttribute(k);
    const list = byMat.get(o.material as THREE.Material) ?? [];
    list.push(ni);
    byMat.set(o.material as THREE.Material, list);
  });
  return [...byMat].map(([m, geos]) => ({ geo: mergeGeometries(geos)!, mat: m, tint: m === bloom }));
}

const templates = new Map<string, Part[]>();
const templateOf = (t: NonNullable<ReturnType<typeof pieceTemplate>>): Part[] => {
  let p = templates.get(t);
  if (!p) templates.set(t, (p = buildTemplate(t)));
  return p;
};

export class RealmPieces3d {
  readonly group = new THREE.Group();
  private sig = '';
  private count = 0;

  constructor(scene: THREE.Scene) {
    this.group.name = 'realmPieces';
    scene.add(this.group);
  }

  /** Draw the pieces standing on this grid now (cheap when nothing changed). */
  set(g: RealmGrid | null): void {
    const list = g ? realmPiecesStanding(g) : [];
    const sig = list.map((p) => `${p.kind}@${p.x},${p.y},${p.z}`).join(';');
    if (sig === this.sig) return;
    this.sig = sig;
    this.clear();
    this.count = list.length;
    const byT = new Map<string, typeof list>();
    for (const p of list) {
      const t = pieceTemplate(p.kind);
      if (!t) continue;
      const arr = byT.get(t) ?? [];
      arr.push(p);
      byT.set(t, arr);
    }
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    for (const [t, ps] of byT) {
      for (const part of templateOf(t as NonNullable<ReturnType<typeof pieceTemplate>>)) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, ps.length);
        im.castShadow = false; // small pieces: no shadow pass (the phone triangle budget)
        im.receiveShadow = true;
        ps.forEach((p, i) => {
          const jx = t === 'flower' || t === 'reeds' ? (cellHash(p.x, p.z, 1) - 0.5) * 0.3 : 0;
          const jz = t === 'flower' || t === 'reeds' ? (cellHash(p.x, p.z, 2) - 0.5) * 0.3 : 0;
          q.setFromAxisAngle(up, Math.floor(cellHash(p.x, p.z, 3) * 4) * (Math.PI / 2) + (t === 'flower' ? cellHash(p.x, p.z, 4) : 0));
          m4.compose(new THREE.Vector3(p.x + 0.5 + jx, p.y, p.z + 0.5 + jz), q, new THREE.Vector3(1, 1, 1));
          im.setMatrixAt(i, m4);
          if (part.tint) im.setColorAt(i, col.set(paletteColor(FLOWER_COLORS[p.kind] ?? 'white')));
        });
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        this.group.add(im);
      }
    }
  }

  stats(): { pieces: number; meshes: number } {
    return { pieces: this.count, meshes: this.group.children.length };
  }

  private clear(): void {
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      (c as THREE.InstancedMesh).dispose();
    }
  }
}
