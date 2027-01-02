// REALM MESHER (B1 S3; moved from the /voxel.html prototype mesher.ts): one COLUMN CHUNK of the realm (REALM_CHUNK x REALM_H x
// REALM_CHUNK) as plain vertex arrays (pure, no three.js). Only faces that touch air (or lava, or a stairs block) are made, each corner
// gets soft ambient occlusion and a vertex colour (grass sides use the painted tile of the atlas), so the whole realm is ONE material.
// A stairs block ("<id>@<facing>") is two step boxes turned to its facing (it rises toward FACING_VEC[facing], like the room stairs).
// Lava is a separate list: its top sits a little lower and it glows (realmChunks.ts).
// OW1: the face maths live in realmMeshCore.ts (pure, shared with the mesh worker realmMeshWorker.ts); this file reads the grid into a
// padded SLAB and a LOOK TABLE (chunkSlab, lookTable) and keeps the grid helpers (touchedChunks, rayBlock).
import { stairSteps } from '../blocks/stairGeo.ts';
import { getCell, inside, isRoofKind, KIND_SOLID, R_AIR as AIR, R_WATER as WATER, REALM_CHUNK, REALM_GEN_PLATE, type RealmGrid } from '@pixel-hotel/shared';
import { AO, type ChunkSlab, FORM_FIND, FORM_POST, FORM_SLAB, LAVA_TOP, type LookTable, type MeshArrays, meshSlab, SLAB_W } from './realmMeshCore.ts';

export { AO, LAVA_TOP, type MeshArrays };
export const CHUNK = REALM_CHUNK;

export type Rgb = readonly [number, number, number];
export interface BlockColors {
  top: Rgb;
  side: Rgb;
  /** Grass: the sides use the painted grass-side tile of the atlas (green fringe over earth) instead of a tint. */
  sideTile?: boolean;
}

/** What the mesher needs to know about a palette index: its colours and, for a stairs block, its facing (0..3; null = a full cube). */
export interface MeshLook {
  color(idx: number): BlockColors;
  stair(idx: number): number | null;
  /** SH4: true for a see-through glass kind (absent = none). */
  glass?(idx: number): boolean;
  /** SPLICE TREE S4: 'slab' = a half block, 'post' = a pillar, 'find' = a placed wild find (BIG-LAND-4), null = a cube (absent = none). */
  shape?(idx: number): 'slab' | 'post' | 'find' | null;
}

const STEPS = Float64Array.from(stairSteps(1, 1).flatMap((s) => [s.cx, s.cy, s.cz, s.sx, s.sy, s.sz]));

/** OW1: the look of every palette index, read once (solid flag, stair facing, colours) for the core and the worker. Only indices that can
 * hold a block are asked (non-air, non-water, in the palette or flagged), as the old mesher only asked for cells it drew. */
export function lookTable(r: RealmGrid, look: MeshLook): LookTable {
  const t: LookTable = { solid: new Uint8Array(256), stair: new Int8Array(256).fill(-1), col: new Float64Array(256 * 6), sideTile: new Uint8Array(256), steps: STEPS };
  if (look.glass) t.glass = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    t.solid[i] = (r.flags[i]! & KIND_SOLID) !== 0 ? 1 : 0;
    if (i === AIR || i === WATER || (i >= r.palette.length && r.flags[i] === 0)) continue;
    const kind = r.palette[i];
    if (kind && isRoofKind(kind)) {
      (t.roof ??= new Uint8Array(256))[i] = 1;
      t.stair[i] = Number(kind.slice(-1));
    } else {
      t.stair[i] = look.stair(i) ?? -1;
    }
    const c = look.color(i);
    t.col.set([c.top[0], c.top[1], c.top[2], c.side[0], c.side[1], c.side[2]], i * 6);
    t.sideTile[i] = c.sideTile ? 1 : 0;
    if (t.glass && t.stair[i]! < 0 && look.glass!(i)) t.glass[i] = 1;
    const shape = t.stair[i]! < 0 ? look.shape?.(i) : null;
    if (shape) (t.form ??= new Uint8Array(256))[i] = shape === 'slab' ? FORM_SLAB : shape === 'find' ? FORM_FIND : FORM_POST;
  }
  return t;
}

/** OW1: column chunk (cx, cz) plus a one-cell border, read through the grid's window rules (outside the window = air). */
export function chunkSlab(r: RealmGrid, cx: number, cz: number): ChunkSlab {
  const cells = new Uint8Array(SLAB_W * SLAB_W * r.h);
  const x0 = cx * CHUNK - 1;
  const z0 = cz * CHUNK - 1;
  for (let y = 0; y < r.h; y++)
    for (let dz = 0; dz < SLAB_W; dz++) {
      const z = z0 + dz;
      const row = (y * SLAB_W + dz) * SLAB_W;
      // A row wholly inside the window is one copy; rows at the window's edge go cell by cell.
      if (z >= r.z0 && z < r.z0 + r.size && x0 >= r.x0 && x0 + SLAB_W <= r.x0 + r.size) {
        const from = (y * r.d + z) * r.w + x0;
        cells.set(r.cells.subarray(from, from + SLAB_W), row);
      } else for (let dx = 0; dx < SLAB_W; dx++) cells[row + dx] = getCell(r, x0 + dx, y, z);
    }
  // LAND PLATE S2: a gen 3 plate draws its y 0 as the studded plate (plate3d.ts), not as blocks.
  return r.gen === REALM_GEN_PLATE ? { cx, cz, h: r.h, cells, from: 1 } : { cx, cz, h: r.h, cells };
}

/** The faces of column chunk (cx, cz) over the full height: `solid` = every block (stairs too), `lava` = the lava (world coordinates). */
export function meshChunk(r: RealmGrid, cx: number, cz: number, look: MeshLook): { solid: MeshArrays; lava: MeshArrays; glass: MeshArrays } {
  return meshSlab(chunkSlab(r, cx, cz), lookTable(r, look));
}

/** The column chunks whose mesh a change at block (x, z) touches: its own, and the neighbour across an edge it lies on (faces, AO). */
export function touchedChunks(x: number, z: number): { cx: number; cz: number }[] {
  const cx = Math.floor(x / CHUNK);
  const cz = Math.floor(z / CHUNK);
  const lx = x - cx * CHUNK;
  const lz = z - cz * CHUNK;
  const out = [{ cx, cz }];
  const dxs = lx === 0 ? [-1] : lx === CHUNK - 1 ? [1] : [];
  const dzs = lz === 0 ? [-1] : lz === CHUNK - 1 ? [1] : [];
  for (const dx of dxs) out.push({ cx: cx + dx, cz });
  for (const dz of dzs) out.push({ cx, cz: cz + dz });
  // A corner block also shades the diagonal chunk's corner (AO).
  for (const dx of dxs) for (const dz of dzs) out.push({ cx: cx + dx, cz: cz + dz });
  return out;
}

/** The first block (solid or lava) a ray meets, and the face it enters through (voxel DDA). `skip` blocks are looked through. */
export function rayBlock(
  r: RealmGrid,
  o: readonly [number, number, number],
  d: readonly [number, number, number],
  maxDist: number,
  skip: (x: number, y: number, z: number) => boolean = () => false,
): { x: number; y: number; z: number; n: [number, number, number]; dist: number } | null {
  const p = [Math.floor(o[0]), Math.floor(o[1]), Math.floor(o[2])];
  const step = d.map((v) => (v > 0 ? 1 : -1));
  const tDelta = d.map((v) => (v === 0 ? Infinity : Math.abs(1 / v)));
  const tMax = d.map((v, i) => (v === 0 ? Infinity : ((v > 0 ? p[i]! + 1 - o[i]! : o[i]! - p[i]!) * tDelta[i]!)));
  let n: [number, number, number] = [0, 0, 0];
  let t = 0;
  while (t <= maxDist) {
    const id = getCell(r, p[0]!, p[1]!, p[2]!);
    if (inside(r, p[0]!, p[1]!, p[2]!) && id !== AIR && !skip(p[0]!, p[1]!, p[2]!)) return { x: p[0]!, y: p[1]!, z: p[2]!, n, dist: t };
    const a = tMax[0]! < tMax[1]! ? (tMax[0]! < tMax[2]! ? 0 : 2) : tMax[1]! < tMax[2]! ? 1 : 2;
    t = tMax[a]!;
    tMax[a] = tMax[a]! + tDelta[a]!;
    p[a] = p[a]! + step[a]!;
    n = [0, 0, 0];
    n[a] = -step[a]!;
  }
  return null;
}
