// OW1 GOLDEN REFERENCE (test only): the realm mesher exactly as it was before the worker (realmMesher.ts meshChunk, 2 Dec, lines 36-156),
// frozen so realmMeshGolden.test.ts can prove the new core (realmMeshCore.ts) makes the same faces, corners, colours and order.
// Do not change this file when the look changes on purpose: change the core and update the golden test's expectations instead.
import { DROP_LIP, levelTone, toneJitter } from '../blocks/heightReads.ts';
import { stairSteps } from '../blocks/stairGeo.ts';
import { getCell, inside, R_AIR as AIR, R_GRASS as GRASS, R_LAVA as LAVA, R_WATER as WATER, REALM_CHUNK, type RealmGrid, solidIdx } from '@pixel-hotel/shared';
import type { BlockColors, MeshArrays, MeshLook } from './realmMesher.ts';

const CHUNK = REALM_CHUNK;
const LAVA_TOP = 0.82;
type Rgb = readonly [number, number, number];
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
export function legacyMeshChunk(r: RealmGrid, cx: number, cz: number, look: MeshLook): { solid: MeshArrays; lava: MeshArrays } {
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
