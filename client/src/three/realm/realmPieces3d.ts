// GEN 2 PIECES in the realm (3D): the island's seeded decor (shared gen2/land.ts realmPiecesStanding: lantern posts, the woodpile, reeds in
// the pond, flower patches), never blocks and never saved. Code-drawn, chunky and original: every kind is a small template merged per
// material into ONE InstancedMesh (flowers: one stem mesh + one bloom mesh with a per-instance colour), so the whole island costs a handful
// of draw calls whatever its count. Rebuilt when the grid changes (a dug host or a block in the cell hides that piece). Gen 1: nothing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { meadowPieces, midwinterLanternSpots, paletteColor, REALM_CHUNK, realmPiecesStanding, type PaletteName, type RealmGrid, type RealmState } from '@pixel-hotel/shared';
import { hex } from '../kit.ts';
import { TONE } from '../models/craft.ts';
import { blade, bloom, LEAF, mixTone, pebble, type Soup, trunk } from '../nature/foliage.ts';
import { soupGeometry } from '../outdoors/outdoorKit.ts';
import { addReed } from '../outdoors/woodlandKit.ts';
import { softBoxGeometry } from './boxBatch.ts';
import { calmMeadow, pathStones } from './landWelcome.ts';

/** The bloom colour of a flower patch kind. */
export const FLOWER_COLORS: Readonly<Record<string, PaletteName>> = {
  flowers_red: 'red',
  flowers_yellow: 'butter',
  flowers_violet: 'orchid',
  flowers_white: 'white',
};

/** The template a piece kind is drawn with (flowers share one). */
export const pieceTemplate = (kind: string): 'lantern_post' | 'woodpile' | 'reeds' | 'flower' | 'tuft' | 'pebbles' | null =>
  kind in FLOWER_COLORS ? 'flower' : kind === 'lantern_post' || kind === 'woodpile' || kind === 'reeds' || kind === 'tuft' || kind === 'pebbles' ? kind : null;

/** Small stable 0..1 hash of a cell (the jitter of a flower in its cell, the turn of a woodpile). */
export function cellHash(x: number, z: number, salt = 0): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(z, 0x165667b1) ^ Math.imul(salt + 1, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

type Part = { geo: THREE.BufferGeometry; mat: THREE.Material; tint: boolean };

/** The lantern glass glow without the sky clock (the old kit mat('gold', 0.9) look), by full day and at full night (LW7). */
export const LANTERN_GLOW_BASE = 0.9;
export const LANTERN_GLOW_DAY = 0.2;
export const LANTERN_GLOW_NIGHT = 1.5;
/** LW7: the lantern posts' glass, its own material so the sky clock can dim it by day (setLanternGlow). Warm white like the market's, not gold (never yellow). */
export const LANTERN_GLASS = new THREE.MeshStandardMaterial({ color: '#ffdcae', roughness: 0.6, metalness: 0, emissive: '#ffd08c', emissiveIntensity: LANTERN_GLOW_BASE });

/** LW7: the lantern glass glow; k 0..1 = day..night (null = the plain look without the sky clock). */
export function setLanternGlow(k: number | null): void {
  LANTERN_GLASS.emissiveIntensity = k === null ? LANTERN_GLOW_BASE : LANTERN_GLOW_DAY + (LANTERN_GLOW_NIGHT - LANTERN_GLOW_DAY) * Math.max(0, Math.min(1, k));
}

/** G2-2: the ONE body material of the pieces (vertex colours from the palette names the parts were drawn with). */
const BODY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
/** A palette name, or a tone of the furniture bench (`#rrggbb`). */
type Paint = string;
const matCache = new Map<Paint, THREE.MeshStandardMaterial>();
const PAL_OF = new Map<THREE.Material, Paint>();
/** A stand-in material that only carries its palette name into the merge (never drawn). */
const pmat = (n: Paint): THREE.MeshStandardMaterial => {
  let m = matCache.get(n);
  if (!m) {
    matCache.set(n, (m = new THREE.MeshStandardMaterial()));
    PAL_OF.set(m, n);
  }
  return m;
};

/** G2-2: a SOFT box part (chamfered, boxBatch.ts softBoxGeometry, 44 tris); y = its BOTTOM. */
function sbox(g: THREE.Object3D, w: number, h: number, d: number, m: Paint | THREE.Material, x = 0, y = 0, z = 0, ry = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(softBoxGeometry(), typeof m === 'string' ? pmat(m) : m);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y + h / 2, z);
  mesh.rotation.y = ry;
  g.add(mesh);
  return mesh;
}

/** A 6-sided log (24 tris) along y before its turn; y = its BOTTOM. */
function pcyl(g: THREE.Object3D, rTop: number, rBottom: number, h: number, m: Paint, x = 0, y = 0, z = 0, sides = 6): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, sides), pmat(m));
  mesh.position.set(x, y + h / 2, z);
  g.add(mesh);
  return mesh;
}

/** A plain box (12 tris) for thin stems; y = its BOTTOM. */
function pbox(g: THREE.Object3D, w: number, h: number, d: number, m: Paint | THREE.Material, x = 0, y = 0, z = 0, rz = 0, rx = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof m === 'string' ? pmat(m) : m);
  mesh.position.set(x, y + h / 2, z);
  mesh.rotation.set(rx, 0, rz);
  g.add(mesh);
  return mesh;
}

const STEM = { lo: LEAF.bush.lo, hi: LEAF.bush.mid, cut: LEAF.bush.mid, ring: LEAF.bush.mid };
const WHITE = new THREE.Color(1, 1, 1);
const HEART = mixTone('gold', 'orange', 0.2);
/** A fan of `n` bent grass blades, `s` = its size. */
function grassBlades(out: Soup, x: number, z: number, n: number, s: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.5;
    blade(out, x + Math.cos(a) * 0.05 * s, 0, z + Math.sin(a) * 0.05 * s, a, (0.24 + 0.05 * ((i * 2) % 3)) * s + 0.05, 0.1 * s + 0.01, 0.16 * s, LEAF.bush.lo, i % 2 ? LEAF.bush.hi : LEAF.bush.mid);
  }
}

/**
 * One template: its meshes merged per material (positions in block units, the foot at y 0, centred on the cell). G2-2 redo: chunkier and
 * cheaper (soft boxes and 6-sided logs instead of 300-triangle rounded boxes): a lantern post on a stone foot with a roofed lamp, a
 * woodpile of 6 logs with pale cut ends and an axe in the chopping block, reeds with brown cattails, flower patches with leaves.
 */
function buildTemplate(t: NonNullable<ReturnType<typeof pieceTemplate>>): Part[] {
  const g = new THREE.Group();
  const bloom0 = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const kit: Soup = { pos: [], nrm: [], col: [] }; // leaf kit triangles: they go into the body with their own colours
  if (t === 'lantern_post') {
    // 27 Dec: the bought lantern post (models/rewardCraft.ts lanternPostCraft) in fewer triangles, in the same tones: two stone steps, an oak post
    // in iron, a bent arm and the square lantern with its flared roof hanging from it.
    const four = (rTop: number, rBottom: number, h: number, m: string, y: number, z: number): void => {
      pcyl(g, rTop * Math.SQRT2, rBottom * Math.SQRT2, h, m, 0, y, z, 4).rotation.y = Math.PI / 4;
    };
    const [post, z, y] = [-0.12, 0.2, 0.86];
    sbox(g, 0.46, 0.12, 0.46, TONE.dressed, 0, 0, post);
    four(0.15, 0.175, 0.1, TONE.fieldPale, 0.115, post);
    sbox(g, 0.17, 1.3, 0.17, TONE.setOakLit, 0, 0.2, post);
    four(0.1, 0.108, 0.12, TONE.setIron, 0.21, post);
    four(0.105, 0.105, 0.1, TONE.setIron, 1.36, post);
    four(0.05, 0.1, 0.05, TONE.setIronLit, 1.48, post);
    // The arm: up from the post, level over the lantern, and its hanger.
    pbox(g, 0.05, 0.24, 0.05, TONE.setIron, 0, 1.17, post + 0.14, 0, 0.62);
    pbox(g, 0.05, 0.05, 0.2, TONE.setIron, 0, 1.35, z - 0.05);
    pbox(g, 0.032, 0.14, 0.032, TONE.setIronLit, 0, 1.24, z);
    // The lantern.
    four(0.035, 0.205, 0.14, TONE.setIron, y + 0.27, z);
    pbox(g, 0.25, 0.27, 0.25, LANTERN_GLASS, 0, y, z);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pbox(g, 0.036, 0.28, 0.036, TONE.setIron, sx * 0.123, y, z + sz * 0.123);
    four(0.15, 0.12, 0.05, TONE.setIron, y - 0.045, z);
  } else if (t === 'woodpile') {
    for (const [x, y] of [
      [-0.22, 0],
      [0, 0],
      [0.22, 0],
      [-0.11, 0.19],
      [0.11, 0.19],
      [0, 0.38],
    ] as const) {
      const log = pcyl(g, 0.11, 0.11, 0.66, 'oak', x, 0, -0.08, 6);
      log.rotation.x = Math.PI / 2;
      log.position.y = y + 0.11;
      const end = pcyl(g, 0.085, 0.085, 0.02, 'sand', x, 0, 0.26, 6);
      end.rotation.x = Math.PI / 2;
      end.position.y = y + 0.11;
    }
    // The chopping block beside the pile with the axe in it.
    sbox(g, 0.3, 0.22, 0.3, 'oak', 0.36, 0, 0.3);
    pbox(g, 0.05, 0.36, 0.05, 'walnut', 0.36, 0.2, 0.3, -0.45);
    sbox(g, 0.18, 0.1, 0.05, 'steel', 0.3, 0.2, 0.3, 0);
  } else if (t === 'tuft') {
    grassBlades(kit, 0, 0, 5, 1);
  } else if (t === 'pebbles') {
    pebble(kit, -0.11, -0.01, -0.04, 0.21, 1, 6);
    pebble(kit, 0.15, -0.01, 0.15, 0.12, 2, 5);
    grassBlades(kit, 0.17, -0.12, 2, 0.6);
  } else if (t === 'reeds') {
    addReed(kit, -0.1, 0, -0.05, 0.3);
    addReed(kit, 0.17, 0, 0.12, 0.8);
  } else {
    // Four open flowers on thin stems; the petals are white here and take the patch's colour.
    const heads: Soup = { pos: [], nrm: [], col: [] };
    for (const [i, [x, z, h]] of ([[-0.2, -0.15, 0.28], [0.15, 0.1, 0.36], [-0.05, 0.22, 0.24], [0.24, -0.2, 0.22]] as const).entries()) {
      trunk(kit, x * 0.5, 0, z * 0.5, { line: [[0, 0, 0, 0.02], [x * 0.5, h, z * 0.5, 0.013]], n: 3 }, STEM);
      const one: Soup = { pos: [], nrm: [], col: [] };
      bloom(one, x, h, z, 0.13 - i * 0.008, [x * 1.6, 1, z * 1.6], WHITE, WHITE, HEART);
      // The last three triangles are the gold heart: they stay with the stems.
      for (const k of ['pos', 'nrm', 'col'] as const) {
        const cut = one[k].length - 27;
        heads[k].push(...one[k].slice(0, cut));
        kit[k].push(...one[k].slice(cut));
      }
    }
    grassBlades(kit, 0, 0, 4, 0.55);
    g.add(new THREE.Mesh(soupGeometry(heads), bloom0));
  }
  if (kit.pos.length) g.add(new THREE.Mesh(soupGeometry(kit), BODY));
  g.updateMatrixWorld(true);
  // G2-2: every plain palette part goes into ONE vertex-coloured body (one draw call a template); the lantern glass (its own glow) and
  // the flower blooms (a colour per instance) stay their own meshes.
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const col = new THREE.Color();
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const geo = (o.geometry as THREE.BufferGeometry).clone().applyMatrix4(o.matrixWorld);
    const ni = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(ni.attributes)) if (k !== 'position' && k !== 'normal' && !(k === 'color' && o.material === BODY)) ni.deleteAttribute(k);
    const pal = PAL_OF.get(o.material as THREE.Material);
    if (pal) {
      col.set(pal.startsWith('#') ? pal : hex(pal as PaletteName));
      const cols = new Float32Array(ni.getAttribute('position').count * 3);
      for (let i = 0; i < cols.length; i += 3) cols.set([col.r, col.g, col.b], i);
      ni.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    }
    const m = pal ? BODY : (o.material as THREE.Material);
    const list = byMat.get(m) ?? [];
    list.push(ni);
    byMat.set(m, list);
  });
  return [...byMat].map(([m, geos]) => ({ geo: mergeGeometries(geos)!, mat: m, tint: m === bloom0 }));
}

const templates = new Map<string, Part[]>();
export const templateOf = (t: NonNullable<ReturnType<typeof pieceTemplate>>): Part[] => {
  let p = templates.get(t);
  if (!p) templates.set(t, (p = buildTemplate(t)));
  return p;
};

/** G2-2: triangles of one piece of a template (all its merged parts). */
export function templateTris(t: NonNullable<ReturnType<typeof pieceTemplate>>): number {
  return templateOf(t).reduce((n, p) => n + (p.geo.index ? p.geo.index.count : p.geo.getAttribute('position').count) / 3, 0);
}

/** G2-1: the column chunk size the pieces are culled by (the realm's REALM_CHUNK). */
export const PIECE_CHUNK = REALM_CHUNK;
/** Height of the tallest piece (the lantern post's cap) for its chunk's view box. */
const PIECE_TOP = 1.6;

type Standing = ReturnType<typeof realmPiecesStanding>[number];

/** The pieces grouped by column chunk ("cx,cz"), each with its world box (pad 1 for the jitter and the woodpile's logs). Pure. */
export function pieceChunks(list: readonly Standing[], size = PIECE_CHUNK): Map<string, { box: THREE.Box3; pieces: Standing[] }> {
  const out = new Map<string, { box: THREE.Box3; pieces: Standing[] }>();
  for (const p of list) {
    const cx = Math.floor(p.x / size);
    const cz = Math.floor(p.z / size);
    const k = `${cx},${cz}`;
    let c = out.get(k);
    if (!c) {
      c = { box: new THREE.Box3(new THREE.Vector3(cx * size - 1, Infinity, cz * size - 1), new THREE.Vector3((cx + 1) * size + 1, -Infinity, (cz + 1) * size + 1)), pieces: [] };
      out.set(k, c);
    }
    c.pieces.push(p);
    c.box.min.y = Math.min(c.box.min.y, p.y);
    c.box.max.y = Math.max(c.box.max.y, p.y + PIECE_TOP);
  }
  return out;
}

interface PartMesh {
  im: THREE.InstancedMesh;
  t: NonNullable<ReturnType<typeof pieceTemplate>>;
  tint: boolean;
}

export class RealmPieces3d {
  readonly group = new THREE.Group();
  private sig = '';
  private count = 0;
  private chunks = new Map<string, { box: THREE.Box3; pieces: Standing[] }>();
  private parts: PartMesh[] = [];
  /** G2-1: the chunks drawn now (sorted keys) and the last view test. */
  private viewSig = '';
  private needs: ((box: THREE.Box3, casts: boolean) => boolean) | null = null;
  private drawnNow = 0;

  constructor(scene: THREE.Scene) {
    this.group.name = 'realmPieces';
    scene.add(this.group);
  }

  /** Draw the pieces standing on this grid now (cheap when nothing changed). */
  set(g: RealmGrid | null, realm?: Pick<RealmState, 'plants' | 'trees'>, reserved: readonly { x: number; z: number }[] = []): void {
    const list = g ? realmPiecesStanding(g) : [];
    if (g?.gen === 2 && realm) {
      // WARM LAND 23 DEC: stones along the path, the building middle calm (landWelcome.ts); `reserved` = the way lantern's cells.
      const keep = [...midwinterLanternSpots(g), ...reserved];
      const edge = pathStones(g, realm, keep);
      list.push(...edge, ...calmMeadow(g, meadowPieces(g, realm, [...keep, ...edge])));
    }
    const sig = list.map((p) => `${p.kind}@${p.x},${p.y},${p.z}`).join(';');
    if (sig === this.sig) return;
    this.sig = sig;
    this.clear();
    this.count = list.length;
    this.chunks = pieceChunks(list);
    // One InstancedMesh per template part, big enough for every piece of that template; cull() picks which are in it.
    const n = new Map<string, number>();
    for (const p of list) {
      const t = pieceTemplate(p.kind);
      if (t) n.set(t, (n.get(t) ?? 0) + 1);
    }
    for (const [t, cap] of n) {
      for (const part of templateOf(t as NonNullable<ReturnType<typeof pieceTemplate>>)) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, cap);
        im.castShadow = false; // small pieces: no shadow pass (the phone triangle budget)
        im.receiveShadow = true;
        im.frustumCulled = false; // G2-1: the chunks in view are chosen in apply()
        this.parts.push({ im, t: t as PartMesh['t'], tint: part.tint });
        this.group.add(im);
      }
    }
    this.viewSig = '';
    this.apply();
  }

  /**
   * G2-1: only the pieces of chunks the view test needs go into the instanced meshes (same draw calls, fewer triangles); rewritten only
   * when that set of chunks changes. Call once a frame after the camera moved.
   */
  cull(needs: (box: THREE.Box3, casts: boolean) => boolean): void {
    this.needs = needs;
    this.apply();
  }

  private apply(): void {
    const keys: string[] = [];
    for (const [k, c] of this.chunks) if (!this.needs || this.needs(c.box, false)) keys.push(k);
    const vs = keys.join(';');
    if (vs === this.viewSig) return;
    this.viewSig = vs;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    const pos = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    const fill = new Map<PartMesh, number>();
    for (const pm of this.parts) fill.set(pm, 0);
    let drawn = 0;
    for (const k of keys)
      for (const p of this.chunks.get(k)!.pieces) {
        const t = pieceTemplate(p.kind);
        if (!t) continue;
        drawn++;
        const jx = t === 'flower' || t === 'reeds' ? (cellHash(p.x, p.z, 1) - 0.5) * 0.3 : 0;
        const jz = t === 'flower' || t === 'reeds' ? (cellHash(p.x, p.z, 2) - 0.5) * 0.3 : 0;
        q.setFromAxisAngle(up, Math.floor(cellHash(p.x, p.z, 3) * 4) * (Math.PI / 2) + (t === 'flower' ? cellHash(p.x, p.z, 4) : 0));
        m4.compose(pos.set(p.x + 0.5 + jx, p.y, p.z + 0.5 + jz), q, one);
        for (const pm of this.parts) {
          if (pm.t !== t) continue;
          const i = fill.get(pm)!;
          pm.im.setMatrixAt(i, m4);
          if (pm.tint) pm.im.setColorAt(i, col.set(paletteColor(FLOWER_COLORS[p.kind] ?? 'white')));
          fill.set(pm, i + 1);
        }
      }
    for (const pm of this.parts) {
      const c = fill.get(pm)!;
      pm.im.count = c;
      pm.im.visible = c > 0;
      pm.im.instanceMatrix.needsUpdate = true;
      if (pm.im.instanceColor) pm.im.instanceColor.needsUpdate = true;
    }
    this.drawnNow = drawn;
  }

  /** pieces = standing on the land, meshes = instanced meshes (draw calls at most), drawn = pieces in the chunks in view now. */
  stats(): { pieces: number; meshes: number; drawn: number } {
    return { pieces: this.count, meshes: this.group.children.length, drawn: this.drawnNow };
  }

  private clear(): void {
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      (c as THREE.InstancedMesh).dispose();
    }
    this.parts = [];
    this.chunks.clear();
    this.drawnNow = 0;
  }
}
