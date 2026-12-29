// A PIECE OF CLOTHES, CUT COARSER (30 Dec): for a doll of the crowd whose outfit is over its triangle target even in the leanest cut. Corners closer
// together than one small cell become one and the triangles between them go; colour, light and shape stay. Pure geometry, kept per piece.
import * as THREE from 'three';

const kept = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>();

export function coarser(src: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  let mine = kept.get(src);
  if (!mine) kept.set(src, (mine = new Map()));
  const had = mine.get(cell);
  if (had) return had;
  const pos = src.getAttribute('position');
  const cells = new Map<string, { n: number; p: THREE.Vector3 }>();
  const at = Array.from({ length: pos.count }, (_, i) => {
    const p = new THREE.Vector3().fromBufferAttribute(pos, i);
    const key = `${Math.round(p.x / cell)},${Math.round(p.y / cell)},${Math.round(p.z / cell)}`;
    let c = cells.get(key);
    if (!c) cells.set(key, (c = { n: 0, p: new THREE.Vector3() }));
    c.n++;
    c.p.add(p);
    return c;
  });
  for (const c of cells.values()) c.p.divideScalar(c.n);
  const index: number[] = [];
  const from: number[] = [];
  const moved = new Map<number, number>();
  for (let t = 0; t + 2 < (src.index?.count ?? pos.count); t += 3) {
    const tri = [0, 1, 2].map((k) => src.index?.getX(t + k) ?? t + k) as [number, number, number];
    const [a, b, c] = tri.map((v) => at[v]) as [object, object, object];
    if (a === b || b === c || a === c) continue;
    for (const v of tri) {
      let i = moved.get(v);
      if (i === undefined) {
        moved.set(v, (i = from.length));
        from.push(v);
      }
      index.push(i);
    }
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes) as [string, THREE.BufferAttribute][]) {
    const arr = new (a.array.constructor as Float32ArrayConstructor)(from.length * a.itemSize);
    from.forEach((v, i) => {
      if (name === 'position') at[v]!.p.toArray(arr, i * 3);
      else for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = a.array[v * a.itemSize + k]!;
    });
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  }
  out.setIndex(index);
  mine.set(cell, out);
  return out;
}
