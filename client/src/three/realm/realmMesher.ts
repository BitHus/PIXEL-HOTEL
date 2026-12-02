// REALM MESHER (B1 S3; moved from the /voxel.html prototype mesher.ts): one COLUMN CHUNK of the realm (REALM_CHUNK x REALM_H x
// REALM_CHUNK) as plain vertex arrays (pure, no three.js). Only faces that touch air (or lava, or a stairs block) are made, each corner
// gets soft ambient occlusion and a vertex colour (grass sides use the painted tile of the atlas), so the whole realm is ONE material.
// A stairs block ("<id>@<facing>") is two step boxes turned to its facing (it rises toward FACING_VEC[facing], like the room stairs).
// Lava is a separate list: its top sits a little lower and it glows (realmChunks.ts).
import { DROP_LIP, levelTone, toneJitter } from '../blocks/heightReads.ts';
import { stairSteps } from '../blocks/stairGeo.ts';
import { getCell, inside, R_AIR as AIR, R_GRASS as GRASS, R_LAVA as LAVA, R_WATER as WATER, REALM_CHUNK, type RealmGrid, solidIdx } from '@pixel-hotel/shared';

export const CHUNK = REALM_CHUNK;
/** The lava surface sits this high in its cell (a liquid, below the rim). */
export const LAVA_TOP = 0.82;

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
}

export interface MeshArrays {
  pos: number[];
  nrm: number[];
  col: number[];
  uv: number[];
  idx: number[];
}

const FACES: readonly { n: readonly [number, number, number]; c: readonly (readonly [number, number, number])[] }[] = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];
/** Corner brightness by occlusion count (0 = fully open). */
export const AO = [1, 0.84, 0.7, 0.56];

function empty(): MeshArrays {
  return { pos: [], nrm: [], col: [], uv: [], idx: [] };
}

/** A full cube: neighbours never draw the face that touches it (a stairs block is no full cube, lava neither). */
function opaque(r: RealmGrid, look: MeshLook, idx: number): boolean {
  return solidIdx(r, idx) && look.stair(idx) === null;
}

/** The two step boxes of a stairs block in cell space (0..1), turned to `facing` (it rises toward FACING_VEC[facing]). */
function stairQuads(m: MeshArrays, x: number, y: number, z: number, facing: number, col: BlockColors, tone: number): void {
  // three.js rotation.y by stairYaw(facing) = -facing * 90 degrees about the cell's middle.
  const a = -facing * (Math.PI / 2);
  const ca = Math.round(Math.cos(a));
  const sa = Math.round(Math.sin(a));
  const rot = (px: number, pz: number): [number, number] => [px * ca + pz * sa, -px * sa + pz * ca];
  for (const s of stairSteps(1, 1)) {
    const lo = [s.cx - s.sx / 2, s.cy - s.sy / 2 + 0.5, s.cz - s.sz / 2];
    const hi = [s.cx + s.sx / 2, s.cy + s.sy / 2 + 0.5, s.cz + s.sz / 2];
    for (const f of FACES) {
      const base = m.pos.length / 3;
      const [nx, nz] = rot(f.n[0], f.n[2]);
      for (const c of f.c) {
        const px = c[0] ? hi[0]! : lo[0]!;
        const py = c[1] ? hi[1]! : lo[1]!;
        const pz = c[2] ? hi[2]! : lo[2]!;
        const [rx, rz] = rot(px, pz);
        m.pos.push(x + 0.5 + rx, y + py, z + 0.5 + rz);
        m.nrm.push(nx, f.n[1], nz);
        const ax = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
        const t1 = ax === 0 ? 2 : 0;
        const t2 = ax === 1 ? 2 : 1;
        m.uv.push(0.01 + c[t1]! * 0.48, c[t2]!);
        const rgb = f.n[1] === 1 ? col.top : col.side;
        const shade = tone * (f.n[1] === -1 ? 0.6 : 1);
        m.col.push(rgb[0] * shade, rgb[1] * shade, rgb[2] * shade);
      }
      m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
}

/** The faces of column chunk (cx, cz) over the full height: `solid` = every block (stairs too), `lava` = the lava. */
export function meshChunk(r: RealmGrid, cx: number, cz: number, look: MeshLook): { solid: MeshArrays; lava: MeshArrays } {
  const out = { solid: empty(), lava: empty() };
  const x0 = cx * CHUNK;
  const z0 = cz * CHUNK;
  const occ = (x: number, y: number, z: number): number => (opaque(r, look, getCell(r, x, y, z)) ? 1 : 0);
  for (let y = 0; y < r.h; y++)
    for (let z = z0; z < Math.min(z0 + CHUNK, r.d); z++)
      for (let x = x0; x < Math.min(x0 + CHUNK, r.w); x++) {
        if (!inside(r, x, y, z)) continue;
        const id = getCell(r, x, y, z);
        // W6: pond water is drawn by pondWater3d.ts (one surface); the faces round it are made like faces to air.
        if (id === AIR || id === WATER) continue;
        const isLava = id === LAVA;
        const m = isLava ? out.lava : out.solid;
        const col = look.color(id);
        // Height reads (heightReads.ts): each level a little lighter, a small tone jitter per block.
        const j = toneJitter(x, y, z) * levelTone(y);
        const facing = isLava ? null : look.stair(id);
        if (facing !== null) {
          stairQuads(m, x, y, z, facing, col, j);
          continue;
        }
        const capped = opaque(r, look, getCell(r, x, y + 1, z));
        const lavaTop = isLava && getCell(r, x, y + 1, z) !== LAVA ? LAVA_TOP : 1;
        for (const f of FACES) {
          const nb = getCell(r, x + f.n[0], y + f.n[1], z + f.n[2]);
          if (isLava ? nb !== AIR : opaque(r, look, nb)) continue;
          const ax = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
          const t1 = ax === 0 ? 2 : 0;
          const t2 = ax === 1 ? 2 : 1;
          const base = m.pos.length / 3;
          const ao: number[] = [];
          for (const c of f.c) {
            m.pos.push(x + c[0], y + (c[1] === 1 ? lavaTop : 0), z + c[2]);
            m.nrm.push(f.n[0], f.n[1], f.n[2]);
            const tile = id === GRASS && f.n[1] === 0 && !!col.sideTile;
            // The atlas (realmChunks.ts): left half = the grey bevel tinted by the vertex colour, right half = the painted grass side.
            m.uv.push((tile ? 0.51 : 0.01) + c[t1]! * 0.48, c[t2]!);
            // Occlusion from the three blocks around this corner in the layer the face looks into.
            const o = [x + f.n[0], y + f.n[1], z + f.n[2]];
            const s1 = [...o];
            const s2 = [...o];
            s1[t1] = s1[t1]! + (c[t1]! * 2 - 1);
            s2[t2] = s2[t2]! + (c[t2]! * 2 - 1);
            const k = [...s1];
            k[t2] = k[t2]! + (c[t2]! * 2 - 1);
            const a1 = occ(s1[0]!, s1[1]!, s1[2]!);
            const a2 = occ(s2[0]!, s2[1]!, s2[2]!);
            const n = isLava ? 0 : a1 && a2 ? 3 : a1 + a2 + occ(k[0]!, k[1]!, k[2]!);
            ao.push(n);
            const rgb: Rgb = tile ? [1, 1, 1] : f.n[1] === 1 ? col.top : col.side;
            // Dark lip on every drop edge: the top of an exposed side face, and the rim of a top face that has air beside it.
            let lip = 1;
            if (!isLava) {
              if (f.n[1] === 0 && c[1] === 1 && !capped) lip = DROP_LIP.side;
              else if (f.n[1] === 1 && (!solidIdx(r, getCell(r, x + (c[0] * 2 - 1), y, z)) || !solidIdx(r, getCell(r, x, y, z + (c[2] * 2 - 1))))) lip = DROP_LIP.top;
            }
            const shade = AO[n]! * j * lip * (f.n[1] === -1 ? 0.6 : 1);
            m.col.push(rgb[0] * shade, rgb[1] * shade, rgb[2] * shade);
          }
          // Split the quad along the brighter diagonal (no dark streaks across a lit face).
          if (ao[0]! + ao[2]! > ao[1]! + ao[3]!) m.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
          else m.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
  return out;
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
): { x: number; y: number; z: number; n: [number, number, number] } | null {
  const p = [Math.floor(o[0]), Math.floor(o[1]), Math.floor(o[2])];
  const step = d.map((v) => (v > 0 ? 1 : -1));
  const tDelta = d.map((v) => (v === 0 ? Infinity : Math.abs(1 / v)));
  const tMax = d.map((v, i) => (v === 0 ? Infinity : ((v > 0 ? p[i]! + 1 - o[i]! : o[i]! - p[i]!) * tDelta[i]!)));
  let n: [number, number, number] = [0, 0, 0];
  let t = 0;
  while (t <= maxDist) {
    const id = getCell(r, p[0]!, p[1]!, p[2]!);
    if (inside(r, p[0]!, p[1]!, p[2]!) && id !== AIR && !skip(p[0]!, p[1]!, p[2]!)) return { x: p[0]!, y: p[1]!, z: p[2]!, n };
    const a = tMax[0]! < tMax[1]! ? (tMax[0]! < tMax[2]! ? 0 : 2) : tMax[1]! < tMax[2]! ? 1 : 2;
    t = tMax[a]!;
    tMax[a] = tMax[a]! + tDelta[a]!;
    p[a] = p[a]! + step[a]!;
    n = [0, 0, 0];
    n[a] = -step[a]!;
  }
  return null;
}
