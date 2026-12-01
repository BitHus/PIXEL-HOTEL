// VOXEL PROTOTYPE: one chunk of the realm as plain vertex arrays (pure, no three.js). Only faces that touch air (or lava) are made,
// each corner gets soft ambient occlusion and a vertex colour (grass sides use a painted tile: a green fringe over earth), so the whole
// realm is one material with no textures per block. Lava is a separate list: its top sits a little lower and it glows (chunks.ts).
import { DROP_LIP, levelTone, toneJitter } from '../three/blocks/heightReads.ts';
import { getCell, inside, R_AIR as AIR, R_GRASS as GRASS, R_LAVA as LAVA, type RealmGrid as Realm, solidIdx } from '@pixel-hotel/shared';

export const CHUNK = 16;
/** The lava surface sits this high in its cell (a liquid, below the rim). */
export const LAVA_TOP = 0.82;

export type Rgb = readonly [number, number, number];
export interface BlockColors {
  top: Rgb;
  side: Rgb;
  /** Grass: the sides use the painted grass-side tile of the atlas (green fringe over earth) instead of a tint. */
  sideTile?: boolean;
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
const AO = [1, 0.84, 0.7, 0.56];

function empty(): MeshArrays {
  return { pos: [], nrm: [], col: [], uv: [], idx: [] };
}

/** The faces of chunk (cx, cy, cz): `solid` = grass, dirt, stone; `lava` = the lava. */
export function meshChunk(r: Realm, cx: number, cy: number, cz: number, colors: Readonly<Record<number, BlockColors>>): { solid: MeshArrays; lava: MeshArrays } {
  const out = { solid: empty(), lava: empty() };
  const x0 = cx * CHUNK;
  const y0 = cy * CHUNK;
  const z0 = cz * CHUNK;
  const occ = (x: number, y: number, z: number): number => (solidIdx(r, getCell(r, x, y, z)) ? 1 : 0);
  for (let y = y0; y < Math.min(y0 + CHUNK, r.h); y++)
    for (let z = z0; z < Math.min(z0 + CHUNK, r.d); z++)
      for (let x = x0; x < Math.min(x0 + CHUNK, r.w); x++) {
        const id = getCell(r, x, y, z);
        if (id === AIR) continue;
        const isLava = id === LAVA;
        const m = isLava ? out.lava : out.solid;
        const col = colors[id]!;
        // Height reads (heightReads.ts): each level a little lighter, a small tone jitter per block.
        const j = toneJitter(x, y, z) * levelTone(y);
        const capped = solidIdx(r, getCell(r, x, y + 1, z));
        const lavaTop = isLava && getCell(r, x, y + 1, z) !== LAVA ? LAVA_TOP : 1;
        for (const f of FACES) {
          const nb = getCell(r, x + f.n[0], y + f.n[1], z + f.n[2]);
          if (isLava ? nb !== AIR : solidIdx(r, nb)) continue;
          const ax = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
          const t1 = ax === 0 ? 2 : 0;
          const t2 = ax === 1 ? 2 : 1;
          const base = m.pos.length / 3;
          const ao: number[] = [];
          for (const c of f.c) {
            const p = [x + c[0], y + (c[1] === 1 ? lavaTop : 0), z + c[2]];
            m.pos.push(p[0]!, p[1]!, p[2]!);
            m.nrm.push(f.n[0], f.n[1], f.n[2]);
            const tile = id === GRASS && f.n[1] === 0 && !!col.sideTile;
            // The atlas (chunks.ts): left half = the grey bevel tinted by the vertex colour, right half = the painted grass side.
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

/** The first block (solid or lava) a ray meets, and the face it enters through (voxel DDA). `skip` blocks are looked through. */
export function rayBlock(
  r: Realm,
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
