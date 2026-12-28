// THE INK SPIRIT'S BLOT (28 Dec; draw only, the rule is shared foeMoves.ts 'lob'): where the ink came down a flat splash stays on the floor
// for a moment and dries up. Its body is as big as the circle that hurt, never wider. Reduced motion: it is there at once. Perf: one mesh and one
// draw call per blot, a pool of three, nothing while hidden.
import * as THREE from 'three';
import { DUNGEON_BLOCK, INK_LOB_RADIUS_PX } from '@pixel-hotel/shared';

export const BLOT_S = 1.8;
const OPEN_S = 0.12;
const FADE_FROM_S = 0.9;
const R = INK_LOB_RADIUS_PX / DUNGEON_BLOCK;

/** How far it has spread (0..1) and how strong it shows, `age` s after the landing. Pure. */
export function blotAt(age: number, reduced: boolean): { size: number; alpha: number } {
  if (age < 0 || age >= BLOT_S) return { size: 0, alpha: 0 };
  const k = Math.min(1, age / OPEN_S);
  return { size: reduced ? 1 : 0.35 + 0.65 * (1 - (1 - k) ** 2), alpha: age < FADE_FROM_S ? 0.92 : 0.92 * (1 - (age - FADE_FROM_S) / (BLOT_S - FADE_FROM_S)) };
}

/** A splash with round lobes, flat on the floor, and four loose drops: all inside the circle. */
export function blotGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const N = 72;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = R * (0.66 + 0.13 * Math.sin(a * 5 + 0.4) + 0.09 * Math.sin(a * 8 + 2) + 0.05 * Math.sin(a * 3));
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const drops = ([[0.9, 0.86, 0.07], [2.5, 0.88, 0.05], [3.9, 0.84, 0.08], [5.4, 0.89, 0.055]] as const).map(([a, d, r]) => {
    const c = new THREE.Shape();
    c.absarc(Math.cos(a) * d * R, Math.sin(a) * d * R, r, 0, Math.PI * 2);
    return c;
  });
  return new THREE.ShapeGeometry([s, ...drops], 8).rotateX(-Math.PI / 2);
}

export class InkBlots3d {
  private readonly geo = blotGeo();
  private readonly pool: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; at: number }[];

  constructor(parent: THREE.Object3D) {
    this.pool = [0, 1, 2].map(() => {
      const mat = new THREE.MeshBasicMaterial({ color: '#1b2a6b', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 18; // under every danger shape
      mesh.raycast = () => {};
      parent.add(mesh);
      return { mesh, mat, at: -9 };
    });
  }

  play(x: number, z: number, t: number): void {
    const c = this.pool.reduce((a, b) => (!a.mesh.visible ? a : !b.mesh.visible || b.at < a.at ? b : a));
    c.at = t;
    c.mesh.position.set(x, 0.025, z);
    c.mesh.rotation.y = (x * 7 + z * 13) % 6.28;
    c.mesh.visible = true;
  }

  update(t: number, reduced: boolean): void {
    for (const c of this.pool) {
      if (!c.mesh.visible) continue;
      const { size, alpha } = blotAt(t - c.at, reduced);
      c.mesh.visible = alpha > 0;
      c.mesh.scale.setScalar(Math.max(0.01, size));
      c.mat.opacity = alpha;
    }
  }

  clear(): void {
    for (const c of this.pool) c.mesh.visible = false;
  }
}
