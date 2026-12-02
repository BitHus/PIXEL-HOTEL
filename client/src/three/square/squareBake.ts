// CASTLE SQUARE draw-call saver: bakes a group of kit-built meshes (box / cyl / ball with palette materials, furniture models) into ONE
// vertex-coloured geometry (the tavernFront3d.ts pattern), plus one geometry of the glowing parts (lantern glass, embers). Textures are
// dropped: each face keeps its material's colour. No rules here.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface Baked {
  solid: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
}

const tmp = new THREE.Color();

function colourOf(m: THREE.Material | undefined): { c: THREE.Color; glow: boolean } {
  const s = m as THREE.MeshStandardMaterial | undefined;
  const glow = !!s?.emissive && s.emissiveIntensity > 0.2 && (s.emissive.r + s.emissive.g + s.emissive.b) > 0.05;
  if (glow) return { c: tmp.copy(s!.emissive).multiplyScalar(Math.min(1.6, 0.6 + s!.emissiveIntensity * 0.5)), glow };
  const col = (s as { color?: THREE.Color } | undefined)?.color;
  return { c: tmp.copy(col ?? new THREE.Color(1, 1, 1)), glow: false };
}

/** One part: the mesh geometry in `root` space, non-indexed, with position, normal and colour only. */
function part(mesh: THREE.Mesh, toRoot: THREE.Matrix4, group: { start: number; count: number; materialIndex?: number } | null): { geo: THREE.BufferGeometry; glow: boolean } | null {
  const src = mesh.geometry as THREE.BufferGeometry;
  let geo = src.index ? src.toNonIndexed() : src.clone();
  if (group) {
    const pos = geo.getAttribute('position');
    const nor = geo.getAttribute('normal');
    const start = group.start;
    const end = Math.min(pos.count, group.start + group.count);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute((pos.array as Float32Array).slice(start * 3, end * 3), 3));
    if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute((nor.array as Float32Array).slice(start * 3, end * 3), 3));
    geo.dispose();
    geo = g;
  }
  for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  geo.applyMatrix4(toRoot);
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const { c, glow } = colourOf(mats[group?.materialIndex ?? 0]);
  const n = geo.getAttribute('position').count;
  if (n === 0) return null;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return { geo, glow };
}

/** Bakes every visible mesh under `root` (instanced meshes are skipped) into geometries in root's local space. */
export function bake(root: THREE.Object3D): Baked {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const solid: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  root.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    const groups = Array.isArray(o.material) && (o.geometry as THREE.BufferGeometry).groups.length > 0 ? (o.geometry as THREE.BufferGeometry).groups : [null];
    for (const g of groups) {
      const p = part(o, m, g);
      if (p) (p.glow ? glow : solid).push(p.geo);
    }
  });
  const join = (list: THREE.BufferGeometry[]): THREE.BufferGeometry | null => {
    if (list.length === 0) return null;
    const out = mergeGeometries(list, false);
    for (const g of list) g.dispose();
    return out;
  };
  return { solid: join(solid), glow: join(glow) };
}

/** The one solid material of the square (vertex colours, soft) and the one glow material (unlit). */
export const bakedSolid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
export const bakedGlow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

/** Frees the geometry of a template group after baking (shared kit materials stay; furniture models share cached geometry: kept). */
export function freeTemplate(root: THREE.Object3D): void {
  const walk = (o: THREE.Object3D): void => {
    if (o.userData.typeId) return;
    if (o instanceof THREE.Mesh) o.geometry.dispose();
    for (const c of o.children) walk(c);
  };
  walk(root);
}
