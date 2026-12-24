// The sums behind anim-shot (dev only): every corner point of every moving part, picture by picture, and how deep one part sits in another.
import * as THREE from 'three';

export interface Part {
  name: string;
  /** Index of the part it hangs on (never counted as poking through it). */
  parent: number;
  /** The corners it reads: a mesh and the vertex numbers in it, three to a triangle. */
  from: { mesh: THREE.Mesh; index: number[] }[];
}
/** One picture: all parts' corners (x, y, z in the ruler's space). */
export interface Snap { t: number; root: { x: number; z: number }; parts: Float32Array[]; low: number; /** The part that reaches lowest. */ lowPart: number; top: number; /** Farthest sideways from its middle. */ reach: number; /** Its room on the floor (x, z), seen from its middle. */ box: THREE.Box2 }

/** Not the body: shadows, sparks, outlines. */
function skip(o: THREE.Mesh): boolean {
  const m = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.Material;
  if (o instanceof THREE.InstancedMesh || o.name === 'contactShadow' || m.side === THREE.BackSide) return true;
  o.geometry.computeBoundingBox();
  const b = o.geometry.boundingBox!;
  return m.transparent && b.max.y - b.min.y < 0.02;
}
/** Bones that only draw on another one. */
const FACE = /^(eyes|eyesJoy|brow[LR]|mouth.*)$/;

export function partsOf(root: THREE.Object3D): Part[] {
  const parts: Part[] = [];
  const by = new Map<THREE.Object3D, number>();
  const partFor = (joint: THREE.Object3D, name = joint.name || 'lijf'): Part => {
    let i = by.get(joint);
    if (i === undefined) {
      i = parts.length;
      by.set(joint, i);
      parts.push({ name, parent: -1, from: [] });
    }
    return parts[i]!;
  };
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || skip(o)) return;
    const g = o.geometry as THREE.BufferGeometry;
    const count = g.index ? g.index.count : g.attributes.position!.count;
    const at = (i: number): number => (g.index ? g.index.getX(i) : i);
    if (o instanceof THREE.SkinnedMesh) {
      const bone = g.attributes.skinIndex as THREE.BufferAttribute;
      const share = g.attributes.skinWeight as THREE.BufferAttribute;
      const lists = new Map<THREE.Object3D, number[]>();
      for (let i = 0; i < count; i += 3) {
        const v = at(i);
        let b = o.skeleton.bones[bone.getComponent(v, share.getY(v) > share.getX(v) ? 1 : 0)]! as THREE.Object3D;
        while (FACE.test(b.name) && b.parent) b = b.parent;
        const l = lists.get(b) ?? [];
        l.push(v, at(i + 1), at(i + 2));
        lists.set(b, l);
      }
      for (const [b, index] of lists) partFor(b).from.push({ mesh: o, index });
      return;
    }
    let joint: THREE.Object3D = o.parent ?? o;
    let below: THREE.Object3D = o;
    while (!joint.name && joint.parent && joint !== root) [below, joint] = [joint, joint.parent];
    // What a doll holds hangs loose on a bone: a part of its own.
    const held = joint instanceof THREE.Bone;
    partFor(held ? below : joint, held ? `wat ${joint.name} vasthoudt` : undefined).from.push({ mesh: o, index: Array.from({ length: count }, (_, i) => at(i)) });
  });
  for (const [o, i] of by) for (let p = o.parent; p && p !== root.parent; p = p.parent) if (by.has(p)) {
    parts[i]!.parent = by.get(p)!;
    break;
  }
  return parts;
}

const V = new THREE.Vector3();
const P2 = new THREE.Vector2();
export function snapshot(parts: readonly Part[], root: THREE.Object3D, t: number): Snap {
  const home = root.parent;
  const s: Snap = { t, root: { x: root.position.x, z: root.position.z }, parts: [], low: Infinity, lowPart: 0, top: 0, reach: 0, box: new THREE.Box2() };
  const inv = home ? home.matrixWorld.clone().invert() : new THREE.Matrix4();
  for (const p of parts) {
    const out = new Float32Array(p.from.reduce((n, f) => n + f.index.length, 0) * 3);
    let k = 0;
    for (const { mesh, index } of p.from) {
      const m = inv.clone().multiply(mesh.matrixWorld);
      for (const i of index) {
        mesh.getVertexPosition(i, V).applyMatrix4(m);
        out[k++] = V.x;
        out[k++] = V.y;
        out[k++] = V.z;
        if (V.y < s.low) [s.low, s.lowPart] = [V.y, s.parts.length];
        s.top = Math.max(s.top, V.y);
        s.reach = Math.max(s.reach, Math.abs(V.x - s.root.x), Math.abs(V.z - s.root.z));
        s.box.expandByPoint(P2.set(V.x - s.root.x, V.z - s.root.z));
      }
    }
    s.parts.push(out);
  }
  return s;
}

/** The farthest any corner lies from its place in the other picture, the walk itself taken out. */
export function poseGap(a: Snap, b: Snap): number {
  const [dx, dz] = [b.root.x - a.root.x, b.root.z - a.root.z];
  let most = 0;
  a.parts.forEach((p, k) => {
    const q = b.parts[k]!;
    for (let i = 0; i < p.length; i += 3) most = Math.max(most, (q[i]! - dx - p[i]!) ** 2 + (q[i + 1]! - p[i + 1]!) ** 2 + (q[i + 2]! - dz - p[i + 2]!) ** 2);
  });
  return Math.sqrt(most);
}

/** How far the best standing part moved over the floor between two pictures; null = nothing touches it. */
export function standing(a: Snap, b: Snap, floor: number): number | null {
  let least: number | null = null;
  a.parts.forEach((p, k) => {
    const q = b.parts[k]!;
    const moves: number[] = [];
    for (let i = 0; i < p.length; i += 3) if (p[i + 1]! < floor + 0.02 && q[i + 1]! < floor + 0.02) moves.push(Math.hypot(q[i]! - p[i]!, q[i + 2]! - p[i + 2]!));
    if (moves.length < 3) return;
    const mid = moves.sort((x, y) => x - y)[moves.length >> 1]!;
    if (least === null || mid < least) least = mid;
  });
  return least;
}

const DIRS = [[1, 0.013, 0.007], [-1, 0.011, -0.017], [0.009, 1, 0.015], [-0.013, -1, 0.008], [0.017, 0.006, 1], [0.005, -0.012, -1]].map((d) => new THREE.Vector3(...d).normalize());
interface Solid { box: THREE.Box3; tri: Float32Array }
const e1 = new THREE.Vector3();
const e2 = new THREE.Vector3();
const h = new THREE.Vector3();
const s0 = new THREE.Vector3();
const q0 = new THREE.Vector3();
/** How deep a point lies inside a closed shape (the shortest way out of six), or 0. Shapes made of shells that overlap count as one. */
export function depthIn(p: THREE.Vector3, s: Solid): number {
  let inside = 0;
  let out = Infinity;
  for (const d of DIRS) {
    let turns = 0;
    let near = Infinity;
    for (let i = 0; i < s.tri.length; i += 9) {
      const [ax, ay, az] = [s.tri[i]!, s.tri[i + 1]!, s.tri[i + 2]!];
      e1.set(s.tri[i + 3]! - ax, s.tri[i + 4]! - ay, s.tri[i + 5]! - az);
      e2.set(s.tri[i + 6]! - ax, s.tri[i + 7]! - ay, s.tri[i + 8]! - az);
      h.crossVectors(d, e2);
      const det = e1.dot(h);
      if (Math.abs(det) < 1e-12) continue;
      s0.set(p.x - ax, p.y - ay, p.z - az);
      const u = s0.dot(h) / det;
      if (u < 0 || u > 1) continue;
      q0.crossVectors(s0, e1);
      const v = d.dot(q0) / det;
      if (v < 0 || u + v > 1) continue;
      const t = e2.dot(q0) / det;
      if (t <= 1e-6) continue;
      turns += det < 0 ? 1 : -1; // out through a back face, in through a front face
      if (det < 0) near = Math.min(near, t);
    }
    if (turns > 0) {
      inside++;
      out = Math.min(out, near);
    }
  }
  return inside >= 5 ? out : 0;
}

/** Per pair of parts that do not hang on each other: how deep the first sits in the second. */
export function deepest(f: Snap, parts: readonly Part[]): Map<string, number> {
  const solids = f.parts.map((tri): Solid => ({ tri, box: new THREE.Box3().setFromArray(tri as unknown as number[]) }));
  const out = new Map<string, number>();
  const p = new THREE.Vector3();
  parts.forEach((a, i) => parts.forEach((b, j) => {
    if (i === j || a.parent === j || b.parent === i || (a.parent >= 0 && a.parent === b.parent && a.name.replace(/[-LR\d]+$/, '') !== b.name.replace(/[-LR\d]+$/, ''))) return;
    if (!solids[i]!.box.intersectsBox(solids[j]!.box)) return;
    let most = 0;
    const seen = new Set<string>();
    for (let k = 0; k < f.parts[i]!.length; k += 3) {
      p.fromArray(f.parts[i]!, k);
      if (!solids[j]!.box.containsPoint(p)) continue;
      const key = `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      most = Math.max(most, depthIn(p, solids[j]!));
    }
    if (most > 0) out.set(`${a.name} in ${b.name}`, most);
  }));
  return out;
}
