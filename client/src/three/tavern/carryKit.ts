// The small mesh kit of the carry models (drinks, trays: carryModels3d.ts; dishes: dishModels3d.ts): cached materials, placed low-poly
// parts and SKIN, a turned / lofted body whose faces each pick a palette colour (stripes, bellies and glaze bands cost no extra triangles).
import * as THREE from 'three';
import { paletteColor, type PaletteName } from '@pixel-hotel/shared';
import { mat } from '../kit.ts';

const own = new Map<string, THREE.Material>();
export function solid(hex: string, rough = 0.6, glow = 0): THREE.Material {
  const key = `${hex}:${rough}:${glow}`;
  let m = own.get(key);
  if (!m) {
    const s = new THREE.MeshStandardMaterial({ color: hex, roughness: rough });
    if (glow > 0) {
      s.emissive = new THREE.Color(hex);
      s.emissiveIntensity = glow;
    }
    m = s;
    own.set(key, m);
  }
  return m;
}
let steamMat: THREE.Material | null = null;
export function steam(): THREE.Material {
  steamMat ??= new THREE.MeshBasicMaterial({ color: paletteColor('white'), transparent: true, opacity: 0.4, depthWrite: false });
  return steamMat;
}
let shellMat: THREE.Material | null = null;
/** The see-through glass an EMPTY glass or jar shows where the drink or the food was (set as mesh.userData.glass = { full, empty }). */
export function glassShell(): THREE.Material {
  shellMat ??= new THREE.MeshStandardMaterial({ color: paletteColor('silver'), roughness: 0.2, transparent: true, opacity: 0.38, depthWrite: false });
  return shellMat;
}
export type C = PaletteName | THREE.Material;
const mm = (c: C): THREE.Material => (typeof c === 'string' ? mat(c) : c);

/** One placed mesh. `contents` = the drink or the food: an empty leftover hides it (carryModels3d.ts setCarryEmpty). */
export function put(p: THREE.Object3D, geo: THREE.BufferGeometry, c: C, x: number, y: number, z: number, contents = false): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mm(c));
  mesh.position.set(x, y, z);
  mesh.castShadow = c !== steamMat;
  if (contents) mesh.userData.contents = true;
  p.add(mesh);
  return mesh;
}
/** A cylinder, y = its bottom. */
export const cy = (p: THREE.Object3D, rt: number, rb: number, h: number, c: C, y: number, sides = 10, x = 0, z = 0, contents = false): THREE.Mesh =>
  put(p, new THREE.CylinderGeometry(rt, rb, h, sides), c, x, y + h / 2, z, contents);
/** A smooth low ball centred at (x, y, z). */
export const sp = (p: THREE.Object3D, r: number, c: C, x: number, y: number, z: number, contents = false, w = 8, h = 5): THREE.Mesh =>
  put(p, new THREE.SphereGeometry(r, w, h), c, x, y, z, contents);
/** A flat ring lying down (rims, bands). */
export function ring(p: THREE.Object3D, r: number, t: number, c: C, y: number, sides = 4, around = 12): void {
  const m = put(p, new THREE.TorusGeometry(r, t, sides, around), c, 0, y, 0);
  m.rotation.x = Math.PI / 2;
}

/** One ring of a skin: radius along x, height, radius along z (default = x: round). Radius 0 = a point. */
export type Station = readonly [r: number, y: number, rz?: number];
/**
 * A body turned about +y through `st` (bottom to top for an outside; going back down with a smaller radius makes the inside of a bowl).
 * `colour(band, side)` paints each face; normals stay smooth over the colour edges. `wave` = every second side in and out (a fluted crust,
 * pumpkin ribs). One mesh per colour, all in one group.
 */
export function skin(p: THREE.Object3D, st: readonly Station[], sides: number, colour: PaletteName | ((band: number, side: number) => C), contents = false, wave = 0): THREE.Group {
  const pos: number[] = [];
  const first: number[] = [];
  for (const [r, y, rz = r] of st) {
    first.push(pos.length / 3);
    if (r === 0) pos.push(0, y, 0);
    else
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const w = 1 + (k % 2 ? wave : -wave);
        pos.push(r * w * Math.cos(a), y, -rz * w * Math.sin(a));
      }
  }
  const faces: Face[] = [];
  for (let b = 0; b + 1 < st.length; b++)
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      const [lo, hi] = [first[b]!, first[b + 1]!];
      const i = st[b]![0] === 0 ? [lo, hi + n, hi + k] : st[b + 1]![0] === 0 ? [lo + k, lo + n, hi] : [lo + k, lo + n, hi + n, lo + k, hi + n, hi + k];
      faces.push({ c: typeof colour === 'function' ? colour(b, k) : colour, i });
    }
  return painted(p, pos, faces, contents);
}
/** Triangles of one tone: corner numbers into the points. */
export interface Face { c: C; i: number[] }
/** One skin of `pos` whose faces each have their own tone: one mesh per tone. Smooth over the tone edges, or `flat`: every triangle its own facet. */
export function painted(p: THREE.Object3D, pos: readonly number[], faces: readonly Face[], contents = false, flat = false): THREE.Group {
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  whole.setIndex(faces.flatMap((f) => f.i));
  whole.computeVertexNormals();
  const nor = whole.getAttribute('normal');
  const g = new THREE.Group();
  for (const c of new Set(faces.map((f) => f.c))) {
    const idx = faces.filter((f) => f.c === c).flatMap((f) => f.i);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(idx.flatMap((v) => [pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!]), 3));
    if (flat) geo.computeVertexNormals();
    else geo.setAttribute('normal', new THREE.Float32BufferAttribute(idx.flatMap((v) => [nor.getX(v), nor.getY(v), nor.getZ(v)]), 3));
    put(g, geo, c, 0, 0, 0, contents);
  }
  whole.dispose();
  p.add(g);
  return g;
}
