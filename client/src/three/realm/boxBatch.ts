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
  ) {
    this.mesh = new THREE.InstancedMesh(GEO, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness }), cap);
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
