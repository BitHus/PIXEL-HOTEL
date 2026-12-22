// SOFT CONTACT SHADOWS (DRAW1 22 Dec): a dark soft patch on the floor under every standing piece, so furniture sits in the room instead of on top of
// it. All patches of a room are ONE see-through mesh with the softness in the vertices (no texture), rebuilt with the furniture batch. Looks only.
import * as THREE from 'three';
import { hex } from '../kit.ts';

export interface ShadeSpot {
  x: number;
  z: number;
  yaw: number;
  /** Half sizes along the piece's own x and z. */
  hw: number;
  hd: number;
  /** The floor or rug top it lies on. */
  y: number;
}

/** How dark the middle is, how far the soft rim reaches out and in (units). */
const DARK = 0.75;
const OUT = 0.42;
const IN = 0.14;
/** Along the foot of a wall: how dark at the wall, how far into the room. */
const WALL_DARK = 0.72;
const WALL_OUT = 0.9;

/** The foot of a wall from (x0, z0) to (x1, z1); (nx, nz) points into the room. */
export interface ShadeWall {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  nx: number;
  nz: number;
}

const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
mat.name = 'contactShade';

/** The patches as one mesh, null when nothing stands here. Exported for the tests. */
export function contactShades(spots: readonly ShadeSpot[], walls: readonly ShadeWall[] = []): THREE.Mesh | null {
  if (!spots.length && !walls.length) return null;
  const c = new THREE.Color(hex('ink'));
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const STEPS = 5; // points per rounded corner
  for (const s of spots) {
    const [cos, sin] = [Math.cos(s.yaw), Math.sin(s.yaw)];
    const base = pos.length / 3;
    const put = (x: number, z: number, a: number): void => {
      pos.push(s.x + x * cos + z * sin, s.y, s.z - x * sin + z * cos);
      col.push(c.r, c.g, c.b, a);
    };
    put(0, 0, DARK);
    const [iw, id] = [Math.max(0.02, s.hw - IN), Math.max(0.02, s.hd - IN)];
    const n = 4 * STEPS;
    for (const [r, a] of [[0, DARK], [(IN + OUT) * 0.45, DARK * 0.5], [IN + OUT, 0]] as const)
      for (let k = 0; k < n; k++) {
        const q = Math.floor(k / STEPS);
        const t = ((q + (k % STEPS) / (STEPS - 1)) * Math.PI) / 2;
        put((q === 0 || q === 3 ? iw : -iw) + Math.cos(t) * r, (q < 2 ? id : -id) + Math.sin(t) * r, a);
      }
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n;
      idx.push(base, base + 1 + m, base + 1 + k);
      for (let ring = 0; ring < 2; ring++) {
        const [a, b] = [base + 1 + ring * n, base + 1 + (ring + 1) * n];
        idx.push(a + k, a + m, b + k, a + m, b + m, b + k);
      }
    }
  }
  for (const w of walls) {
    const base = pos.length / 3;
    for (const [d, a] of [[0, WALL_DARK], [0.3, WALL_DARK * 0.4], [1, 0]] as const)
      for (const [x, z] of [[w.x0, w.z0], [w.x1, w.z1]] as const) {
        pos.push(x + w.nx * d * WALL_OUT, 0.005, z + w.nz * d * WALL_OUT);
        col.push(c.r, c.g, c.b, a);
      }
    // Faces up whichever way the wall runs.
    const flip = (w.x1 - w.x0) * w.nz - (w.z1 - w.z0) * w.nx > 0;
    for (const k of [base, base + 2]) idx.push(...(flip ? [k, k + 2, k + 1, k + 1, k + 2, k + 3] : [k, k + 1, k + 2, k + 1, k + 3, k + 2]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'contactShades';
  mesh.renderOrder = 1.5; // after the light pools on the floor (1), or they wash it out
  mesh.raycast = () => {};
  return mesh;
}

/** The patch under one model: the part of it that comes within `reach` of its foot, in its own turn. Null = flat (a rug) or nothing low. */
export function shadeSpotOf(model: THREE.Object3D, y: number, reach = 0.3): ShadeSpot | null {
  model.updateWorldMatrix(true, true);
  const inv = model.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const one = new THREE.Box3();
  let top = 0;
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.shadowProxy || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    one.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
    top = Math.max(top, one.max.y);
    if (one.min.y < reach) box.union(one);
  });
  if (box.isEmpty() || top < 0.14) return null;
  const mid = box.getCenter(new THREE.Vector3());
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  mid.y = 0;
  mid.applyMatrix4(model.matrixWorld);
  return { x: mid.x, z: mid.z, yaw: model.rotation.y, hw: half.x, hd: half.z, y };
}
