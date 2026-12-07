// BOX BATCH (LW6 critters, LW8 landmark dressing, LW10 fish jumps): ONE InstancedMesh of unit boxes with a colour per instance, so a
// whole family of small code-built models (a few boxes each) costs ONE draw call. Fill it every frame (begin, push ..., end) or once
// for still things. Boxes are centre-anchored; a part is (centre, size, Euler XYZ turn, palette colour). No shadows (tiny, and the
// shadow budget belongs to trees). Draw only.
import * as THREE from 'three';
import type { PaletteName } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';

/** Triangles of one box instance (BoxGeometry 1 x 1 x 1: 6 faces x 2). */
export const BOX_TRIS = 12;

/** A box part of a model, relative to the model's anchor (blocks). Turns are radians, applied X then Y then Z (THREE.Euler 'XYZ'). */
export interface BoxPart {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  pal: PaletteName;
  rx?: number;
  ry?: number;
  rz?: number;
}

const GEO = new THREE.BoxGeometry(1, 1, 1);

/** Triangles of one SOFT box (G2-2 landmarks): 6 faces, 12 chamfered edges, 8 corner caps = 12 + 24 + 8. */
export const SOFT_BOX_TRIS = 44;
/** How far the chamfer cuts into a unit box (the share of the half size). */
const SOFT_CUT = 0.36;
let softGeo: THREE.BufferGeometry | null = null;

/**
 * G2-2: a unit box with chamfered (bevelled) edges and corners, flat-shaded per facet: the chunky rounded toy look of the doll and the
 * furniture (STYLE-GUIDE-FIVE R8) at SOFT_BOX_TRIS triangles. Centre-anchored like BoxGeometry, so it drops into a BoxBatch as is.
 */
export function softBoxGeometry(): THREE.BufferGeometry {
  if (softGeo) return softGeo;
  const h = 0.5;
  const c = h * (1 - SOFT_CUT); // the inner edge of a face
  // Vertex of a face: axis a is the face axis (sign s), the other two axes at +-c.
  const v = (ax: number, s: number, u: number, w: number): [number, number, number] => {
    const p: [number, number, number] = [0, 0, 0];
    p[ax] = s * h;
    p[(ax + 1) % 3] = u;
    p[(ax + 2) % 3] = w;
    return p;
  };
  type V3 = [number, number, number];
  const tris: [V3, V3, V3][] = [];
  // 6 faces (an inset quad each).
  for (let ax = 0; ax < 3; ax++)
    for (const s of [-1, 1]) {
      const a = v(ax, s, -c, -c);
      const b = v(ax, s, c, -c);
      const d = v(ax, s, c, c);
      const e = v(ax, s, -c, c);
      tris.push([a, b, d], [a, d, e]);
    }
  // 12 edges: between face (ax, s1) and face (bx, s2) the strip joins their two shared-side corners.
  const P = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
  for (let ax = 0; ax < 3; ax++) {
    const bx = (ax + 1) % 3;
    const ox = (ax + 2) % 3;
    for (const s1 of [-1, 1])
      for (const s2 of [-1, 1]) {
        const q = (onA: boolean, t: number): [number, number, number] => {
          const p = P(0, 0, 0);
          p[ax] = onA ? s1 * h : s1 * c;
          p[bx] = onA ? s2 * c : s2 * h;
          p[ox] = t;
          return p;
        };
        tris.push([q(true, -c), q(false, -c), q(false, c)], [q(true, -c), q(false, c), q(true, c)]);
      }
  }
  // 8 corners: one triangle joining the three faces' corner points.
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1]) tris.push([P(sx * h, sy * c, sz * c), P(sx * c, sy * h, sz * c), P(sx * c, sy * c, sz * h)]);
  // Wind every triangle outward (convex, centred on 0).
  const pos: number[] = [];
  const A = new THREE.Vector3();
  const B = new THREE.Vector3();
  const C = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (const [a, b, d] of tris) {
    A.fromArray(a);
    B.fromArray(b);
    C.fromArray(d);
    n.crossVectors(B.clone().sub(A), C.clone().sub(A));
    const mid = A.clone().add(B).add(C);
    if (n.dot(mid) < 0) pos.push(...a, ...d, ...b);
    else pos.push(...a, ...b, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  softGeo = g;
  return g;
}
const colourCache = new Map<string, THREE.Color>();
/** A palette colour (cached; `lift` > 1 brightens, for a glint or a glow). */
export function palColour(pal: PaletteName, lift = 1): THREE.Color {
  const key = `${pal}:${lift}`;
  let c = colourCache.get(key);
  if (!c) {
    c = new THREE.Color(hex(pal)).multiplyScalar(lift);
    colourCache.set(key, c);
  }
  return c;
}

export class BoxBatch {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly local = new THREE.Matrix4();

  constructor(
    parent: THREE.Object3D,
    readonly cap: number,
    name: string,
    roughness = 0.85,
    /** The part shape (default the plain unit box; G2-2 landmarks pass softBoxGeometry()). */
    geometry: THREE.BufferGeometry = GEO,
  ) {
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness }), cap);
    this.mesh.name = name;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false; // the callers cull per model (chunk boxes, near-player spawn)
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // makes instanceColor
    parent.add(this.mesh);
  }

  begin(): void {
    this.n = 0;
  }

  /** Instances written since begin(). */
  get count(): number {
    return this.n;
  }

  /** One box in world space. False = the batch is full (the box is dropped). */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: THREE.Color, rx = 0, ry = 0, rz = 0): boolean {
    if (this.n >= this.cap) return false;
    this.e.set(rx, ry, rz);
    this.m4.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e), this.s.set(sx, sy, sz));
    this.mesh.setMatrixAt(this.n, this.m4);
    this.mesh.setColorAt(this.n, colour);
    this.n++;
    return true;
  }

  /**
   * A model part placed by a model matrix (the model's position, yaw and scale): the part's own turn and size are applied first.
   * `lift` brightens the colour (1 = as is).
   */
  part(model: THREE.Matrix4, pt: BoxPart, lift = 1): boolean {
    if (this.n >= this.cap) return false;
    this.e.set(pt.rx ?? 0, pt.ry ?? 0, pt.rz ?? 0);
    this.local.compose(this.p.set(pt.x, pt.y, pt.z), this.q.setFromEuler(this.e), this.s.set(pt.sx, pt.sy, pt.sz));
    this.m4.multiplyMatrices(model, this.local);
    this.mesh.setMatrixAt(this.n, this.m4);
    this.mesh.setColorAt(this.n, palColour(pt.pal, lift));
    this.n++;
    return true;
  }

  /** Ends a fill: the count, visibility and upload flags. */
  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** Draw calls now (0 or 1). */
  get calls(): number {
    return this.mesh.visible && this.n > 0 ? 1 : 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
