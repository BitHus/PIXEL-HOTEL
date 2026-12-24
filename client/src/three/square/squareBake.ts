// CASTLE SQUARE draw-call saver: bakes a group of kit-built meshes (box / cyl / ball with palette materials, furniture models) into ONE
// vertex-coloured geometry (the tavernFront3d.ts pattern), plus one geometry of the glowing parts (lantern glass, embers). Textures are
// dropped: each face keeps its material's colour. No rules here.
import * as THREE from 'three';
import { natureMaterial, patternOfColour } from '../nature/paint3d.ts';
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

/** F7b triangle budget: a soft-edged RoundedBoxGeometry (108 to 300 triangles) bakes as a plain box (12): the bevel is under 0.05 cell and
 *  the baked square has no texture to show it. */
function lowPoly(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (g.type === 'RoundedBoxGeometry') {
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox!;
    const size = b.getSize(new THREE.Vector3());
    const c = b.getCenter(new THREE.Vector3());
    return new THREE.BoxGeometry(size.x, size.y, size.z).translate(c.x, c.y, c.z);
  }
  // Small round props (pigeons, fruit, berries, pebbles, small barrels) read the same with fewer facets: an 8-face gem for a 20-face ball, 6 sides for a thin cylinder.
  if (g.type === 'IcosahedronGeometry') {
    const p = (g as unknown as { parameters: unknown }).parameters as { radius: number; detail: number };
    if (p.detail === 0 && p.radius < 0.12) return new THREE.OctahedronGeometry(p.radius, 0);
  }
  if (g.type === 'CylinderGeometry') {
    const p = (g as unknown as { parameters: unknown }).parameters as { radiusTop: number; radiusBottom: number; height: number; radialSegments: number; openEnded?: boolean };
    if (Math.max(p.radiusTop, p.radiusBottom) < 0.15 && p.radialSegments > 5) return new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 5, 1, p.openEnded);
    if (Math.max(p.radiusTop, p.radiusBottom) < 0.3 && p.radialSegments > 6) return new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 6, 1, p.openEnded); // a hoop stays open (24 Dec: it came back with two lids)
  }
  return g;
}

/**
 * MIDWINTER BUDGET 19 DEC: faces a template mesh says are never seen (mesh.userData.bakeHide): 'down' = faces looking straight down (the
 * camera is always above them: the underside of a thin garland piece or a snow cap), 'flat' = straight down AND straight up (a garland
 * bulb, its top flush under the rope). Only for small pieces whose shadow does not need them (squareFestival3d.ts marks them).
 */
export type BakeHide = 'down' | 'flat';

/** Marks a template mesh (and everything under it) so the bake drops its never-seen faces. Returns the object for chaining. */
export function bakeHide<T extends THREE.Object3D>(o: T, hide: BakeHide): T {
  // A piece already marked 'flat' keeps the stronger mark when its whole group is marked.
  o.traverse((c) => void (c.userData.bakeHide = c.userData.bakeHide === 'flat' ? 'flat' : hide));
  return o;
}

/** F7b: triangles that face down and lie on the ground (y 0) are never seen (the floor is above them): dropped from the baked geometry.
 *  MIDWINTER BUDGET 19 DEC: plus the faces `hide` names (any height). */
function dropGroundFaces(g: THREE.BufferGeometry, hide?: BakeHide): THREE.BufferGeometry {
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const keep: number[] = [];
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const onGround = pos.getY(i) < 0.01 && pos.getY(i + 1) < 0.01 && pos.getY(i + 2) < 0.01;
    const ny = nor.getY(i);
    const hidden = (hide !== undefined && ny < -0.9) || (hide === 'flat' && ny > 0.9);
    if (!(onGround && ny < -0.9) && !hidden) keep.push(i, i + 1, i + 2);
  }
  if (keep.length === pos.count) return g;
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name);
    const arr = new Float32Array(keep.length * a.itemSize);
    keep.forEach((v, k) => { for (let c = 0; c < a.itemSize; c++) arr[k * a.itemSize + c] = a.array[v * a.itemSize + c]!; });
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  g.dispose();
  return out;
}

/** One part: the mesh geometry in `root` space, non-indexed, with position, normal and colour only. */
function part(mesh: THREE.Mesh, toRoot: THREE.Matrix4, group: { start: number; count: number; materialIndex?: number } | null): { geo: THREE.BufferGeometry; glow: boolean } | null {
  const src = lowPoly(mesh.geometry as THREE.BufferGeometry);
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
  // A soft-baked model (models/softBake.ts) brings its own vertex colours: they are kept (times the material colour, white there).
  const own = !group && geo.getAttribute('color')?.itemSize === 3;
  // The leaf kit's crowns and bark lie in its atlas (nature/foliage.ts leafTexture): their uv stays; every other texture is dropped.
  const leafy = own && mesh.userData.leafUv === true;
  for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal' && !(own && name === 'color') && !(leafy && name === 'uv')) geo.deleteAttribute(name);
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  geo.applyMatrix4(toRoot);
  geo = dropGroundFaces(geo, mesh.userData.bakeHide as BakeHide | undefined);
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const { c, glow } = colourOf(mats[group?.materialIndex ?? 0]);
  const n = geo.getAttribute('position').count;
  if (n === 0) return null;
  const a = new Float32Array(n * 3);
  const src0 = own ? geo.getAttribute('color') : null;
  for (let i = 0; i < n; i++) a.set(src0 ? [c.r * src0.getX(i), c.g * src0.getY(i), c.b * src0.getZ(i)] : [c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  // VILLAGE 22 DEC: which painted pattern lies on it (nature/paint3d.ts): the mesh says so, else a brown is planks and a grey is stone.
  if (!glow) geo.setAttribute('pat', new THREE.BufferAttribute(new Float32Array(n).fill((mesh.userData.pat as number | undefined) ?? (own ? 0 : patternOfColour(c))), 1));
  return { geo, glow };
}

/** One baked part: its geometry in root space and the middle of its bounding box on the ground (x, z). */
export interface BakedPart {
  geo: THREE.BufferGeometry;
  cx: number;
  cz: number;
  /** Its longest side on the ground (cells): a long piece (a wall, the canal bed) would blow up the bounds of the town part it lands in. */
  span?: number;
}

/** Merges baked geometries into one (null when the list is empty) and frees the pieces. */
export function joinBaked(list: readonly THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (list.length === 0) return null;
  // A piece built without a pattern (the land, the ring) is plain where it joins painted ones.
  if (list.some((g) => g.getAttribute('pat'))) for (const g of list) if (!g.getAttribute('pat')) g.setAttribute('pat', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
  // The same for the leaf atlas: plain white (its corner) where a piece has no place in it.
  if (list.some((g) => g.getAttribute('uv'))) for (const g of list) if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
  const out = mergeGeometries([...list], false);
  for (const g of list) g.dispose();
  return out;
}

/** TM3: like bake(), but the solid parts come back one by one with their ground middle, so the caller can sort them into several meshes
 * (the town's quadrants, squareQuadrants.ts). The glow parts are merged as before. */
export function bakeParts(root: THREE.Object3D): { solid: BakedPart[]; glow: THREE.BufferGeometry | null } {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const solid: BakedPart[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const bb = new THREE.Box3();
  root.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    const groups = Array.isArray(o.material) && (o.geometry as THREE.BufferGeometry).groups.length > 0 ? (o.geometry as THREE.BufferGeometry).groups : [null];
    for (const g of groups) {
      const p = part(o, m, g);
      if (!p) continue;
      if (p.glow) glow.push(p.geo);
      else {
        bb.setFromBufferAttribute(p.geo.getAttribute('position') as THREE.BufferAttribute);
        solid.push({ geo: p.geo, cx: (bb.min.x + bb.max.x) / 2, cz: (bb.min.z + bb.max.z) / 2, span: Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) });
      }
    }
  });
  return { solid, glow: joinBaked(glow) };
}

/** Bakes every visible mesh under `root` (instanced meshes are skipped) into geometries in root's local space. */
export function bake(root: THREE.Object3D): Baked {
  const b = bakeParts(root);
  return { solid: joinBaked(b.solid.map((p) => p.geo)), glow: b.glow };
}

/** The one solid material of the square (vertex colours, soft) and the one glow material (unlit). */
export const bakedSolid = natureMaterial();
// The undersides are dropped by the bake (bakeHide), so the tops cast the shadow too.
bakedSolid.shadowSide = THREE.DoubleSide;
/** The same for what stands on the castle side (north): it sinks to a low wall while the camera looks from behind it. */
export const bakedNorth = natureMaterial({ cut: true });
/** Plain vertex colours, no paint: for baked pieces that move or turn (the mill wheel, the falls), where a world-laid pattern would swim. */
export const bakedPlain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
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
