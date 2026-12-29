// 3D performance: merges static meshes into ONE mesh per material (and shadow flag).
// Lights, flames (kit.flames), instanced meshes and any subtree marked userData.dynamic = true are never merged.
// GH-NEXT LITE MERGE (opt-in, the Grand Hotel's shared rooms): rounded boxes keep their round edge with ONE segment instead of two
// (108 instead of 300 triangles; the bevel is 1-2 screen px), and the shadow is cast by ONE coarse proxy per side (plain boxes, 8-sided
// cylinders, 20-face balls) drawn only into the shadow map (its own layer, seen only by the shadow camera), so the detailed meshes cast none.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flames } from '../kit.ts';
import { ISO_PITCH } from '../core/isoCamera.ts';
import { oneDraw } from './tiles.ts';
import { finishNeeds } from '../models/finish.ts';
import { fitsHouse, houseMaterial, housePattern, houseVertices } from './houseMaterial.ts';
import { hasLean, hiddenIn, keepTriangles, leanLook, leanShadow, type Solid, solidOf } from '../models/leanTwin.ts';

export interface MergeOptions {
  /** Lite merge: one-segment rounding + a coarse shadow proxy (see the header). */
  lite?: boolean;
  /** TOWN 10 DEC: the palette batch alone (plain lit colours share one vertex-colour material), without the lite rounding or shadow proxy. */
  palette?: boolean;
  /**
   * HOTEL 10 DEC: split the batch into square tiles of this many units (by each source mesh's centre), so the camera's frustum culls
   * the off-screen part of a big room (a phone sees about a third of the lobby). Only a batch of CHUNK_MIN_TRIS or more is split
   * (the palette batches: the bulk of the triangles), so small materials cost no extra draw calls. Same picture; the shadow proxy stays one mesh.
   */
  chunk?: number;
  /**
   * HOTEL 13 DEC LEAN (implies lite; the Grand Hotel's public rooms): the same picture with fewer triangles: baked models drop the
   * triangles hidden inside their own solid parts and cast through part-by-part shadow stand-ins (models/leanTwin.ts), and every
   * front-side face that points down more steeply than the fixed camera tilt can ever see (DOWN_CULL_NY) goes.
   */
  lean?: boolean;
  /** CELLAR 13 DEC: a lean batch stays ONE mesh per material (no LEAN_CHUNK tiles): the tavern is small and short of draw calls, not triangles. */
  untiled?: boolean;
  /** DRAW1 22 DEC: every plain solid part (any finish, any steady glow) in ONE batch with the shared house material (houseMaterial.ts). */
  house?: boolean;
  /** DRAW1 22 DEC: with `house`: painted boards, stone and plaster (houseMaterial.ts housePattern). */
  paint?: 'shell' | 'furniture';
}

/** HOTEL 13 DEC kill switch: false = a lean merge is a plain lite merge again (the before / after shots were made with it). */
export const LEAN_ENABLED = true;

/** A front face whose normal points down more than this (y of the unit normal) is never seen: the camera looks down at ISO_PITCH from any yaw. */
export const DOWN_CULL_NY = -Math.cos(ISO_PITCH) - 0.03;

/** HOTEL 10 DEC: the tile size of a chunked room batch (units). */
// OFF (0): measured 10 Dec, the extra draw calls broke the tavern budget test and the lobby triangles did not drop enough; kept for a later try.
export const ROOM_CHUNK = 0;
/**
 * HOTEL 13 DEC: the direction TO the rooms' sun (core/stage.ts SUN_OFFSET { x: -14, y: 24 - centre.y, z: 10 }, the stage's centre.y = 0.6 (main.ts); it moves with
 * its target, never turns). A lean shadow stand-in keeps only its faces turned away from it (hotel/lobbyBudget.test.ts reads stage.ts).
 */
export const LEAN_SUN = new THREE.Vector3(-14, 24 - 0.6, 10).normalize();
/**
 * HOTEL 13 DEC: the tile size (units) of a LEAN batch (the Grand Hotel), whatever ROOM_CHUNK says. Measured (hotel/lobbyBudget.test.ts,
 * worst phone window): 0 = 97k triangles / 95 calls, 4 = 86k / 114, 6 = 89k / 102 (a 3 x 3 grid over the lobby), 8 = 91k / 107.
 * 30 DEC: the tiles share ONE draw (tiles.ts), so small ones are free. Main pass, with the yard's tiles alike: 6 = 58.0k, 4 = 51.0k, 3 = 45.3k, 2 = 43.5k; 87 calls each.
 */
export const LEAN_CHUNK = 2;
/** A merged batch smaller than this many triangles stays one mesh even when chunked. */
export const CHUNK_MIN_TRIS = 4000;
/** The same for a lean batch, whose tiles share one draw. */
export const LEAN_CHUNK_MIN_TRIS = 600;

/** The meshes under root that may be merged. */
export function staticMeshes(root: THREE.Object3D): THREE.Mesh[] {
  const keep = new Set<THREE.Object3D>(flames.map((f) => f.mesh));
  const found: THREE.Mesh[] = [];
  const walk = (o: THREE.Object3D): void => {
    if (o !== root && o.userData.dynamic) return;
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !(o instanceof THREE.SkinnedMesh) && !keep.has(o) && !Array.isArray(o.material)) found.push(o);
    for (const c of o.children) walk(c);
  };
  walk(root);
  return found;
}

type Params = Record<string, number | boolean>;
const liteCache = new Map<string, THREE.BufferGeometry>();
const cached = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = liteCache.get(key);
  if (!g) liteCache.set(key, (g = make()));
  return g;
};

/** The geometry drawn in a lite merge: a two-segment rounded box becomes a one-segment one; anything else stays. Exported for the tests. */
export function liteLook(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = (src as THREE.BufferGeometry & { parameters?: Params }).parameters;
  if (src.type !== 'RoundedBoxGeometry' || !p || (p.segments as number) <= 1) return src;
  const { width: w, height: h, depth: d, radius: r } = p as Record<string, number>;
  return cached(`rb:${w}:${h}:${d}:${r}`, () => new RoundedBoxGeometry(w, h, d, 1, r));
}

/** The coarse stand-in that casts the shadow of `src` (same size and place). Exported for the tests. */
export function shadowShape(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = (src as THREE.BufferGeometry & { parameters?: Params }).parameters as Record<string, number> | undefined;
  if (!p) return src.type === 'BufferGeometry' ? clusterShape(src) : src;
  if (src.type === 'RoundedBoxGeometry' || src.type === 'BoxGeometry') return cached(`b:${p.width}:${p.height}:${p.depth}`, () => new THREE.BoxGeometry(p.width, p.height, p.depth));
  if (src.type === 'CylinderGeometry' && (p.radialSegments! > 8 || p.heightSegments! > 1))
    return cached(`c:${p.radiusTop}:${p.radiusBottom}:${p.height}:${p.openEnded}:${p.thetaStart}:${p.thetaLength}`, () =>
      new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, Math.min(8, p.radialSegments!), 1, Boolean(p.openEnded), p.thetaStart, p.thetaLength),
    );
  if (src.type === 'IcosahedronGeometry' && p.detail! > 0) return cached(`i:${p.radius}`, () => new THREE.IcosahedronGeometry(p.radius, 0));
  return src;
}

/** Grid (units) a baked model's shadow stand-in snaps to: about one shadow-map texel at the medium tier (40 units / 1024). */
export const SHADOW_GRID = 0.04;
const clustered = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

/**
 * VERTEX CLUSTERING for a baked (already merged) model part: every corner snaps to a SHADOW_GRID lattice, triangles that collapse
 * (two corners on one point) and repeats are dropped. Rounded edges and small bevels vanish, the outline stays within one grid step.
 * Position only. Cached per source geometry (model clones share theirs). Exported for the tests.
 */
export function clusterShape(src: THREE.BufferGeometry, grid = SHADOW_GRID): THREE.BufferGeometry {
  const had = grid === SHADOW_GRID ? clustered.get(src) : undefined;
  if (had) return had;
  const pos = src.attributes.position as THREE.BufferAttribute;
  const idx = src.index;
  const n = idx ? idx.count : pos.count;
  const out: number[] = [];
  const seen = new Set<string>();
  const q: number[] = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const keys: string[] = ['', '', ''];
  for (let t = 0; t + 2 < n; t += 3) {
    for (let k = 0; k < 3; k++) {
      const v = idx ? idx.getX(t + k) : t + k;
      const x = Math.round(pos.getX(v) / grid);
      const y = Math.round(pos.getY(v) / grid);
      const z = Math.round(pos.getZ(v) / grid);
      q[k * 3] = x;
      q[k * 3 + 1] = y;
      q[k * 3 + 2] = z;
      keys[k] = `${x},${y},${z}`;
    }
    if (keys[0] === keys[1] || keys[1] === keys[2] || keys[0] === keys[2]) continue;
    // The same triangle with the same winding (rotated start) counts once.
    const r = keys[0]! < keys[1]! && keys[0]! < keys[2]! ? 0 : keys[1]! < keys[2]! ? 1 : 2;
    const key = `${keys[r]}|${keys[(r + 1) % 3]}|${keys[(r + 2) % 3]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (let i = 0; i < 9; i++) out.push(q[i]! * grid);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  if (grid === SHADOW_GRID) clustered.set(src, g);
  return g;
}

/** Only the sun's shadow camera sees this layer (core/stage.ts): a proxy costs nothing in the main pass. */
export const SHADOW_ONLY_LAYER = 1;

/** Writes nothing even if a camera sees the layer. One per face side, so planes keep their two-sided shadow. */
const proxyMats = new Map<THREE.Side, THREE.Material>();
export function proxyMaterial(side: THREE.Side): THREE.Material {
  let m = proxyMats.get(side);
  if (!m) proxyMats.set(side, (m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side })));
  return m;
}

/**
 * PALETTE BATCH (lite): a plain lit colour (MeshStandardMaterial with no map, no glow, not see-through, no shader hook) is drawn by ONE
 * shared vertex-colour material per finish (roughness, metalness, side, flat): the colour moves into the vertices (linear, as three keeps
 * material colours), so the picture is the same and a dozen colours cost one draw call. Null = keep the material. Exported for the tests.
 */
export function paletteFinish(m: THREE.Material): string | null {
  if (m.type !== 'MeshStandardMaterial') return null;
  const s = m as THREE.MeshStandardMaterial;
  if (s.transparent || s.opacity < 1 || s.vertexColors || s.alphaTest > 0 || s.wireframe || s.map || s.emissiveMap || s.normalMap || s.roughnessMap || s.metalnessMap || s.aoMap || s.lightMap || s.alphaMap || s.bumpMap || s.displacementMap || s.envMap) return null;
  if (s.emissive.getHex() !== 0 || s.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile || s.userData.ownTexture) return null;
  return `${s.roughness}:${s.metalness}:${s.side}:${s.flatShading}:${s.fog}:${s.depthWrite}:${s.depthTest}`;
}
const paletteMats = new Map<string, THREE.MeshStandardMaterial>();
function paletteMaterial(finish: string, like: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = paletteMats.get(finish);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: like.roughness, metalness: like.metalness, side: like.side, flatShading: like.flatShading, fog: like.fog });
    paletteMats.set(finish, m);
  }
  return m;
}
function paint(geo: THREE.BufferGeometry, c: THREE.Color): void {
  const n = (geo.attributes.position as THREE.BufferAttribute).count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r;
    a[i * 3 + 1] = c.g;
    a[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
}

/** A copy of `src` placed by `matrix`, non-indexed, with only the attributes in `keep` (uv filled with zeros when kept but missing). */
function placed(src: THREE.BufferGeometry, matrix: THREE.Matrix4, keepUv: boolean, keepColor = false, needs: readonly string[] | null = null): THREE.BufferGeometry {
  const geo = src.index ? src.toNonIndexed() : src.clone();
  for (const name of Object.keys(geo.attributes)) if (name !== 'position' && !(keepColor && name === 'color') && (!keepUv || (name !== 'normal' && (needs ? !needs.includes(name) : name !== 'uv')))) geo.deleteAttribute(name);
  // TROPHIES 9 DEC: a vertex-colour material (softBake pieces: the trophies) keeps its tones; dropping them drew the piece BLACK in rooms.
  // A geometry without colours under such a material gets white, so the batch's attributes always match.
  if (keepColor && !geo.attributes.color) geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array((geo.attributes.position as THREE.BufferAttribute).count * 3).fill(1), 3));
  if (keepUv && !needs && !geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((geo.attributes.position as THREE.BufferAttribute).count * 2), 2));
  geo.applyMatrix4(matrix);
  return geo;
}

/**
 * Adds merged copies of `meshes` (world matrices must be current) to `into`, in into's space. Returns the new meshes (a lite merge's
 * shadow proxies are added to `into` too, marked userData.shadowProxy, but not returned).
 */
export function mergeInto(meshes: readonly THREE.Mesh[], into: THREE.Object3D, opts: MergeOptions = {}): THREE.Mesh[] {
  const lean = opts.lean === true && LEAN_ENABLED;
  const lite = opts.lite === true || lean;
  // A lean room is split into tiles the camera's frustum can drop (a phone sees about a third of the lobby).
  const chunk = opts.untiled ? 0 : opts.chunk || (lean ? LEAN_CHUNK : 0);
  into.updateMatrixWorld(true);
  const inv = into.matrixWorld.clone().invert();
  const normals = new THREE.Matrix3().getNormalMatrix(into.matrixWorld);
  const [ab, ac, nrm] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  // Lean: the loose solid parts of the batch (not baked models: those hide their own insides) hide what lies inside them.
  const solids = lean ? looseSolids(meshes, inv) : [];
  const awayFromSun = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): boolean => {
    nrm.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).applyMatrix3(normals);
    const len = nrm.length();
    return len < 1e-12 || nrm.dot(LEAN_SUN) / len <= 1e-3;
  };
  /** The mesh being placed has a front-side material (only then is a down-facing face never seen). */
  let front = false;
  // Never seen at the fixed tilt (a down-facing front face, world space), or inside another solid of the batch.
  const seen = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3): boolean => {
    nrm.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a)).applyMatrix3(normals);
    const len = nrm.length();
    if (front && len >= 1e-12 && nrm.y / len < DOWN_CULL_NY) return false;
    return !hiddenIn(solids, a, b, c); // each solid knows its own box: a far one says no at once
  };
  const groups = new Map<string, { mat: THREE.Material; cast: boolean; receive: boolean; geos: THREE.BufferGeometry[]; tiles: string[] }>();
  const proxies = new Map<THREE.Side, THREE.BufferGeometry[]>();
  const m = new THREE.Matrix4();
  for (const o of meshes) {
    const src = o.geometry as THREE.BufferGeometry;
    const mat = o.material as THREE.Material;
    m.multiplyMatrices(inv, o.matrixWorld);
    // HOTEL 10 DEC: a baked model carries its one-segment look as geometry.userData.lite (models/common.ts bake).
    const liteSrc = (src.userData.lite as THREE.BufferGeometry | undefined) ?? liteLook(src);
    const leanSrc = lean ? leanLook(src) : null;
    let geo = placed(leanSrc ?? (lite ? liteSrc : src), m, true, (mat as THREE.MeshStandardMaterial).vertexColors === true, finishNeeds(mat));
    front = mat.side === THREE.FrontSide;
    if (lean && m.determinant() > 0 && (front || solids.length > 0)) {
      const kept = keepTriangles(geo, seen);
      if (kept) {
        geo.dispose();
        geo = kept;
      }
    }
    // Lite: the shadow goes to the proxy, so casting and non-casting parts of one material share a batch.
    const cast = o.castShadow && !(lite && !(mat as THREE.MeshStandardMaterial).transparent);
    if (lite && o.castShadow && !(mat as THREE.MeshStandardMaterial).transparent) {
      let list = proxies.get(mat.side);
      if (!list) proxies.set(mat.side, (list = []));
      const part = lean ? leanShadow(src, clusterShape) : undefined;
      if (part !== null) {
        let proxy = placed(part ?? shadowShape(liteSrc), m, false);
        // Lean: a front-side stand-in is drawn into the shadow map by its BACK faces (three's PCF shadow side), so the faces turned to the
        // sun never reach the map: they go (the same map, about half the triangles).
        if (lean && mat.side === THREE.FrontSide && m.determinant() > 0) {
          const kept = keepTriangles(proxy, awayFromSun);
          if (kept) {
            proxy.dispose();
            proxy = kept;
          }
        }
        if ((proxy.attributes.position as THREE.BufferAttribute).count > 0) list.push(proxy);
      }
    }
    const housed = opts.house === true && fitsHouse(mat);
    if (housed) houseVertices(geo, mat, o.receiveShadow, opts.paint ? housePattern(o, opts.paint) : 0);
    const finish = !housed && (lite || opts.palette === true) ? paletteFinish(mat) : null;
    if (finish) paint(geo, (mat as THREE.MeshStandardMaterial).color);
    const drawn = housed ? houseMaterial() : finish ? paletteMaterial(finish, mat as THREE.MeshStandardMaterial) : mat;
    let tile = '';
    if (chunk) {
      if (!src.boundingSphere) src.computeBoundingSphere();
      const c = src.boundingSphere!.center.clone().applyMatrix4(m);
      tile = `:${Math.floor(c.x / chunk)},${Math.floor(c.z / chunk)}`;
    }
    const receive = housed || o.receiveShadow; // a housed part says it in its vertices
    const key = `${drawn.uuid}:${cast}:${receive}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { mat: drawn, cast, receive, geos: [], tiles: [] }));
    g.geos.push(geo);
    g.tiles.push(tile);
  }
  const out: THREE.Mesh[] = [];
  for (const g of groups.values()) {
    // Only a big batch is split into tiles (a small one would cost draw calls and save little).
    const tris = g.geos.reduce((n, x) => n + (x.attributes.position as THREE.BufferAttribute).count / 3, 0);
    const parts = new Map<string, THREE.BufferGeometry[]>();
    const oneCall = lean && !g.mat.transparent; // all tiles in one draw
    g.geos.forEach((x, i) => {
      const t = tris >= (oneCall ? LEAN_CHUNK_MIN_TRIS : CHUNK_MIN_TRIS) ? g.tiles[i]! : '';
      let list = parts.get(t);
      if (!list) parts.set(t, (list = []));
      list.push(x);
    });
    const pieces = [...parts.values()].map((geos) => mergeGeometries(geos, false)).filter((x) => x !== null);
    for (const mesh of oneCall && pieces.length > 1 ? [oneDraw(pieces, g.mat)] : pieces.map((x) => new THREE.Mesh(x, g.mat))) {
      mesh.castShadow = g.cast && !(g.mat as THREE.MeshStandardMaterial).transparent;
      mesh.receiveShadow = g.receive;
      into.add(mesh);
      out.push(mesh);
    }
    for (const x of g.geos) x.dispose();
  }
  for (const [side, geos] of proxies) {
    if (!geos.length) continue; // everything here lies flat or is trim: no shadow
    const merged = mergeGeometries(geos, false);
    for (const x of geos) x.dispose();
    if (!merged) continue;
    const proxy = new THREE.Mesh(merged, proxyMaterial(side));
    proxy.castShadow = true;
    proxy.receiveShadow = false;
    proxy.userData.shadowProxy = true;
    proxy.layers.set(SHADOW_ONLY_LAYER);
    proxy.raycast = () => {};
    into.add(proxy);
  }
  return out;
}

/** HOTEL 13 DEC lean: the loose (not baked) convex opaque parts of a batch, in the batch's space. */
function looseSolids(meshes: readonly THREE.Mesh[], inv: THREE.Matrix4): Solid[] {
  const out: Solid[] = [];
  const m = new THREE.Matrix4();
  for (const o of meshes) {
    const g = o.geometry as THREE.BufferGeometry;
    if (hasLean(g)) continue;
    m.multiplyMatrices(inv, o.matrixWorld);
    const solid = solidOf(g, m, o.material as THREE.Material);
    if (solid) out.push(solid);
  }
  return out;
}

/** Merges root's static meshes in place (the originals leave the scene). Returns the draw calls saved. */
export function mergeStatic(root: THREE.Object3D, opts: MergeOptions = {}): number {
  root.updateMatrixWorld(true);
  const found = staticMeshes(root);
  const made = mergeInto(found, root, opts);
  for (const o of found) o.removeFromParent();
  return found.length - made.length;
}
