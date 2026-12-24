// LIGHTER SKINS: the same animal with fewer triangles, for far away. Short edges in flat places fold up first (quadric error); a corner that
// stays keeps its own place, normal, colour and joint, so the lighter one bends and is painted just like the full one. Pure geometry.
import * as THREE from 'three';

/** At most `target` triangles (never more than the source has). Same attributes, not indexed. The source stays as it is. `crumbs` = loose
 *  bits (an eye, a hoof) smaller than this share of the whole animal go first: far off they would only be splinters. */
export function lighten(src: THREE.BufferGeometry, target: number, crumbs = 0): THREE.BufferGeometry {
  const P = src.getAttribute('position');
  const C = src.getAttribute('color');
  const v = (i: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(P, i);
  // Weld by place: the first corner found there speaks for all of them.
  const at = new Map<string, number>();
  const rep: number[] = [];
  const pos: THREE.Vector3[] = [];
  const id = Array.from({ length: P.count }, (_n, i) => {
    const k = `${Math.round(P.getX(i) * 1e5)},${Math.round(P.getY(i) * 1e5)},${Math.round(P.getZ(i) * 1e5)}`;
    let w = at.get(k);
    if (w === undefined) {
      at.set(k, (w = rep.length));
      rep.push(i);
      pos.push(v(i));
    }
    return w;
  });
  let tris: [number, number, number][] = [];
  for (let i = 0; i < id.length; i += 3) {
    const t: [number, number, number] = [id[i]!, id[i + 1]!, id[i + 2]!];
    if (t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]) tris.push(t);
  }
  // The loose pieces and their size.
  const features = new Set<number>();
  {
    const root = pos.map((_p, i) => i);
    const top = (i: number): number => {
      while (root[i] !== i) i = root[i] = root[root[i]!]!;
      return i;
    };
    for (const t of tris) for (const k of [t[1], t[2]]) root[top(k)] = top(t[0]);
    const size = new Map<number, THREE.Box3>();
    pos.forEach((p, i) => size.set(top(i), (size.get(top(i)) ?? new THREE.Box3()).expandByPoint(p)));
    const span = (b: THREE.Box3): number => b.min.distanceTo(b.max);
    const least = span(new THREE.Box3().setFromPoints(pos));
    if (crumbs > 0) tris = tris.filter((t) => span(size.get(top(t[0]))!) >= least * crumbs);
    // Eyes and noses (small and dark) hold out longest: they are the face.
    pos.forEach((_p, i) => {
      if (C.getX(rep[i]!) + C.getY(rep[i]!) + C.getZ(rep[i]!) < 0.2 && span(size.get(top(i))!) < least * 0.11) features.add(i);
    });
  }
  // One plane sum per point (area weighted): how far a point moved off the faces it stands for.
  const Q = pos.map(() => new Float64Array(10));
  const n = new THREE.Vector3();
  const e = new THREE.Vector3();
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): THREE.Vector3 => n.copy(b).sub(a).cross(e.copy(c).sub(a));
  for (const t of tris) {
    const area = face(pos[t[0]]!, pos[t[1]]!, pos[t[2]]!).length();
    if (area < 1e-12) continue;
    n.divideScalar(area);
    const d = -n.dot(pos[t[0]]!);
    const p = [n.x, n.y, n.z, d];
    for (const k of t) for (let i = 0, m = 0; i < 4; i++) for (let j = i; j < 4; j++) Q[k]![m++]! += p[i]! * p[j]! * area;
  }
  const off = (q: Float64Array, r: Float64Array, p: THREE.Vector3): number => {
    const { x, y, z } = p;
    const k = (m: number): number => q[m]! + r[m]!;
    return Math.abs(k(0) * x * x + k(4) * y * y + k(7) * z * z + k(9) + 2 * (k(1) * x * y + k(2) * x * z + k(3) * x + k(5) * y * z + k(6) * y + k(8) * z));
  };
  const hue = (a: number, b: number): number => Math.abs(C.getX(rep[a]!) - C.getX(rep[b]!)) + Math.abs(C.getY(rep[a]!) - C.getY(rep[b]!)) + Math.abs(C.getZ(rep[a]!) - C.getZ(rep[b]!));
  /** The cost of folding point a into b. */
  const cost = (a: number, b: number): number => off(Q[a]!, Q[b]!, pos[b]!) + pos[a]!.distanceToSquared(pos[b]!) ** 2 * (0.05 + hue(a, b) * 0.6);
  const hold = (a: number, c: number): number => (features.has(a) ? c * 25 + 1e-10 : c);
  const was = new THREE.Vector3();
  /** The faces round each point (this round). */
  let near: number[][] = [];
  const folds = (a: number, b: number): boolean => {
    for (const ti of near[a]!) {
      const t = tris[ti]!;
      if (t[0] === b || t[1] === b || t[2] === b) continue;
      was.copy(face(pos[t[0]]!, pos[t[1]]!, pos[t[2]]!));
      const [p, q, r] = t.map((k) => pos[k === a ? b : k]!) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      if (was.dot(face(p, q, r)) < 0.25 * was.length() * n.length()) return true;
    }
    return false;
  };
  while (tris.length > target) {
    near = pos.map(() => []);
    tris.forEach((t, i) => t.forEach((k) => near[k]!.push(i)));
    const pairs: { a: number; b: number; c: number }[] = [];
    for (const t of tris)
      for (let i = 0; i < 3; i++) {
        const [a, b] = [t[i]!, t[(i + 1) % 3]!];
        // Each edge once: from the face where it runs up (the skins are closed; an open rim's edge may come up only the other way round).
        if (a > b && near[a]!.some((ti) => tris[ti] !== t && tris[ti]!.includes(b))) continue;
        const [ab, ba] = [hold(a, cost(a, b)), hold(b, cost(b, a))];
        pairs.push(ab <= ba ? { a, b, c: ab } : { a: b, b: a, c: ba });
      }
    pairs.sort((x, y) => x.c - y.c);
    // Fold a good handful of far-apart edges, then look again.
    const busy = new Set<number>();
    let left = Math.max(1, Math.ceil((tris.length - target) / 6));
    let done = 0;
    for (const strict of [true, false]) {
      for (const { a, b } of pairs) {
        if (left === 0) break;
        if (busy.has(a) || busy.has(b) || (strict && folds(a, b))) continue;
        for (const v of [a, b]) for (const ti of near[v]!) for (const k of tris[ti]!) busy.add(k);
        for (const ti of near[a]!) for (let i = 0; i < 3; i++) if (tris[ti]![i] === a) tris[ti]![i] = b;
        for (let m = 0; m < 10; m++) Q[b]![m]! += Q[a]![m]!;
        left--;
        done++;
      }
      if (done > 0) break;
    }
    tris = tris.filter((t) => t[0] !== t[1] && t[1] !== t[2] && t[0] !== t[2]);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) {
    const out = new Float32Array(tris.length * 3 * a.itemSize);
    tris.forEach((t, i) => t.forEach((k, j) => { for (let m = 0; m < a.itemSize; m++) out[(i * 3 + j) * a.itemSize + m] = a.getComponent(rep[k]!, m); }));
    g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
