// THE DOLL'S SHADOW, LIGHT (30 Dec). The sun's shadow pass drew every dressed doll a second time in full: stitches, buckles and all, in a map where
// a whole doll is about 65 texels high. Now the body itself casts nothing and a second skinned mesh on the SAME skeleton does: the same body with
// its corners gathered per bone in small cells, seen by the sun only (SHADOW_ONLY_LAYER). It bends with every pose. No rules here.
import * as THREE from 'three';
import { proxyMaterial, SHADOW_ONLY_LAYER } from '../../room/mergeStatic.ts';

/** The cell the corners are gathered in (units): a corner moves at most half of it, 2.5 texels of the 2048 map (40 units across). */
export const DOLL_SHADOW_CELL = 0.1;

type Shade = { geo: THREE.BufferGeometry; mats: THREE.Material[] };
const made = new WeakMap<THREE.BufferGeometry, Shade>();

/** The light twin of a baked doll; kept with its body and freed with it. Glints and embers (additive light) cast nothing. */
export function dollShade(body: THREE.BufferGeometry, mats: readonly THREE.Material[], cell = DOLL_SHADOW_CELL): Shade {
  const had = cell === DOLL_SHADOW_CELL ? made.get(body) : undefined;
  if (had) return had;
  const pos = body.getAttribute('position');
  const si = body.getAttribute('skinIndex');
  const sw = body.getAttribute('skinWeight');
  const idx = body.index;
  const cells = new Map<string, number>();
  const of = new Int32Array(pos.count).fill(-1);
  const sum: number[] = [];
  const first: number[] = [];
  const cellOf = (v: number): number => {
    if (of[v]! >= 0) return of[v]!;
    let bone = si.getX(v);
    if (sw.getY(v) > sw.getX(v)) bone = si.getY(v);
    const key = `${bone},${Math.round(pos.getX(v) / cell)},${Math.round(pos.getY(v) / cell)},${Math.round(pos.getZ(v) / cell)}`;
    let c = cells.get(key);
    if (c === undefined) {
      cells.set(key, (c = first.length));
      first.push(v);
      sum.push(0, 0, 0, 0);
    }
    sum[c * 4]! += pos.getX(v);
    sum[c * 4 + 1]! += pos.getY(v);
    sum[c * 4 + 2]! += pos.getZ(v);
    sum[c * 4 + 3]!++;
    return (of[v] = c);
  };
  // front-side cloth and two-sided things (wings) each keep their own side
  const out: [number[], number[]] = [[], []];
  const seen = new Set<string>();
  const groups = body.groups.length ? body.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
  for (const g of groups) {
    const mat = mats[g.materialIndex ?? 0]!;
    if (mat.blending === THREE.AdditiveBlending || !mat.visible) continue;
    const list = out[mat.side === THREE.DoubleSide ? 1 : 0];
    for (let t = g.start; t + 2 < g.start + g.count; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => cellOf(idx ? idx.getX(t + k) : t + k)) as [number, number, number];
      if (a === b || b === c || a === c) continue;
      const key = a < b && a < c ? `${a},${b},${c}` : b < c ? `${b},${c},${a}` : `${c},${a},${b}`;
      if (seen.has(key)) continue; // the same face of two pieces that lie on each other
      seen.add(key);
      list.push(a, b, c);
    }
  }
  const n = first.length;
  const P = new Float32Array(n * 3);
  const I = new Uint16Array(n * 4);
  const W = new Float32Array(n * 4);
  first.forEach((v, c) => {
    for (let k = 0; k < 3; k++) P[c * 3 + k] = sum[c * 4 + k]! / sum[c * 4 + 3]!;
    for (let k = 0; k < 4; k++) {
      I[c * 4 + k] = si.getComponent(v, k);
      W[c * 4 + k] = sw.getComponent(v, k);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
  geo.setIndex([...out[0], ...out[1]]);
  const used: THREE.Material[] = [];
  let at = 0;
  for (const [k, side] of [THREE.FrontSide, THREE.DoubleSide].entries()) {
    const count = out[k]!.length;
    if (!count) continue;
    geo.addGroup(at, count, used.length);
    used.push(proxyMaterial(side));
    at += count;
  }
  const shade = { geo, mats: used };
  if (cell === DOLL_SHADOW_CELL) {
    made.set(body, shade);
    body.addEventListener('dispose', () => geo.dispose());
  }
  return shade;
}

/** In neither pass: the shadow twin of a doll that casts no shadow (townsfolk, walkers). For whoever counts triangles. */
export const inNoPass = (o: THREE.Object3D): boolean => o.layers.mask === 1 << SHADOW_ONLY_LAYER && !o.castShadow;

/** Lets a light twin cast in the body's place. Call it again when the body got its real clothes (a crowd is built over a few frames). */
export function castLight(body: THREE.SkinnedMesh): void {
  const shade = dollShade(body.geometry, [body.material].flat());
  const old = body.userData.shade as THREE.SkinnedMesh | undefined;
  const material = shade.mats.length === 1 ? shade.mats[0]! : shade.mats;
  if (old) {
    old.geometry = shade.geo;
    old.material = material;
    return;
  }
  const m = new THREE.SkinnedMesh(shade.geo, material);
  m.userData.xray = true; // a copy of the body: never taken for the body itself
  m.bindMode = body.bindMode;
  m.bind(body.skeleton, body.bindMatrix);
  m.layers.set(SHADOW_ONLY_LAYER);
  m.castShadow = true;
  m.receiveShadow = false;
  m.frustumCulled = false;
  m.raycast = () => {};
  body.castShadow = false;
  body.userData.shade = m;
  body.add(m);
}
