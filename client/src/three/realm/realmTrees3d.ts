// REALM TREES in 3D (WG2, docs/PLAN-WORLD-GAMEPLAY.md; art: models/trees.ts, rules: shared/src/realm/trees.ts). The trees the GameAPI
// reports (getRealmTrees: wild ones from the seed + planted ones, every stage) are drawn as ONE InstancedMesh per look (kind, stage,
// fruit) with the ONE shared tree material, so the draw calls = the looks in view. Only trees in column chunks inside the camera's view
// (REALM_CHUNK, padded for the canopies) are instanced; the list is rebuilt when the trees or the chunks in view change. The crown sways
// in the shader (TREE_SWAY, amp 0 for reduced motion). A chop jiggles the tree (JIGGLE_MS) and bursts its leaves; a felled tree falls
// over FALL_MS (a one-instance mesh, the same shader) while the stump the rules left shows under it. A tap or hold on a tree with the
// empty hand (the axe hand) chops through the realm's act (GameAPI realmChop), repeating at the axe's beat while held. The trunk cells
// go onto the client grid (shared walk.ts setRealmTrunks) so the stick and the tap-walk go round them. Nothing here decides a rule.
import * as THREE from 'three';
import {
  AXE_COOLDOWN_MS,
  isBlockId,
  REALM_CHUNK,
  realmKey,
  realmLandmarks,
  SHOWPIECES_ON_OWN_LAND,
  parseRealmKey,
  setRealmTrunks,
  withEntrances,
  type BlockResult,
  type Face,
  type GameAPI,
  type RealmCell,
  type RealmGrid,
  type RealmResult,
  type RealmTreeView,
} from '@pixel-hotel/shared';
import type { Screen } from '../core/input.ts';
import { hex } from '../kit.ts';
import { TREE_SWAY, treeGeometry, treeLeafColors, treeLook, treeMaterial, treeMatrix, treeVariation, type TreeArtKind, type TreeFruit, type TreeStage, type TreeVariation } from '../models/trees.ts';
import type { RealmFx } from './realmFx.ts';

/** A held chop repeats at the axe's beat (the rule's chopCooldownOf refuses anything faster, quietly). */
export const CHOP_REPEAT_MS = AXE_COOLDOWN_MS + 10;
/** A chop hit shakes the tree this long. */
export const JIGGLE_MS = 150;
/** A felled tree falls over this long. */
export const FALL_MS = 600;
/** The trees are read again this often (stumps regrow, saplings grow up: stages change by time). */
const RESYNC_MS = 4000;
/** The chunks in view are checked this often (ms). */
const VIEW_EVERY_MS = 150;
/** Blocks added round a chunk's box for the view test (a canopy hangs over the chunk border; a fall reaches further). */
const VIEW_PAD = 4;
/** The axe stays in the hand this long after the last swing. */
const AXE_HOLD_MS = 1500;
/** The art's crown sway at rest (models/trees.ts default). */
const SWAY_AMP = 0.04;

export interface TreeLookKey {
  kind: TreeArtKind;
  stage: TreeStage;
  fruit: TreeFruit;
}

export const lookKeyOf = (l: TreeLookKey): string => `${l.kind}:${l.stage}:${l.fruit}`;
export const treeChunkOf = (t: RealmCell): { cx: number; cz: number } => ({ cx: Math.floor(t.x / REALM_CHUNK), cz: Math.floor(t.z / REALM_CHUNK) });
export const chunkKey = (cx: number, cz: number): string => `${cx},${cz}`;

/** The trees in visible chunks, grouped by look (one InstancedMesh each). Pure. */
export function treesByLook(trees: readonly RealmTreeView[], visible: (cx: number, cz: number) => boolean): Map<string, { look: TreeLookKey; trees: RealmTreeView[] }> {
  const out = new Map<string, { look: TreeLookKey; trees: RealmTreeView[] }>();
  for (const t of trees) {
    const c = treeChunkOf(t);
    if (!visible(c.cx, c.cz)) continue;
    const look = treeLook(t);
    const k = lookKeyOf(look);
    const g = out.get(k);
    if (g) g.trees.push(t);
    else out.set(k, { look, trees: [t] });
  }
  return out;
}

/** The trunk cells of these trees ("x,y,z", 1..blocksUp above the host): solid for the walk (shared setRealmTrunks). Pure. */
export function trunkCellsOf(trees: readonly RealmTreeView[]): Set<string> {
  const out = new Set<string>();
  for (const t of trees) for (let k = 1; k <= t.blocksUp; k++) out.add(realmKey({ x: t.x, y: t.y + k, z: t.z }));
  return out;
}

/** G2-1: blocks added round every tree's own box (the crown's sway and lean, a jiggle). */
export const VIEW_CULL_PAD = 0.75;

/**
 * G2-1: per column chunk ("cx,cz") the world box of its trees: the union of each tree's box (its crown radius and height from the look's
 * geometry x the variation's scale, from the host's top) grown by `pad`. Pure.
 */
export function treeChunkBoxes(trees: readonly RealmTreeView[], pad: number): Map<string, THREE.Box3> {
  const out = new Map<string, THREE.Box3>();
  for (const t of trees) {
    const c = treeChunkOf(t);
    const k = chunkKey(c.cx, c.cz);
    let b = out.get(k);
    if (!b) {
      b = new THREE.Box3();
      out.set(k, b);
    }
    const look = treeLook(t);
    const geo = treeGeometry(look.kind, look.stage, look.fruit);
    const s = treeVariation(t.x, t.z).scale;
    const r = (geo.userData.radius as number) * s + pad;
    const hgt = (geo.userData.height as number) * s + pad;
    b.expandByPoint(tmpV.set(t.x + 0.5 - r, t.y + 1 - pad, t.z + 0.5 - r));
    b.expandByPoint(tmpV.set(t.x + 0.5 + r, t.y + 1 + hgt, t.z + 0.5 + r));
  }
  return out;
}

/** What the view must redraw when it changes: each tree's host, kind and stage. Pure. */
export const treeSignature = (trees: readonly RealmTreeView[]): string => trees.map((t) => `${t.key}:${t.kind}:${t.stage}`).join('|');

/** The fall: slow at first, then faster (a tree tipping over), 0..1. */
export const fallEase = (k: number): number => {
  const c = Math.max(0, Math.min(1, k));
  return c * c;
};

/** The jiggle's extra lean at share k (0..1) of JIGGLE_MS: a damped wobble, 0 at both ends. */
export const jiggleLean = (k: number): number => (k <= 0 || k >= 1 ? 0 : Math.sin(k * Math.PI * 3) * 0.07 * (1 - k));

const fallQ = new THREE.Quaternion();
const fallAxis = new THREE.Vector3();
const fallM = new THREE.Matrix4();

/**
 * The matrix of a falling tree: its standing look (treeMatrix at the origin) tipped over its foot toward (dx, dz) by fallEase-d
 * share `k` of a quarter turn, then moved onto the host's top (x, y, z). The yaw of the look never changes during the fall.
 */
export function fallMatrix(x: number, y: number, z: number, v: TreeVariation, dx: number, dz: number, k: number, out: THREE.Matrix4): THREE.Matrix4 {
  const len = Math.hypot(dx, dz) || 1;
  fallAxis.set(dz / len, 0, -dx / len); // up x d: a positive turn about it tips the top toward d
  fallQ.setFromAxisAngle(fallAxis, fallEase(k) * (Math.PI / 2) * 0.96);
  treeMatrix(0, 0, 0, v, fallM, 0);
  return out.makeRotationFromQuaternion(fallQ).multiply(fallM).setPosition(x, y, z);
}

/** G2-2: the column "x,z" of the island's old giant oak = the hollow oak landmark's tree (gen 2; null = none). Pure. */
export function giantTreeKey(g: Pick<RealmGrid, 'gen' | 'seed'>): string | null {
  const s = realmLandmarks(g.gen, g.seed).find((l) => l.def.spot === 'hollow_oak');
  return s ? `${s.plot.x0},${s.plot.z0}` : null;
}

/** G2-2: is this tree the giant (a WILD tree on the giant's column)? */
export const isGiantAt = (t: Pick<RealmTreeView, 'x' | 'z'> & { wild?: boolean }, col: string | null): boolean => col !== null && t.wild !== false && `${t.x},${t.z}` === col;

/** G2-2: the trees with the giant flag on the giant (the art reads it in treeLook). Pure. */
export function markGiant<T extends RealmTreeView>(trees: readonly T[], col: string | null): (T & { giant?: boolean })[] {
  return col === null ? [...trees] : trees.map((t) => (isGiantAt(t, col) ? { ...t, giant: true } : t));
}

/** The empty hand is the axe hand (an axe tool id, if one comes, too). */
export const choppingTool = (tool: string | null): boolean => tool === null || /(^|_)axe$/.test(tool);

/** The leaf colours of a kind as burst chips (linear rgb). */
function leafRgb(kind: TreeArtKind): [number, number, number][] {
  return treeLeafColors(kind).map((n) => {
    const c = new THREE.Color(hex(n));
    return [c.r, c.g, c.b];
  });
}

const tmpBox = new THREE.Box3();
const tmpSphere = new THREE.Sphere();
const tmpV = new THREE.Vector3();

/**
 * The nearest tree a ray hits (a trunk box from the host's top, then the crown as a sphere; sizes from the geometry, times the
 * variation's scale), with its distance along the ray. Pure on its inputs.
 */
export function treeRayHit(ray: THREE.Ray, trees: readonly RealmTreeView[]): { tree: RealmTreeView; t: number } | null {
  let best: { tree: RealmTreeView; t: number } | null = null;
  for (const tr of trees) {
    const look = treeLook(tr);
    const g = treeGeometry(look.kind, look.stage, look.fruit);
    const s = treeVariation(tr.x, tr.z).scale;
    const h = (g.userData.height as number) * s;
    const r = (g.userData.radius as number) * s;
    const base = tr.y + 1;
    let t = Infinity;
    tmpBox.min.set(tr.x + 0.15, base, tr.z + 0.15);
    tmpBox.max.set(tr.x + 0.85, base + Math.max(0.4, h * 0.6), tr.z + 0.85);
    if (ray.intersectBox(tmpBox, tmpV)) t = Math.min(t, tmpV.distanceTo(ray.origin));
    if (h > 1) {
      tmpSphere.center.set(tr.x + 0.5, base + h * 0.62, tr.z + 0.5);
      tmpSphere.radius = Math.min(r, h * 0.5) * 0.85;
      if (ray.intersectSphere(tmpSphere, tmpV)) t = Math.min(t, tmpV.distanceTo(ray.origin));
    }
    if (t < (best?.t ?? Infinity)) best = { tree: tr, t };
  }
  return best;
}

/** TESTER 20 DEC B #5: a tree between the camera and a crop near the avatar is drawn see-through this much (look only). */
export const SEE_THROUGH_OPACITY = 0.28;
/** The crop point counts as covered only when the tree is hit this far (units) before it (the crop's own leaves never count). */
const COVER_MARGIN = 0.3;

/**
 * TESTER 20 DEC B #5 (a ripe crop hid behind a tree): the keys of the trees whose trunk or crown lies between the camera and any of
 * `points` (world units). Pure on its inputs.
 */
export function treesCovering(cam: THREE.Vector3, points: readonly { x: number; y: number; z: number }[], trees: readonly RealmTreeView[]): Set<string> {
  const out = new Set<string>();
  if (points.length === 0 || trees.length === 0) return out;
  const r = new THREE.Ray();
  const to = new THREE.Vector3();
  for (const p of points) {
    to.set(p.x, p.y, p.z).sub(cam);
    const dist = to.length();
    if (dist < 1e-3) continue;
    r.set(cam, to.divideScalar(dist));
    for (const tr of trees) {
      if (out.has(tr.key)) continue;
      // A cheap skip: a tree farther along the ray than the point (or behind the camera) can never cover it.
      const along = (tr.x + 0.5 - cam.x) * r.direction.x + (tr.y + 1 - cam.y) * r.direction.y + (tr.z + 0.5 - cam.z) * r.direction.z;
      if (along < -4 || along > dist + 4) continue;
      const hit = treeRayHit(r, [tr]);
      if (hit && hit.t < dist - COVER_MARGIN) out.add(tr.key);
    }
  }
  return out;
}

/** TESTER 20 DEC B #5: crops this near the avatar (blocks, flat distance) are kept seen; at most CROPS_SEEN_MAX, the nearest first. */
export const CROPS_SEEN_RADIUS = 8;
const CROPS_SEEN_MAX = 24;

/** The middle of each plant (world units) within CROPS_SEEN_RADIUS of the avatar's cell, the nearest first. Pure. */
export function cropsNear(plants: Readonly<Record<string, unknown>>, at: RealmCell | null): { x: number; y: number; z: number }[] {
  if (!at) return [];
  const out: { x: number; y: number; z: number; d: number }[] = [];
  for (const k of Object.keys(plants)) {
    const c = parseRealmKey(k);
    if (!c) continue;
    const d = Math.hypot(c.x - at.x, c.z - at.z);
    if (d <= CROPS_SEEN_RADIUS) out.push({ x: c.x + 0.5, y: c.y + 1.3, z: c.z + 0.5, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, CROPS_SEEN_MAX).map(({ x, y, z }) => ({ x, y, z }));
}

export interface RealmTrees3dHooks {
  api: GameAPI;
  scene: THREE.Scene;
  camera(): THREE.Camera;
  grid(): RealmGrid | null;
  fx(): RealmFx | null;
  /** The hotbar tool (null = the empty hand). */
  tool(): string | null;
  /** A pond line is out: a press is the reel's, never a chop. */
  fishing(): boolean;
  /** The realm's act('chop'): GameAPI realmChop, walks closer on 'walk', draws the answer (it calls result()). */
  chop(host: RealmCell, quiet: boolean): Promise<RealmResult | null>;
  busy(): boolean;
  /** The avatar is walking (a held chop waits: it walked to a tree out of reach). */
  walking?(): boolean;
  toast(text: string): void;
  /** B5 block voices (audio3d.block). */
  block(kind: BlockResult['kind'], info: { id: string; progress?: number }): void;
  /** The avatar faces the tree and swings. */
  swing(x: number, z: number): void;
  /** The axe in the hand (true) or put away. */
  holdAxe(on: boolean): void;
  /** prefers-reduced-motion: no sway, no jiggle, no fall (the stump at once). */
  reducedMotion(): boolean;
  /** G2-1: the realm's shared view test (realmCull.ts RealmView.needs); absent = the old frustum-only chunk test. */
  view?(): ((box: THREE.Box3, casts: boolean) => boolean) | null;
  /** TESTER 20 DEC B #5: the crop points (world units) that must stay seen; a tree in front of one is drawn see-through. Optional. */
  keepSeen?(): readonly { x: number; y: number; z: number }[];
}

interface Placed {
  mesh: THREE.InstancedMesh;
  index: number;
  tree: RealmTreeView;
  v: TreeVariation;
}

interface Fall {
  mesh: THREE.InstancedMesh;
  tree: RealmTreeView;
  v: TreeVariation;
  /** The fall direction (world x / z). */
  dx: number;
  dz: number;
  start: number;
}

const mat4 = new THREE.Matrix4();

export function createRealmTrees3d(h: RealmTrees3dHooks) {
  const group = new THREE.Group();
  group.name = 'realmTrees';
  h.scene.add(group);
  const meshes = new Map<string, THREE.InstancedMesh>();
  // TESTER 20 DEC B #5: the see-through trees (in front of a crop near the avatar), one InstancedMesh per look with a faded copy of the
  // shared tree material (same sway shader). They are left out of the solid meshes and out of the tap test.
  const fadedMeshes = new Map<string, THREE.InstancedMesh>();
  let faded = new Set<string>();
  let fadedSig = '';
  let fadedMat: THREE.MeshStandardMaterial | null = null;
  const placed = new Map<string, Placed>();
  const jiggles = new Map<string, number>();
  const falls: Fall[] = [];
  const frustum = new THREE.Frustum();
  const box = new THREE.Box3();
  const ray = new THREE.Raycaster();
  let trees: RealmTreeView[] = [];
  let sig = '';
  let viewSig = '';
  let trunkGrid: RealmGrid | null = null;
  let lastSync = -Infinity;
  let lastView = -Infinity;
  let syncing = false;
  let held: { host: RealmCell; at: number } | null = null;
  let axeUntil = 0;
  let axeOn = false;
  /** G2-2: the island's old giant oak (the hollow oak landmark's tree), drawn with the giant art. */
  let giantKey: string | null = null;
  let giantGrid: RealmGrid | null = null;

  function meshFor(key: string, look: TreeLookKey, n: number): THREE.InstancedMesh {
    let m = meshes.get(key);
    if (m && m.instanceMatrix.count >= n) return m;
    if (m) {
      group.remove(m);
      m.dispose(); // the instance buffers only: the geometry and the material are shared (never disposed)
    }
    let cap = 8;
    while (cap < n) cap *= 2;
    m = new THREE.InstancedMesh(treeGeometry(look.kind, look.stage, look.fruit), treeMaterial(), cap);
    m.name = `trees:${key}`;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false; // the chunks in view are chosen here; the instance bounds would go stale
    m.count = 0;
    meshes.set(key, m);
    group.add(m);
    return m;
  }

  function fadedMaterial(): THREE.MeshStandardMaterial {
    if (fadedMat) return fadedMat;
    const base = treeMaterial();
    const m = base.clone();
    m.onBeforeCompile = base.onBeforeCompile; // the sway (clone() does not carry it)
    m.customProgramCacheKey = () => 'tree-sway-faded-1';
    m.transparent = true;
    m.opacity = SEE_THROUGH_OPACITY;
    m.depthWrite = false;
    fadedMat = m;
    return m;
  }

  function fadedMeshFor(key: string, look: TreeLookKey, n: number): THREE.InstancedMesh {
    let m = fadedMeshes.get(key);
    if (m && m.instanceMatrix.count >= n) return m;
    if (m) {
      group.remove(m);
      m.dispose();
    }
    let cap = 4;
    while (cap < n) cap *= 2;
    m = new THREE.InstancedMesh(treeGeometry(look.kind, look.stage, look.fruit), fadedMaterial(), cap);
    m.name = `treesFaded:${key}`;
    m.castShadow = true; // the shadow stays: only the look of the tree in front changes
    m.frustumCulled = false;
    m.renderOrder = 2;
    m.count = 0;
    fadedMeshes.set(key, m);
    group.add(m);
    return m;
  }

  function matrixOf(p: { tree: RealmTreeView; v: TreeVariation }, out: THREE.Matrix4, extra = 0, fall = 0): THREE.Matrix4 {
    const v = extra === 0 ? p.v : { ...p.v, lean: p.v.lean + extra };
    return treeMatrix(p.tree.x + 0.5, p.tree.y + 1, p.tree.z + 0.5, v, out, fall);
  }

  /** The chunks inside the camera's view (padded boxes), as a sorted key string; `visible` answers per chunk. */
  function chunksInView(): { key: string; visible: (cx: number, cz: number) => boolean } {
    const seen = new Set<string>();
    const needs = h.view?.();
    if (needs) {
      // G2-1: the realm's shared view test (frustum + fog distance + the sun shadow sweep) on each chunk's TREE box (real heights).
      for (const [k, b] of treeChunkBoxes(trees, VIEW_CULL_PAD)) if (needs(b, true)) seen.add(k);
      return { key: [...seen].sort().join(';'), visible: (cx, cz) => seen.has(chunkKey(cx, cz)) };
    }
    const g = h.grid();
    const cam = h.camera();
    cam.updateMatrixWorld();
    frustum.setFromProjectionMatrix(mat4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const top = (g?.h ?? 32) + 6;
    for (const t of trees) {
      const c = treeChunkOf(t);
      const k = chunkKey(c.cx, c.cz);
      if (seen.has(k)) continue;
      box.min.set(c.cx * REALM_CHUNK - VIEW_PAD, 0, c.cz * REALM_CHUNK - VIEW_PAD);
      box.max.set((c.cx + 1) * REALM_CHUNK + VIEW_PAD, top, (c.cz + 1) * REALM_CHUNK + VIEW_PAD);
      if (frustum.intersectsBox(box)) seen.add(k);
    }
    return { key: [...seen].sort().join(';'), visible: (cx, cz) => seen.has(chunkKey(cx, cz)) };
  }

  /** Puts the trees of the chunks in view into their look's InstancedMesh (count = trees of that look; no trees = hidden). */
  function rebuild(visible: (cx: number, cz: number) => boolean): void {
    placed.clear();
    const groups = treesByLook(trees, visible);
    // TESTER 20 DEC B #5: the see-through ones go into their own meshes.
    if (faded.size > 0) for (const g of groups.values()) g.trees = g.trees.filter((t) => !faded.has(t.key));
    const fadedGroups = faded.size > 0 ? treesByLook(trees.filter((t) => faded.has(t.key)), visible) : new Map<string, { look: TreeLookKey; trees: RealmTreeView[] }>();
    for (const [key, m] of fadedMeshes) if (!fadedGroups.has(key)) {
      m.count = 0;
      m.visible = false;
    }
    for (const [key, { look, trees: list }] of fadedGroups) {
      const m = fadedMeshFor(key, look, list.length);
      list.forEach((tree, i) => {
        const v = treeVariation(tree.x, tree.z);
        m.setMatrixAt(i, matrixOf({ tree, v }, mat4));
        m.setColorAt(i, v.tint);
      });
      m.count = list.length;
      m.visible = list.length > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    for (const [key, m] of meshes) if (!groups.has(key)) {
      m.count = 0;
      m.visible = false;
    }
    for (const [key, { look, trees: list }] of groups) {
      const m = meshFor(key, look, list.length);
      list.forEach((tree, i) => {
        const v = treeVariation(tree.x, tree.z);
        const p = { mesh: m, index: i, tree, v };
        m.setMatrixAt(i, matrixOf(p, mat4));
        m.setColorAt(i, v.tint);
        placed.set(tree.key, p);
      });
      m.count = list.length;
      m.visible = list.length > 0;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  /** The trunks onto the current client grid (a new grid after a re-entry gets them too). */
  function setTrunks(): void {
    const g = h.grid();
    if (!g) return;
    setRealmTrunks(g, withEntrances(trunkCellsOf(trees), g)); // the garden fence too
    trunkGrid = g;
  }

  /** Reads the trees from the GameAPI; redraws only when something a player sees changed. */
  async function sync(): Promise<void> {
    if (syncing) return;
    syncing = true;
    try {
      const g = h.grid();
      if (g !== giantGrid) {
        giantGrid = g;
        giantKey = g && SHOWPIECES_ON_OWN_LAND.hollowOak ? giantTreeKey(g) : null;
      }
      const next = markGiant(await h.api.getRealmTrees(), giantKey);
      lastSync = performance.now();
      const s = treeSignature(next);
      trees = next;
      if (s !== sig || trunkGrid !== h.grid()) {
        sig = s;
        setTrunks();
        const v = chunksInView();
        viewSig = v.key;
        rebuild(v.visible);
      }
    } finally {
      syncing = false;
    }
  }

  function leafBurst(tree: RealmTreeView, n: number, at?: THREE.Vector3): void {
    const fx = h.fx();
    if (!fx) return;
    const look = treeLook(tree);
    const g = treeGeometry(look.kind, look.stage, look.fruit);
    const hgt = g.userData.height as number;
    const p = at ?? new THREE.Vector3(tree.x, tree.y + 1 + Math.max(0.2, hgt * 0.55), tree.z);
    for (const c of leafRgb(look.kind)) fx.burst(p.x, p.y - 0.5, p.z, c, n);
  }

  function startFall(tree: RealmTreeView, from: { x: number; z: number } | null): void {
    if (h.reducedMotion()) return;
    const look = treeLook({ kind: tree.kind, stage: 'grown', giant: isGiantAt(tree, giantKey) });
    const m = new THREE.InstancedMesh(treeGeometry(look.kind, look.stage, look.fruit), treeMaterial(), 1);
    m.castShadow = true;
    m.frustumCulled = false;
    const v = treeVariation(tree.x, tree.z);
    // It falls away from the avatar (no avatar: along its own lean).
    let dx = from ? tree.x + 0.5 - from.x : Math.cos(v.leanDir);
    let dz = from ? tree.z + 0.5 - from.z : Math.sin(v.leanDir);
    if (Math.hypot(dx, dz) < 1e-3) [dx, dz] = [1, 0];
    m.setColorAt(0, v.tint);
    m.setMatrixAt(0, fallMatrix(tree.x + 0.5, tree.y + 1, tree.z + 0.5, v, dx, dz, 0, mat4));
    group.add(m);
    falls.push({ mesh: m, tree, v, dx, dz, start: performance.now() });
  }

  function endFall(f: Fall): void {
    group.remove(f.mesh);
    f.mesh.dispose();
    const look = treeLook({ kind: f.tree.kind, stage: 'grown', giant: isGiantAt(f.tree, giantKey) });
    const reach = (treeGeometry(look.kind, look.stage, look.fruit).userData.height as number) * 0.7;
    const len = Math.hypot(f.dx, f.dz) || 1;
    const at = new THREE.Vector3(f.tree.x + (f.dx / len) * reach, f.tree.y + 1.6, f.tree.z + (f.dz / len) * reach);
    leafBurst(f.tree, 5, at);
  }

  /** A slide continues an active punch, even with a building block still selected. */
  function treeAt(at: Screen, blockHit: Face | null, sliding = false): RealmTreeView | null {
    const tool = h.tool();
    if (h.fishing() || trees.length === 0 || (!choppingTool(tool) && !(sliding && tool && isBlockId(tool)))) return null;
    ray.setFromCamera(new THREE.Vector2((at.x / innerWidth) * 2 - 1, -(at.y / innerHeight) * 2 + 1), h.camera());
    // TESTER 20 DEC B #5: a see-through tree never takes the tap (the crop behind it does).
    const hit = treeRayHit(ray.ray, faded.size > 0 ? trees.filter((t) => !faded.has(t.key)) : trees);
    if (!hit) return null;
    if (blockHit) {
      const c = new THREE.Vector3(blockHit.x + 0.5, blockHit.y + 0.5, blockHit.z + 0.5);
      const bt = c.sub(ray.ray.origin).dot(ray.ray.direction) - 0.5;
      // The tree's own host block (or a block right at its foot) never hides it; a block clearly in front does.
      const own = blockHit.x === hit.tree.x && blockHit.z === hit.tree.z;
      if (!own && bt < hit.t - 0.3) return null;
    }
    return hit.tree;
  }

  function reset(): void {
    held = null;
    jiggles.clear();
    for (const f of falls.splice(0)) {
      group.remove(f.mesh);
      f.mesh.dispose();
    }
    if (axeOn) h.holdAxe(false);
    axeOn = false;
  }

  function swingAxe(tree: RealmTreeView): void {
    axeUntil = performance.now() + AXE_HOLD_MS;
    if (!axeOn) h.holdAxe(true);
    axeOn = true;
    h.swing(tree.x + 0.5, tree.z + 0.5);
  }

  return {
    group,
    sync,
    reset,
    get trees(): readonly RealmTreeView[] {
      return trees;
    },
    /** The looks drawn now (= the tree draw calls, shadows aside) and the instances (e2e, ?stats). */
    stats(): { trees: number; looks: number; instances: number; faded: number } {
      let looks = 0;
      let instances = 0;
      for (const m of meshes.values()) if (m.visible && m.count > 0) {
        looks++;
        instances += m.count;
      }
      return { trees: trees.length, looks, instances, faded: faded.size }; // faded: TESTER 20 DEC B #5 see-through trees
    },

    /**
     * A press: with the axe hand on a tree nearer than the block under the finger (`blockHit`, the realm input's pick) it chops at
     * once and owns the press (holding repeats at the axe's beat). False = not a tree press (the block input takes it).
     */
    press(at: Screen, blockHit: Face | null): boolean {
      held = null;
      const tree = treeAt(at, blockHit);
      if (!tree) return false;
      const host = { x: tree.x, y: tree.y, z: tree.z };
      held = { host, at: performance.now() };
      void h.chop(host, false);
      return true;
    },
    /** The held finger slid: a tree under it is chopped next, at the same beat (one tree at a time). False = no tree there. */
    slide(at: Screen, blockHit: Face | null): boolean {
      const tree = treeAt(at, blockHit, true);
      if (!tree) return false;
      if (!held || held.host.x !== tree.x || held.host.y !== tree.y || held.host.z !== tree.z) held = { host: { x: tree.x, y: tree.y, z: tree.z }, at: held?.at ?? performance.now() - CHOP_REPEAT_MS };
      return true;
    },
    /** The press ended (a tree press stops repeating). */
    release(): void {
      held = null;
    },

    /** The answer to a chop or a sapling plant (the realm's act calls it): the look, the voice and the words. */
    async result(res: RealmResult, quiet: boolean, from: { x: number; z: number } | null): Promise<void> {
      switch (res.kind) {
        case 'chopped': {
          if (!h.reducedMotion()) jiggles.set(res.tree.key, performance.now());
          leafBurst(res.tree, 2);
          h.block('cracked', { id: 'planks', progress: res.hits / Math.max(1, res.need) });
          swingAxe(res.tree);
          break;
        }
        case 'felled': {
          jiggles.delete(res.tree.key);
          if (held && realmKey(held.host) === res.tree.key) held = null;
          h.block('broken', { id: 'planks', progress: 1 });
          swingAxe(res.tree);
          startFall(res.tree, from);
          leafBurst(res.tree, 4);
          await sync();
          break;
        }
        case 'tree_wait': {
          if (!h.reducedMotion()) jiggles.set(res.tree.key, performance.now());
          if (!quiet) {
            const min = Math.max(1, Math.ceil(res.leftMs / 60000));
            const s = Math.ceil(res.leftMs / 1000);
            const left = s > 90 ? `about ${min} min` : `${s} s`;
            h.toast(res.tree.stage === 'stump' ? `A stump: it grows back in ${left}.` : `Still growing: ready in ${left}.`);
          }
          break;
        }
        case 'tree_planted':
          h.block('placed', { id: 'dirt' });
          await sync();
          break;
        default:
          break;
      }
    },

    /** Per frame: sway, the chunks in view, jiggles, falls, the held chop and the periodic re-read. */
    update(): void {
      const now = performance.now();
      TREE_SWAY.time.value = now / 1000;
      TREE_SWAY.amp.value = h.reducedMotion() ? 0 : SWAY_AMP;
      if (now - lastSync >= RESYNC_MS) void sync();
      if (trunkGrid !== h.grid()) setTrunks();
      if (now - lastView >= VIEW_EVERY_MS) {
        lastView = now;
        const v = chunksInView();
        // TESTER 20 DEC B #5: which trees stand in front of a crop near the avatar (reduced motion too: this is a look, not a motion).
        const pts = h.keepSeen?.() ?? [];
        const cover = pts.length > 0 ? treesCovering(h.camera().position, pts, trees) : new Set<string>();
        const fs = [...cover].sort().join('|');
        const fadedChanged = fs !== fadedSig;
        if (fadedChanged) {
          fadedSig = fs;
          faded = cover;
        }
        if (v.key !== viewSig || fadedChanged) {
          viewSig = v.key;
          rebuild(v.visible);
        }
      }
      for (const [key, start] of jiggles) {
        const p = placed.get(key);
        const k = (now - start) / JIGGLE_MS;
        if (!p) {
          jiggles.delete(key);
          continue;
        }
        if (k >= 1) jiggles.delete(key);
        p.mesh.setMatrixAt(p.index, matrixOf(p, mat4, k >= 1 ? 0 : jiggleLean(k)));
        p.mesh.instanceMatrix.needsUpdate = true;
      }
      for (let i = falls.length - 1; i >= 0; i--) {
        const f = falls[i]!;
        const k = (now - f.start) / FALL_MS;
        if (k >= 1) {
          falls.splice(i, 1);
          endFall(f);
          continue;
        }
        f.mesh.setMatrixAt(0, fallMatrix(f.tree.x + 0.5, f.tree.y + 1, f.tree.z + 0.5, f.v, f.dx, f.dz, k, mat4));
        f.mesh.instanceMatrix.needsUpdate = true;
      }
      if (held && now - held.at >= CHOP_REPEAT_MS && !h.busy() && !h.walking?.()) {
        held.at = now;
        void h.chop(held.host, true);
      }
      if (axeOn && now > axeUntil) {
        axeOn = false;
        h.holdAxe(false);
      }
    },
    /** The screen point of a tree's crown (e2e). */
    crownOf(tree: RealmCell): THREE.Vector3 {
      return new THREE.Vector3(tree.x + 0.5, tree.y + 1.8, tree.z + 0.5);
    },
  };
}

export type RealmTrees3d = ReturnType<typeof createRealmTrees3d>;
