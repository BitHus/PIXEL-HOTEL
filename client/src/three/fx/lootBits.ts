// The loose triangles the ground loot is built from (fx/lootShapes.ts, fx/lootShapesMore.ts).
import * as THREE from 'three';
import { solidFaces, type Cut } from '../mobs/facets.ts';
import type { FinishMat } from '../models/finish.ts';

export type P = readonly [number, number, number];

/** Loose triangles of one material, each corner with its own colour; `n` = round (own normals), else flat. */
export class Bits {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly nor: number[] = [];
  /** Where the next triangles go (a leaning crystal). */
  move: THREE.Matrix4 | null = null;
  constructor(readonly mat: FinishMat, readonly grain?: P) {}
  tri(p: readonly [P, P, P], c: readonly THREE.Color[], n?: readonly P[]): void {
    const at = p.map((v) => {
      const w = new THREE.Vector3(...v);
      return this.move ? w.applyMatrix4(this.move) : w;
    }) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
    // No normals given: the face's own (so round and flat pieces can share one Bits).
    const face = n ? null : at[1].clone().sub(at[0]).cross(at[2].clone().sub(at[0])).normalize();
    at.forEach((v, i) => {
      v.toArray(this.pos, this.pos.length);
      (c[i] ?? c[0]!).toArray(this.col, this.col.length);
      const k = face ?? new THREE.Vector3(...n![i]!);
      if (!face && this.move) k.transformDirection(this.move);
      k.toArray(this.nor, this.nor.length);
    });
  }
  quad(a: P, b: P, c: P, d: P, k: THREE.Color): void {
    this.tri([a, b, c], [k]);
    this.tri([a, c, d], [k]);
  }
  /** A stone cut by planes, standing at `at`; `tone` = the colour of a face from its number and its outward direction. */
  stone(cuts: readonly Cut[], at: P, tone: (i: number, n: THREE.Vector3) => THREE.Color): void {
    solidFaces(cuts).forEach((f, i) => {
      const w = f.map((p): P => [p[0] + at[0], p[1] + at[1], p[2] + at[2]]);
      const [a, b, c] = [w[0]!, w[1]!, w[2]!].map((p) => new THREE.Vector3(...p)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      const k = tone(i, this.move ? n.transformDirection(this.move) : n);
      for (let j = 2; j < w.length; j++) this.tri([w[0]!, w[j - 1]!, w[j]!], [k]);
    });
  }
  part(): { geo: THREE.BufferGeometry; mat: FinishMat; grain?: P; vary: number } {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    return { geo, mat: this.mat, ...(this.grain && { grain: this.grain }), vary: 0 };
  }
}
export const mix = (a: string, b: string, k: number): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), Math.min(1, Math.max(0, k)));

/** Stands a thing at (x, y, z), leaning `lean` outwards to the side `az` (both in degrees, 0 = the front). */
export const leaning = (x: number, y: number, z: number, az: number, lean: number, turn = 0): THREE.Matrix4 => {
  const a = (az * Math.PI) / 180;
  const axis = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  return new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationAxis(axis, (lean * Math.PI) / 180)).multiply(new THREE.Matrix4().makeRotationY((turn * Math.PI) / 180));
};
