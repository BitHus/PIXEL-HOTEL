// THE ROOM IN ONE DRAW (DRAW1 22 Dec). A room is a handful of merged groups that must stay apart: every wall lowers on its own, doors and wall pieces
// hide with their wall. Each cost a call in the main pass and one in the shadow pass. This draws all of them that share a material as ONE
// THREE.BatchedMesh (one multi-draw, still culled part by part) and copies place and visibility from the originals every frame. The originals stay in
// the scene as they were (cutaway, visibility, tapping a door, the shadow signature), only with a material that draws nothing.
// Without WEBGL_multi_draw three.js draws the parts one by one: same picture, the old number of calls.
import * as THREE from 'three';
import { SHADOW_ONLY_LAYER } from './mergeStatic.ts';
import { cutOut, tileLists } from './tiles.ts';

/** A part of this many triangles or more is drawn tile by tile (ROOM_TILE units), so the camera can leave out what it does not see of a long wall or a floor. */
const SPLIT_MIN_TRIS = 400;
const ROOM_TILE = 2;

const ghosts = new Map<THREE.Side, THREE.Material>();
function ghost(side: THREE.Side): THREE.Material {
  let m = ghosts.get(side);
  if (!m) ghosts.set(side, (m = new THREE.MeshBasicMaterial({ visible: false, side })));
  return m;
}

interface Part {
  src: THREE.Mesh;
  mat: THREE.Material;
  batch: THREE.BatchedMesh;
  id: number;
  geo: number;
  /** Set when this is one tile of the original: its triangles there (tiles.ts). */
  cut: number[] | null;
  /** The version of the original's corners (a yielding shelf folds its own away in place). */
  version: number;
  tris: number;
  shown: boolean;
  at: THREE.Matrix4;
}

const m4 = new THREE.Matrix4();
const inv = new THREE.Matrix4();

export class RoomBatch extends THREE.Group {
  private parts: Part[] = [];
  private stale = true;

  /** `roots` = the groups whose still meshes are drawn here now (none = everything draws itself). */
  constructor(private readonly roots: () => readonly THREE.Object3D[]) {
    super();
    this.name = 'roomBatch';
  }

  /** A root's meshes came, went or were merged again: collect them before the next frame. */
  refresh(): void {
    this.stale = true;
  }

  /** Everything draws itself again and the batches are freed, until refresh(). */
  release(): void {
    for (const p of this.parts) p.src.material = p.mat;
    this.parts = [];
    for (const c of [...this.children]) {
      this.remove(c);
      (c as THREE.BatchedMesh).dispose();
    }
    this.stale = false;
  }

  private collect(): void {
    this.release();
    const buckets = new Map<string, THREE.Mesh[]>();
    const walk = (o: THREE.Object3D): void => {
      if (o.userData.dynamic) return;
      const m = o as THREE.Mesh;
      if (m.isMesh && m.constructor === THREE.Mesh && !Array.isArray(m.material) && m.material.visible && !m.material.transparent) {
        const proxy = m.userData.shadowProxy === true;
        if (proxy || !m.castShadow) {
          const key = `${proxy}:${m.material.uuid}:${m.receiveShadow}:${m.geometry.index !== null}:${Object.keys(m.geometry.attributes).sort().join()}`;
          const list = buckets.get(key);
          if (list) list.push(m);
          else buckets.set(key, [m]);
        }
      }
      for (const c of o.children) walk(c);
    };
    for (const r of this.roots()) walk(r);
    for (const list of buckets.values()) {
      if (list.length < 2) continue;
      const first = list[0]!;
      const mat = first.material as THREE.Material;
      const proxy = first.userData.shadowProxy === true;
      const verts = list.reduce((n, m) => n + m.geometry.attributes.position!.count, 0);
      const index = list.reduce((n, m) => n + (m.geometry.index?.count ?? 0), 0);
      const cuts = list.map((m): (number[] | null)[] => {
        const pos = m.geometry.attributes.position as THREE.BufferAttribute;
        return proxy || m.geometry.index || pos.count / 3 < SPLIT_MIN_TRIS ? [null] : tileLists(pos, ROOM_TILE);
      });
      const batch = new THREE.BatchedMesh(cuts.reduce((n, k) => n + k.length, 0), verts, index, mat);
      batch.sortObjects = false;
      batch.perObjectFrustumCulled = !proxy; // the sun's box holds the whole room
      batch.frustumCulled = false;
      batch.receiveShadow = first.receiveShadow;
      batch.castShadow = proxy;
      if (proxy) {
        batch.userData.shadowProxy = true;
        batch.layers.set(SHADOW_ONLY_LAYER);
      }
      batch.raycast = () => {};
      list.forEach((src, i) => {
        const version = (src.geometry.attributes.position as THREE.BufferAttribute).version;
        for (const cut of cuts[i]!) {
          const g = cut ? cutOut(src.geometry, cut) : src.geometry;
          const geo = batch.addGeometry(g);
          if (cut) g.dispose();
          const id = batch.addInstance(geo);
          batch.setVisibleAt(id, false);
          const tris = cut ? cut.length : (src.geometry.index ?? src.geometry.attributes.position!).count / 3;
          this.parts.push({ src, mat, batch, id, geo, cut, version, tris, shown: false, at: new THREE.Matrix4().set(...(new Array(16).fill(NaN) as Parameters<THREE.Matrix4['set']>)) });
        }
        src.material = ghost(mat.side);
      });
      this.add(batch);
    }
  }

  /** What one batch draws (tests): each shown part with its original mesh and triangles. */
  drawnBy(batch: THREE.Object3D): { src: THREE.Mesh; tris: number }[] {
    return this.parts.filter((p) => p.batch === batch && p.shown);
  }

  /** The renderer calls this every frame before it draws: the originals' places are copied here. */
  override updateMatrixWorld(force?: boolean): void {
    if (this.stale) this.collect();
    super.updateMatrixWorld(force);
    if (this.parts.length === 0) return;
    inv.copy(this.matrixWorld).invert();
    for (const p of this.parts) {
      let on = true;
      for (let o: THREE.Object3D | null = p.src; o && o !== this.parent; o = o.parent) if (!o.visible) on = false;
      if (on !== p.shown) p.batch.setVisibleAt(p.id, (p.shown = on));
      if (!on) continue;
      const v = (p.src.geometry.attributes.position as THREE.BufferAttribute).version;
      if (v !== p.version) {
        p.version = v;
        const g = p.cut ? cutOut(p.src.geometry, p.cut) : p.src.geometry;
        p.batch.setGeometryAt(p.geo, g);
        if (p.cut) g.dispose();
      }
      p.src.updateWorldMatrix(true, false);
      m4.multiplyMatrices(inv, p.src.matrixWorld);
      if (!m4.equals(p.at)) p.batch.setMatrixAt(p.id, p.at.copy(m4));
    }
  }
}
