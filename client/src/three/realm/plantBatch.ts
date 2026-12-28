// PLANT BATCH (LAND PLATE S4, docs/PLAN-LAND-PLATE.md "Budgets"): the STILL plants of the land merged into a few meshes, so a full plate
// (120 crops + 60 seed trees of any kinds) stays inside 120 draw calls. InstancedParts (OW4) gave one call per (geometry, material) of a
// kind and stage: 80 seed trees of 12 kinds = about 197 calls. Here every proxy mesh is baked in world space into ONE mesh per FAMILY and
// REGION (BATCH_REGION columns square):
//   - a FAMILY is a material look without its colour: colours go into vertex colours (material colour x the geometry's own colours), and a
//     texture map goes into a shared ATLAS tile (the uv is moved into the tile), so 12 seed patterns or 12 block faces are one family;
//   - materials the batch cannot read (an array material, a texture transform, a texture whose pixels it cannot read) keep their own
//     material and still merge with every mesh of that same material.
// The caller keeps building proxy groups as before (clones of cached templates; never in the scene) and hands the still ones here; a
// moving one (a shake, a pop) stays in InstancedParts. A region is rebuilt only when one of its proxies changes. Draws only: no rules.
import * as THREE from 'three';

/** Columns per batch region (a merged mesh per family per region: whole regions are culled by the frustum and the sun's shadow box). */
export const BATCH_REGION = 16;
/** Atlas side in texels and the wrap gutter round every tile (texels). */
const ATLAS_SIDE = 1024;
const GUTTER = 4;
/** Roughness / metalness are matched in steps of this size (0.85 vs 0.8 is not worth a draw call). */
const SURFACE_STEP = 0.1;

interface Tile {
  atlas: TileAtlas;
  /** uv rectangle of the tile inside the atlas (u0, v0, du, dv). */
  u0: number;
  v0: number;
  du: number;
  dv: number;
}

/** One atlas of same-size tiles (same colour space and filters). Tiles are added lazily; a full atlas refuses (the caller falls back). */
class TileAtlas {
  readonly texture: THREE.DataTexture;
  private readonly data: Uint8Array;
  private readonly cols: number;
  private readonly rows: number;
  private next = 0;
  private readonly tiles = new Map<string, Tile>();

  constructor(
    readonly w: number,
    readonly h: number,
    src: THREE.Texture,
  ) {
    this.cols = Math.floor(ATLAS_SIDE / (w + 2 * GUTTER));
    this.rows = Math.floor(ATLAS_SIDE / (h + 2 * GUTTER));
    this.data = new Uint8Array(ATLAS_SIDE * ATLAS_SIDE * 4);
    const t = new THREE.DataTexture(this.data, ATLAS_SIDE, ATLAS_SIDE, THREE.RGBAFormat);
    t.colorSpace = src.colorSpace;
    t.magFilter = src.magFilter;
    t.minFilter = src.minFilter;
    t.generateMipmaps = src.minFilter !== THREE.NearestFilter && src.minFilter !== THREE.LinearFilter;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    this.texture = t;
  }

  /** The tile of `tex` (pixels copied once, rows in texture v order), or null when the atlas is full. */
  tile(tex: THREE.Texture, px: Uint8Array | Uint8ClampedArray, flip: boolean): Tile | null {
    const had = this.tiles.get(tex.uuid);
    if (had) return had;
    if (this.next >= this.cols * this.rows) return null;
    const i = this.next++;
    const cx = (i % this.cols) * (this.w + 2 * GUTTER);
    const cy = Math.floor(i / this.cols) * (this.h + 2 * GUTTER);
    const { w, h } = this;
    const wrapS = tex.wrapS === THREE.RepeatWrapping || tex.wrapS === THREE.MirroredRepeatWrapping;
    const wrapT = tex.wrapT === THREE.RepeatWrapping || tex.wrapT === THREE.MirroredRepeatWrapping;
    for (let j = -GUTTER; j < h + GUTTER; j++) {
      const sj = wrapT ? (j + h) % h : Math.min(h - 1, Math.max(0, j));
      const row = flip ? h - 1 - sj : sj;
      for (let k = -GUTTER; k < w + GUTTER; k++) {
        const sk = wrapS ? (k + w) % w : Math.min(w - 1, Math.max(0, k));
        const s = (row * w + sk) * 4;
        const d = ((cy + GUTTER + j) * ATLAS_SIDE + cx + GUTTER + k) * 4;
        this.data[d] = px[s]!;
        this.data[d + 1] = px[s + 1]!;
        this.data[d + 2] = px[s + 2]!;
        this.data[d + 3] = px[s + 3]!;
      }
    }
    this.texture.needsUpdate = true;
    const t: Tile = { atlas: this, u0: (cx + GUTTER) / ATLAS_SIDE, v0: (cy + GUTTER) / ATLAS_SIDE, du: w / ATLAS_SIDE, dv: h / ATLAS_SIDE };
    this.tiles.set(tex.uuid, t);
    return t;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

/** The RGBA pixels of a texture's image (DataTexture data, or a canvas / image read through a 2D canvas), or null. */
function pixelsOf(tex: THREE.Texture): { w: number; h: number; px: Uint8Array | Uint8ClampedArray } | null {
  const img = tex.image as { data?: unknown; width?: number; height?: number } | undefined;
  if (!img || !img.width || !img.height) return null;
  const w = img.width;
  const h = img.height;
  if (img.data instanceof Uint8Array || img.data instanceof Uint8ClampedArray) return img.data.length >= w * h * 4 ? { w, h, px: img.data } : null;
  if (typeof document === 'undefined') return null;
  try {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return null;
    g.drawImage(img as CanvasImageSource, 0, 0);
    return { w, h, px: g.getImageData(0, 0, w, h).data };
  } catch {
    return null;
  }
}

const identityTransform = (t: THREE.Texture): boolean => t.offset.x === 0 && t.offset.y === 0 && t.repeat.x === 1 && t.repeat.y === 1 && t.rotation === 0;
const step = (v: number): number => Math.round(v / SURFACE_STEP) * SURFACE_STEP;

/** A family: the batch material and how a source mesh is written into it. */
interface Family {
  key: string;
  material: THREE.Material;
  /** The batch made this material (disposed with the batch); false = a source material reused as is. */
  own: boolean;
  /** Pieces carry a uv attribute. */
  uv: boolean;
  /** Pieces carry a colour attribute (always for own families). */
  color: boolean;
}

interface Piece {
  family: Family;
  geometry: THREE.BufferGeometry;
}

/** Statistics of what the batch draws now (tests and e2e). */
export interface BatchStats {
  /** Merged meshes (one draw call each, plus one in the shadow pass for a caster). */
  meshes: number;
  /** Triangles in all merged meshes. */
  triangles: number;
  /** Proxies baked in. */
  proxies: number;
  families: number;
}

const tmpColor = new THREE.Color();

/** Where one proxy's vertices sit in a merged mesh (for hide / unhide without a rebuild). */
interface Span {
  mesh: THREE.Mesh;
  start: number;
  count: number;
  /** The proxy's own positions (its cached piece). */
  src: Float32Array;
}

/** Concatenates non-indexed pieces of one family (same attributes) into one geometry: a plain copy, no checks (fast). */
function concat(geos: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = new THREE.BufferGeometry();
  const first = geos[0]!;
  let total = 0;
  for (const g of geos) total += g.getAttribute('position').count;
  for (const name of Object.keys(first.attributes)) {
    const size = first.getAttribute(name).itemSize;
    const a = new Float32Array(total * size);
    let at = 0;
    for (const g of geos) {
      const src = g.getAttribute(name).array;
      a.set(src as ArrayLike<number>, at);
      at += src.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  return out;
}

export class PlantBatch {
  private readonly roots = new Map<string, { root: THREE.Object3D; region: string }>();
  /** Each proxy's normalised pieces, made once per put (a rebuild only copies them). */
  private readonly pieces = new Map<string, Piece[]>();
  /** Each baked proxy's vertex spans (one per family mesh it is in). */
  private readonly spans = new Map<string, Span[]>();
  private readonly hidden = new Set<string>();
  private readonly dirty = new Set<string>();
  private readonly regionMeshes = new Map<string, THREE.Mesh[]>();
  private readonly families = new Map<string, Family>();
  private readonly atlases = new Map<string, TileAtlas>();

  /** `parent` holds the merged meshes (keep it at the origin: proxies are baked in its space). */
  constructor(
    private readonly parent: THREE.Object3D,
    private readonly region = BATCH_REGION,
  ) {}

  private regionOf(root: THREE.Object3D): string {
    return `${Math.floor(root.position.x / this.region)},${Math.floor(root.position.z / this.region)}`;
  }

  /** Bakes `root` (a proxy group, not in the scene) under `id`; replaces what `id` held. */
  put(id: string, root: THREE.Object3D): void {
    const had = this.roots.get(id);
    if (had) this.dirty.add(had.region);
    this.forget(id);
    const region = this.regionOf(root);
    this.roots.set(id, { root, region });
    this.dirty.add(region);
  }

  private forget(id: string): void {
    for (const p of this.pieces.get(id) ?? []) p.geometry.dispose();
    this.pieces.delete(id);
    this.hidden.delete(id);
  }

  /**
   * Hides or shows one baked proxy WITHOUT a rebuild (its vertices collapse to a point, or get their positions back): a plant that
   * shakes for a moment is drawn by the instanced drawer meanwhile. Nothing when `id` is not baked.
   */
  setHidden(id: string, hide: boolean): void {
    if (!this.roots.has(id) || this.hidden.has(id) === hide) return;
    if (hide) this.hidden.add(id);
    else this.hidden.delete(id);
    for (const s of this.spans.get(id) ?? []) {
      const pos = s.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      if (hide) for (let i = 0; i < s.count * 3; i++) arr[s.start * 3 + i] = s.src[i % 3]!;
      else arr.set(s.src, s.start * 3);
      // Never clear the ranges here (the renderer does after its upload): two plants that settle in one frame both have to arrive, a
      // clear left the first one collapsed on the graphics card: an empty bed that says ripe (play test 28 Dec).
      pos.addUpdateRange(s.start * 3, s.count * 3);
      pos.needsUpdate = true;
    }
  }

  isHidden(id: string): boolean {
    return this.hidden.has(id);
  }

  /** Takes `id` out of the batch (nothing when it is not in). */
  drop(id: string): void {
    const had = this.roots.get(id);
    if (!had) return;
    this.roots.delete(id);
    this.forget(id);
    this.dirty.add(had.region);
  }

  has(id: string): boolean {
    return this.roots.has(id);
  }

  /** Rebuilds the regions that changed since the last sync (call once a frame). */
  sync(): void {
    if (this.dirty.size === 0) return;
    for (const r of this.dirty) this.rebuild(r);
    this.dirty.clear();
  }

  get stats(): BatchStats {
    let meshes = 0;
    let triangles = 0;
    for (const list of this.regionMeshes.values())
      for (const m of list) {
        meshes++;
        triangles += m.geometry.getAttribute('position').count / 3;
      }
    return { meshes, triangles, proxies: this.roots.size - this.hidden.size, families: this.families.size };
  }

  private family(m: THREE.Mesh): { family: Family; tile: Tile | null } {
    const cast = m.castShadow ? 1 : 0;
    const recv = m.receiveShadow ? 1 : 0;
    const src = m.material as THREE.Material;
    const own = (): { family: Family; tile: null } => {
      const key = `own|${src.uuid}|${cast}${recv}`;
      let f = this.families.get(key);
      if (!f) {
        const std = src as THREE.MeshStandardMaterial;
        f = { key, material: src, own: false, uv: !!std.map, color: !!std.vertexColors };
        this.families.set(key, f);
      }
      return { family: f, tile: null };
    };
    if (!(src instanceof THREE.MeshStandardMaterial) || src instanceof THREE.MeshPhysicalMaterial) return own();
    const map = src.map;
    let tile: Tile | null = null;
    if (map) {
      if (!identityTransform(map) || (src.emissiveMap && src.emissiveMap !== map) || src.alphaMap || src.normalMap || src.roughnessMap) return own();
      const px = pixelsOf(map);
      if (!px) return own();
      const akey = `${map.colorSpace}|${map.magFilter}|${map.minFilter}|${px.w}x${px.h}`;
      let atlas = this.atlases.get(akey);
      if (!atlas) {
        atlas = new TileAtlas(px.w, px.h, map);
        this.atlases.set(akey, atlas);
      }
      tile = atlas.tile(map, px.px, map.flipY);
      if (!tile) return own();
    } else if (src.emissiveMap || src.alphaMap || src.normalMap || src.roughnessMap) return own();
    const em = src.emissive.getHexString();
    const parts = [
      tile ? `atlas:${tile.atlas.texture.uuid}` : 'plain',
      step(src.roughness).toFixed(1),
      step(src.metalness).toFixed(1),
      src.transparent ? `t${src.opacity.toFixed(2)}` : 'o',
      src.depthWrite ? 'dw' : 'nd',
      src.side,
      src.flatShading ? 'f' : 's',
      // a coloured emissive without a map glows in its own colour: it stays with its colour (rare: glowing parts)
      src.emissiveIntensity > 0 && em !== '000000' ? `e${em}:${src.emissiveIntensity.toFixed(2)}:${src.emissiveMap ? 'm' : ''}` : 'e0',
      `${cast}${recv}`,
    ];
    const key = parts.join('|');
    let f = this.families.get(key);
    if (!f) {
      const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: step(src.roughness),
        metalness: step(src.metalness),
        transparent: src.transparent,
        opacity: src.opacity,
        depthWrite: src.depthWrite,
        side: src.side,
        flatShading: src.flatShading,
        map: tile ? tile.atlas.texture : null,
      });
      if (src.emissiveIntensity > 0 && em !== '000000') {
        material.emissive.copy(src.emissive);
        material.emissiveIntensity = src.emissiveIntensity;
        if (src.emissiveMap && tile) material.emissiveMap = tile.atlas.texture;
      }
      material.name = `plantBatch:${key}`;
      f = { key, material, own: true, uv: !!tile, color: true };
      this.families.set(key, f);
    }
    return { family: f, tile };
  }

  /** One mesh of a proxy, in the batch parent's space, normalised to its family's attributes. */
  private piece(m: THREE.Mesh): Piece | null {
    if (Array.isArray(m.material)) return null;
    const { family, tile } = this.family(m);
    const src = m.geometry;
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.applyMatrix4(m.matrixWorld);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'uv' && name !== 'color') g.deleteAttribute(name);
    g.morphAttributes = {};
    g.clearGroups();
    const n = g.getAttribute('position').count;
    if (family.uv) {
      const uv = g.getAttribute('uv');
      if (!uv) return null;
      if (tile) {
        const a = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) {
          // the tile has a wrap gutter: a uv a hair outside 0..1 (a lathe seam) still lands on the right texels
          a[i * 2] = tile.u0 + uv.getX(i) * tile.du;
          a[i * 2 + 1] = tile.v0 + uv.getY(i) * tile.dv;
        }
        g.setAttribute('uv', new THREE.BufferAttribute(a, 2));
      }
    } else if (g.getAttribute('uv')) g.deleteAttribute('uv');
    if (family.own) {
      // colour = the material colour x the geometry's own vertex colours (when the source used them)
      const std = m.material as THREE.MeshStandardMaterial;
      const base = tmpColor.copy(std.color);
      const had = std.vertexColors ? g.getAttribute('color') : undefined;
      const a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const r = had ? had.getX(i) : 1;
        const gg = had ? had.getY(i) : 1;
        const b = had ? had.getZ(i) : 1;
        a[i * 3] = base.r * r;
        a[i * 3 + 1] = base.g * gg;
        a[i * 3 + 2] = base.b * b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    } else if (!family.color && g.getAttribute('color')) g.deleteAttribute('color');
    else if (family.color && !g.getAttribute('color')) {
      const a = new Float32Array(n * 3).fill(1);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    return { family, geometry: g };
  }

  private rebuild(region: string): void {
    for (const m of this.regionMeshes.get(region) ?? []) {
      this.parent.remove(m);
      m.geometry.dispose();
    }
    this.regionMeshes.delete(region);
    const byFamily = new Map<Family, { id: string; geo: THREE.BufferGeometry }[]>();
    for (const [id, { root, region: r }] of this.roots) {
      if (r !== region || !root.visible) continue;
      this.spans.delete(id);
      let ps = this.pieces.get(id);
      if (!ps) {
        ps = [];
        root.updateMatrixWorld(true);
        root.traverseVisible((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const p = this.piece(m);
          if (p) ps!.push(p);
        });
        this.pieces.set(id, ps);
      }
      for (const p of ps) {
        let list = byFamily.get(p.family);
        if (!list) byFamily.set(p.family, (list = []));
        list.push({ id, geo: p.geometry });
      }
    }
    const out: THREE.Mesh[] = [];
    for (const [family, items] of byFamily) {
      const merged = concat(items.map((x) => x.geo));
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const mesh = new THREE.Mesh(merged, family.material);
      const [cast, recv] = family.key.slice(-2);
      mesh.castShadow = cast === '1';
      mesh.receiveShadow = recv === '1';
      mesh.name = `plantBatch ${region}`;
      mesh.matrixAutoUpdate = false;
      this.parent.add(mesh);
      out.push(mesh);
      let start = 0;
      for (const { id, geo } of items) {
        const src = geo.getAttribute('position').array as Float32Array;
        const count = src.length / 3;
        let list = this.spans.get(id);
        if (!list) this.spans.set(id, (list = []));
        list.push({ mesh, start, count, src });
        start += count;
      }
    }
    for (const id of [...this.hidden]) {
      if (this.roots.get(id)?.region !== region) continue;
      this.hidden.delete(id);
      this.setHidden(id, true);
    }
    if (out.length) this.regionMeshes.set(region, out);
  }

  /** Forgets every proxy and frees the merged meshes (families and atlases stay for the next land). */
  clear(): void {
    for (const list of this.regionMeshes.values())
      for (const m of list) {
        this.parent.remove(m);
        m.geometry.dispose();
      }
    this.regionMeshes.clear();
    for (const id of [...this.pieces.keys()]) this.forget(id);
    this.roots.clear();
    this.spans.clear();
    this.dirty.clear();
  }

  dispose(): void {
    this.clear();
    for (const f of this.families.values()) if (f.own) f.material.dispose();
    this.families.clear();
    for (const a of this.atlases.values()) a.dispose();
    this.atlases.clear();
  }
}
