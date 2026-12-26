// REALM WATER 3D (STATUS NEXT 4; rules shared/src/realm/water.ts, NOTES REALM WATER 3D): EVERY water cell of the realm grid (natural:
// the W6 pond, gen 2 lake / river / sea; placed: realm.water laid back by decodeRealm / syncChunks) drawn as see-through water, one mesh
// per column chunk with ONE shared material (so a 24 x 24 land adds at most 4 draw calls; empty chunks add none):
// - a TOP quad per column whose cell above is air, WATER_TOP up in the cell (the W6 pond height, where the bobber floats);
// - SIDE quads where a water cell meets air (a pour on a ledge, a stepped bank); water against a block or water draws nothing;
// - a gentle wave in the vertex shader (aWave = 1 on surface corners, sides follow so no crack opens), 0 with reduced motion;
// - a thin shore foam along every top edge that meets a non-water column (aEdges: +x, -x, +z, -z flags per quad; the shader measures the
//   distance to the nearest flagged edge inside the cell, so a 1-column puddle gets a ring, not a white tile) and a slow shimmer.
// - CALM LOOK (artist 3 Dec, tester 3 Dec item 8 "flat bright blue"): a soft DEPTH TINT (aDeep per corner: light teal at the banks, a
//   deeper blue toward the middle and over deep columns; see-through at the banks, fuller in the middle), a wider bank foam with a
//   second faint ring that drifts in and out, and slow light streaks; with reduced motion every one of them stands still.
// Meshing is plain loops over the chunk (16 x 16 x REALM_H getCell, well under a millisecond), so it runs here on the main thread and
// not in the OW1 worker: only chunks whose water changed are rebuilt (dirtyChunk), at most MAX_PER_FLUSH a frame after the first build.
// Water is never walkable (shared walk.ts: not solid, never stood in); this file only draws.
// WT1 (7 Dec): the look itself (tint, foam, shimmer, caustics, glints, night) is the ONE shared water material, fx/waterLook3d.ts;
// this file keeps the meshing and hands the shader its bank flags, depth corners and wave. The W6 pond is one of these water cells
// (its old second surface, pondWater3d.ts, drew it twice and is gone).
import * as THREE from 'three';
import { streamView } from './streamView.ts';
import { realmFlowNextChange, realmWaterFlow, type RealmState, getCell, inside, R_AIR, R_WATER, REALM_CHUNK, REALM_POND_WATER_TOP, type RealmGrid } from '@pixel-hotel/shared';
import { BANK_AROUND, bankAt, bankLines } from './landBank.ts';
import { groundOf } from './realmLooks.ts';
import { createWaterLook, tagWater, WATER_WAVE } from '../fx/waterLook3d.ts';

export { WATER_WAVE };
/** The water surface sits this far up in its top cell (the W6 pond's height: bobbers, casts and the old pond agree). */
export const WATER_TOP = REALM_POND_WATER_TOP;
/** How far (columns) the depth tint reaches from a bank before the water reads fully deep. */
const DEEP_REACH = 3;
/** Side faces are this much darker than the top (they read as depth). */
export const WATER_SIDE_SHADE = 0.72;
/** After the first build, at most this many chunks are re-meshed per frame. */
const MAX_PER_FLUSH = 4;

/** One chunk's water geometry (world coordinates). Pure: tested in water3d.test.ts. */
export interface WaterMesh {
  pos: number[];
  nrm: number[];
  /** Per vertex: 1 = a surface corner that waves, 0 = a fixed one (a thin running film waves less: its height share). */
  wave: number[];
  /** Per vertex, 4 values: the quad's +x, -x, +z, -z top edge meets the shore (1, foam) or more water (0). Sides: 0. */
  edges: number[];
  /** Per vertex: the light (1 top, WATER_SIDE_SHADE sides). */
  shade: number[];
  /** Per vertex, 4 values (the same on all 4 corners of a quad): how deep the cell's corners (x0z0, x0z1, x1z1, x1z0) read, 0 = shallow
   *  (at a bank) .. 1 = deep (far from every bank or over a deep column). The shader blends them by the spot in the cell (bilinear), so
   *  the tint runs smoothly over cell borders without the triangle seams of a per-vertex value. Sides: 0.6. */
  deep: number[];
  /** BIG-LAND-1b: per vertex, 2 values: the downhill way (x, z) of a sloped running surface, length = how steep (0 = still water: no ripple). */
  flow: number[];
  /** BIG-LAND-1b: per vertex: 1 = a falling stream face (the drip: streaks running down), 0 = water. */
  kind: number[];
  /** LAND BANK 25 DEC: per vertex: blocks past the waterline of a sloping bank (landBank.ts; below 0 = under the ground), 9 = no such bank here. */
  line: number[];
  idx: number[];
}

/** BIG-LAND-1b: what the mesher knows of running water (streamView.flowAt): its level and whether water falls into it. */
export type FlowAt = (x: number, y: number, z: number) => { level: number; falling?: true } | undefined;

/** A running cell of this level reads as full as still water (WATER_TOP); level 1 is the thin film. */
export const FLOW_FULL_LEVEL = 5;
/** The thin film's share of WATER_TOP (level 1). */
export const FLOW_FILM = 0.15;
/** WATER CUT-AWAY (tester 19 Dec B item 6): on the land, water that stands between the avatar and the camera above the feet (a poured
 *  source on flat ground is a near-full cell of water) goes nearly clear in the same tube as the blocks' cut-away (realmChunks CUT_RADIUS),
 *  so the avatar never stands half hidden behind it. Water is see-through, so it FADES (alpha x WATER_CUT_ALPHA, soft edge) instead of
 *  being cut out; lakes and ponds whose surface lies at or below the feet never fade. The tube's axis starts WATER_CUT_DROP below the
 *  blocks' (chest) point, at the avatar's legs, which is what a low water cell hides. */
export const WATER_CUT_ALPHA = 0.18;
export const WATER_CUT_ABOVE = 0.05;
export const WATER_CUT_DROP = 0.5;
export const WATER_CUT_START = 0.3;
export const WATER_CUT_SOFT = 0.3;

/** The cut-away uniforms the land shares with its blocks (realmChunks CutUniforms: uCut = the chest point, uCam = toward the camera
 *  (unit), uFeet, uR = the tube radius). */
export interface WaterCut {
  uCut: { value: THREE.Vector3 };
  uCam: { value: THREE.Vector3 };
  uFeet: { value: number };
  uR: { value: number };
}

/** The alpha factor the water shader gives a fragment at world `p` (the GLSL below does the same sum; tested in water3d.test.ts). */
export function waterCutAlpha(p: THREE.Vector3Like, chest: THREE.Vector3Like, toCam: THREE.Vector3Like, feetY: number, r: number): number {
  if (p.y <= feetY + WATER_CUT_ABOVE) return 1;
  const vx = p.x - chest.x;
  const vy = p.y - (chest.y - WATER_CUT_DROP);
  const vz = p.z - chest.z;
  const t = vx * toCam.x + vy * toCam.y + vz * toCam.z;
  if (t <= WATER_CUT_START) return 1;
  const edge = r - Math.hypot(vx - toCam.x * t, vy - toCam.y * t, vz - toCam.z * t);
  const x = Math.max(0, Math.min(1, edge / WATER_CUT_SOFT));
  const k = x * x * (3 - 2 * x);
  return 1 - k * (1 - WATER_CUT_ALPHA);
}

const WATER_CUT_GLSL = `
    if (vWaterPos.y > uFeet + ${WATER_CUT_ABOVE.toFixed(2)}) {
      vec3 cv = vWaterPos - (uCut - vec3(0.0, ${WATER_CUT_DROP.toFixed(2)}, 0.0));
      float ct = dot(cv, uCam);
      if (ct > ${WATER_CUT_START.toFixed(2)}) {
        float ck = smoothstep(0.0, ${WATER_CUT_SOFT.toFixed(2)}, uR - length(cv - uCam * ct));
        diffuseColor.a *= 1.0 - ck * ${(1 - WATER_CUT_ALPHA).toFixed(2)};
      }
    }`;

/** A falling stream is drawn as a narrower column: this far in from each side of its cell. */
export const FALL_INSET = 0.22;

/** How high (in its cell) a running cell of `level` stands: the thin film at level 1 up to WATER_TOP at FLOW_FULL_LEVEL. */
export function flowTop(level: number): number {
  const f = Math.min(1, FLOW_FILM + ((1 - FLOW_FILM) * (Math.max(1, level) - 1)) / (FLOW_FULL_LEVEL - 1));
  return f >= 1 ? WATER_TOP : WATER_TOP * f;
}

const isWater = (g: RealmGrid, x: number, y: number, z: number): boolean => getCell(g, x, y, z) === R_WATER;

/** The four sides: dx, dz, and the two corners of that face in cell space (x, z offsets from the cell's min corner). */
const SIDES = [
  { dx: 1, dz: 0, a: [1, 0], b: [1, 1] },
  { dx: -1, dz: 0, a: [0, 1], b: [0, 0] },
  { dx: 0, dz: 1, a: [1, 1], b: [0, 1] },
  { dx: 0, dz: -1, a: [0, 0], b: [1, 0] },
] as const;

/**
 * The water of column chunk (cx, cz): top quads, side quads where water meets air (see the file head).
 * BIG-LAND-1b: with `flowAt` (the running stream), a running cell's surface stands by its LEVEL (flowTop: a thin film at the edge, as
 * full as a pond near its source), every surface corner is the mean of the surfaces around it (so a stream slopes smoothly and never
 * cracks), a sloped top carries its downhill way (the ripple) and a cell water FALLS into is a narrow column of drip faces; the cell a
 * fall lands in has its own pool surface. `openSea` = the sea runs on past the window (openSea3d.ts): no outer side faces.
 * Without `flowAt` (or for still water) nothing changes: every surface sits at WATER_TOP.
 */
export function meshWater(g: RealmGrid, cx: number, cz: number, flowAt?: FlowAt, openSea = false): WaterMesh {
  const m: WaterMesh = { pos: [], nrm: [], wave: [], edges: [], shade: [], deep: [], flow: [], kind: [], line: [], idx: [] };
  const x0 = cx * REALM_CHUNK;
  const z0 = cz * REALM_CHUNK;
  const quad = (
    c: readonly (readonly [number, number, number])[],
    n: readonly [number, number, number],
    wave: readonly number[],
    edges: readonly number[],
    shade: number,
    deep: readonly number[],
    flow: readonly [number, number] = [0, 0],
    kind = 0,
  ): void => {
    const b = m.pos.length / 3;
    for (let i = 0; i < 4; i++) {
      m.pos.push(c[i]![0], c[i]![1], c[i]![2]);
      m.nrm.push(n[0], n[1], n[2]);
      m.wave.push(wave[i]!);
      m.edges.push(edges[0]!, edges[1]!, edges[2]!, edges[3]!);
      m.shade.push(shade);
      m.deep.push(deep[0]!, deep[1]!, deep[2]!, deep[3]!);
      m.flow.push(flow[0], flow[1]);
      m.kind.push(kind);
      m.line.push(9);
    }
    m.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const flow = (x: number, y: number, z: number) => (flowAt ? flowAt(x, y, z) : undefined);
  /** A cell water falls through (a falling cell with more falling water under it): only its narrow column is drawn. */
  const midFall = (x: number, y: number, z: number): boolean => !!flow(x, y, z)?.falling && !!flow(x, y - 1, z)?.falling && isWater(g, x, y - 1, z);
  /** Water whose surface shows: open air above it, or a fall coming down into it. */
  const hasSurf = (x: number, y: number, z: number): boolean => {
    if (!isWater(g, x, y, z) || midFall(x, y, z)) return false;
    const above = getCell(g, x, y + 1, z);
    return above === R_AIR || (above === R_WATER && !!flow(x, y + 1, z)?.falling);
  };
  /** The surface height of a water cell inside its cell: a running cell by its level, still water at WATER_TOP. */
  const ownTop = (x: number, y: number, z: number): number => {
    const f = flow(x, y, z);
    return f ? flowTop(f.level) : WATER_TOP;
  };
  /** A surface corner (x, z) at level y: the mean surface of the (up to 4) surface cells around it, so neighbours share it exactly. */
  const cornerCache = new Map<number, number>();
  const corner = (x: number, y: number, z: number): number => {
    const k = (y * (g.d + 1) + z) * (g.w + 1) + x;
    const hit = cornerCache.get(k);
    if (hit !== undefined) return hit;
    let sum = 0;
    let n = 0;
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (const [ox, oz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]] as const) {
      if (!inside(g, x + ox, 0, z + oz) || !hasSurf(x + ox, y, z + oz)) continue;
      const t = ownTop(x + ox, y, z + oz);
      sum += t;
      n++;
      lo = Math.min(lo, t);
      hi = Math.max(hi, t);
    }
    const v = n === 0 ? WATER_TOP : lo === hi ? lo : sum / n;
    cornerCache.set(k, v);
    return v;
  };
  /** A surface corner's wave share: full on still water, less on a thin film (so a film never dips through its bed). */
  const waveOf = (h: number): number => Math.min(1, Math.round((h / WATER_TOP) * 1000) / 1000);
  /** 1 when column (x, z) holds no water at level y (that edge is a shore). */
  // Past the window's edge (the gen 2 sea runs off it) is open sea: no foam line along the edge of the land.
  const shoreAt = (x: number, y: number, z: number): number => (!inside(g, x, 0, z) || isWater(g, x, y, z) ? 0 : 1);
  /** How deep cell (x, y, z) reads, 0..1: its distance to the nearest bank at level y (up to DEEP_REACH, past the window = water) and
   *  how many water cells stand under it. Not water = 0 (a corner on a bank stays shallow). A running film reads shallow. Cached per call. */
  const deepCache = new Map<number, number>();
  const deepAt = (x: number, y: number, z: number): number => {
    const k = (y * g.d + z) * g.w + x;
    const hit = deepCache.get(k);
    if (hit !== undefined) return hit;
    let v = openSea && !inside(g, x, 0, z) ? 1 : 0;
    if (inside(g, x, 0, z) && isWater(g, x, y, z)) {
      let sd = DEEP_REACH + 1;
      for (let r = 1; r <= DEEP_REACH && sd > DEEP_REACH; r++)
        for (let dz = -r; dz <= r && sd > DEEP_REACH; dz++)
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
            if (shoreAt(x + dx, y, z + dz)) {
              sd = r;
              break;
            }
          }
      let n = 0;
      for (let yy = y - 1; yy > 0 && n < 3 && isWater(g, x, yy, z); yy--) n++;
      v = Math.min(1, (sd - 1) / DEEP_REACH + n * 0.25);
      const f = flow(x, y, z);
      if (f && !f.falling) v = Math.min(v, (Math.max(1, f.level) - 1) * 0.12);
    }
    deepCache.set(k, v);
    return v;
  };
  /** A top corner (x, z): the mean of the four cells around it, so the tint runs smoothly over cell borders. */
  const deepCorner = (x: number, y: number, z: number): number => (deepAt(x - 1, y, z - 1) + deepAt(x, y, z - 1) + deepAt(x - 1, y, z) + deepAt(x, y, z)) / 4;
  // LAND BANK 25 DEC: natural ground beside still water slopes into it (realmMeshCore.ts bankQuads draws that slope). Such a cell's surface is
  // cut on the same grid lines, so the foam lies exactly along the line where the slope goes under.
  const bankKind = g.palette.map((k) => groundOf(k) > 0);
  const bankLand = (x: number, y: number, z: number): boolean => inside(g, x, 0, z) && bankKind[getCell(g, x, y, z)] === true;
  const banked = (x: number, y: number, z: number): boolean =>
    inside(g, x, 0, z) && isWater(g, x, y, z) && getCell(g, x, y + 1, z) === R_AIR && !flow(x, y, z) && BANK_AROUND.some(([dx, dz]) => bankLand(x + dx, y, z + dz)) &&
    !BANK_AROUND.some(([dx, dz]) => flow(x + dx, y, z + dz)) // a pour that runs off keeps its own sloped surface;
  /** The wave is still along a cut cell: a cut edge and an uncut one beside it stay one line. */
  const stillCorner = (x: number, y: number, z: number): boolean => banked(x - 1, y, z - 1) || banked(x, y, z - 1) || banked(x - 1, y, z) || banked(x, y, z);
  const bankTop = (x: number, y: number, z: number, edges: readonly number[], deep: readonly number[]): void => {
    const land = BANK_AROUND.map(([dx, dz]) => bankLand(x + dx, y, z + dz));
    const [U, V] = bankLines(land, false);
    const n = U.length;
    const out = V.flatMap((v) => U.map((u) => bankAt(land, x, z, u, v, WATER_TOP).out));
    const slot = new Int32Array(out.length).fill(-1);
    const vertex = (i: number): number => {
      if (slot[i]! >= 0) return slot[i]!;
      m.pos.push(x + U[i % n]!, y + WATER_TOP, z + V[Math.floor(i / n)]!);
      m.nrm.push(0, 1, 0);
      m.wave.push(0);
      m.edges.push(edges[0]!, edges[1]!, edges[2]!, edges[3]!);
      m.shade.push(1);
      m.deep.push(deep[0]!, deep[1]!, deep[2]!, deep[3]!);
      m.flow.push(0, 0);
      m.kind.push(0);
      m.line.push(out[i]!);
      return (slot[i] = m.pos.length / 3 - 1);
    };
    for (let r = 0; r + 1 < V.length; r++)
      for (let c = 0; c + 1 < n; c++) {
        const i = r * n + c;
        if (Math.max(out[i]!, out[i + 1]!, out[i + n]!, out[i + n + 1]!) < -0.02) continue; // wholly under the ground
        const [p, q, s, o] = [vertex(i), vertex(i + n), vertex(i + n + 1), vertex(i + 1)];
        m.idx.push(p, q, s, p, s, o);
      }
  };
  for (let z = z0; z < z0 + REALM_CHUNK; z++)
    for (let x = x0; x < x0 + REALM_CHUNK; x++) {
      if (!inside(g, x, 0, z)) continue;
      for (let y = 1; y < g.h; y++) {
        if (!isWater(g, x, y, z)) continue;
        const f = flow(x, y, z);
        if (f?.falling) {
          // The DRIP: a narrow column of falling faces (from its pool surface when the fall lands here), drawn on all four sides.
          const yb = hasSurf(x, y, z) ? y + ownTop(x, y, z) : y;
          const lo = FALL_INSET;
          const hi = 1 - FALL_INSET;
          for (const s of SIDES) {
            const ax = x + (s.a[0] ? hi : lo);
            const az = z + (s.a[1] ? hi : lo);
            const bx = x + (s.b[0] ? hi : lo);
            const bz = z + (s.b[1] ? hi : lo);
            quad(
              [
                [ax, yb, az],
                [ax, y + 1, az],
                [bx, y + 1, bz],
                [bx, yb, bz],
              ],
              [s.dx, 0, s.dz],
              [0, 0, 0, 0],
              [0, 0, 0, 0],
              WATER_SIDE_SHADE,
              [0.4, 0.4, 0.4, 0.4],
              [0, 0],
              1,
            );
          }
          if (midFall(x, y, z)) continue;
        }
        const above = getCell(g, x, y + 1, z);
        const surf = hasSurf(x, y, z);
        /** This cell's water height at corner (cx, cz) of the cell (0 / 1). */
        const own = (ox: number, oz: number): number => (surf ? y + corner(x + ox, y, z + oz) : above === R_WATER ? y + 1 : y + ownTop(x, y, z));
        if (surf && banked(x, y, z)) {
          const wall = (dx: number, dz: number): number => (bankLand(x + dx, y, z + dz) ? 0 : shoreAt(x + dx, y, z + dz));
          bankTop(x, y, z, [wall(1, 0), wall(-1, 0), wall(0, 1), wall(0, -1)], [deepCorner(x, y, z), deepCorner(x, y, z + 1), deepCorner(x + 1, y, z + 1), deepCorner(x + 1, y, z)]);
        } else if (surf) {
          const h00 = own(0, 0);
          const h01 = own(0, 1);
          const h11 = own(1, 1);
          const h10 = own(1, 0);
          // Downhill: minus the height gradient of the quad (x then z), only when it really slopes.
          const gx = (h10 + h11 - h00 - h01) / 2;
          const gz = (h01 + h11 - h00 - h10) / 2;
          const run: [number, number] = Math.abs(gx) + Math.abs(gz) > 0.02 ? [-gx, -gz] : [0, 0];
          // Counter-clockwise seen from above (normal up): (x, z) -> (x, z+1) -> (x+1, z+1) -> (x+1, z).
          quad(
            [
              [x, h00, z],
              [x, h01, z + 1],
              [x + 1, h11, z + 1],
              [x + 1, h10, z],
            ],
            [0, 1, 0],
            [stillCorner(x, y, z) ? 0 : waveOf(h00 - y), stillCorner(x, y, z + 1) ? 0 : waveOf(h01 - y), stillCorner(x + 1, y, z + 1) ? 0 : waveOf(h11 - y), stillCorner(x + 1, y, z) ? 0 : waveOf(h10 - y)],
            [shoreAt(x + 1, y, z), shoreAt(x - 1, y, z), shoreAt(x, y, z + 1), shoreAt(x, y, z - 1)],
            1,
            [deepCorner(x, y, z), deepCorner(x, y, z + 1), deepCorner(x + 1, y, z + 1), deepCorner(x + 1, y, z)],
            run,
          );
        }
        for (const s of SIDES) {
          const nx = x + s.dx;
          const nz = z + s.dz;
          // Open air beside it draws a side (so does the window's edge: the gen 2 sea's outer face, so the sea is not open at the rim; and
          // a fall's narrow column, which fills only the middle of its cell). Blocks hide it. Water beside it hides it, unless its surface
          // there stands lower than ours (a full cell over a running film): then only the step between them is drawn.
          const out = !inside(g, nx, 0, nz);
          if (out && openSea) continue;
          const nCell = out ? R_AIR : getCell(g, nx, y, nz);
          let ba = y;
          let bb = y;
          if (!out && nCell !== R_AIR) {
            if (nCell !== R_WATER) continue;
            if (!midFall(nx, y, nz)) {
              if (surf || !hasSurf(nx, y, nz)) continue;
              ba = y + corner(x + s.a[0], y, z + s.a[1]);
              bb = y + corner(x + s.b[0], y, z + s.b[1]);
            }
          }
          const ta = own(s.a[0], s.a[1]);
          const tb = own(s.b[0], s.b[1]);
          if (ta - ba < 0.01 && tb - bb < 0.01) continue;
          const ax = x + s.a[0];
          const az = z + s.a[1];
          const bx = x + s.b[0];
          const bz = z + s.b[1];
          quad(
            [
              [ax, ba, az],
              [ax, ta, az],
              [bx, tb, bz],
              [bx, bb, bz],
            ],
            [s.dx, 0, s.dz],
            [ba > y ? waveOf(ba - y) : 0, surf ? waveOf(ta - y) : 0, surf ? waveOf(tb - y) : 0, bb > y ? waveOf(bb - y) : 0],
            [0, 0, 0, 0],
            WATER_SIDE_SHADE,
            [0.6, 0.6, 0.6, 0.6],
          );
        }
      }
    }
  return m;
}

export interface Water3d {
  syncFlow(r: RealmState, instant: boolean): void;
  /** BIG-LAND-1b: call every frame: when a poured stream's edge is due to dry (realmFlowNextChange), the stream is read again and the
   *  edge recedes on screen without a block change (instantly under reduced motion). One clock compare a frame otherwise. */
  tickFlow(): void;
  advanceFlow(ms: number): void;
  flowCount(): number;
  flowsAt(x: number, y: number, z: number): boolean;
  readonly group: THREE.Group;
  /** The land's water material (the open sea round it shares it). */
  readonly material: THREE.Material;
  /** The water of chunk (cx, cz) changed (its neighbours are redrawn too: side faces and foam look across the border). */
  dirtyChunk(cx: number, cz: number): void;
  /** A cell changed (water poured or scooped, a block beside water placed or broken). */
  changed(x: number, z: number): void;
  /** Rebuilds what is dirty (all at once the first time, then at most MAX_PER_FLUSH chunks a frame). */
  flush(): void;
  /** The wave and shimmer clock (s). */
  update(t: number): void;
  /** Reduced motion: no wave, no shimmer, no breathing. */
  setCalm(calm: boolean): void;
  /** WT1: night 0..1 (cooler water, moon glints, a faint glow). */
  setNight(n: number | boolean): void;
  /** G2-1: hides the water chunk meshes the view test (realmCull.ts) does not need this frame; chunks built later are tested at once. */
  cull(needs: (box: THREE.Box3, casts: boolean) => boolean): void;
  dispose(): void;
  /** Chunk meshes on screen, water quads and the last / max rebuild ms (e2e, ?stats); shown = meshes left visible by cull(). */
  stats(): { meshes: number; quads: number; shown: number; buildMs: { last: number; max: number } };
}

export function createWater3d(g: RealmGrid, opts: { calm?: boolean; now?: () => number; cut?: WaterCut; onRecede?: () => void; openSea?: boolean } = {}): Water3d {
  const group = new THREE.Group();
  group.name = 'realmWater';
  // WT1: the ONE shared water look (fx/waterLook3d.ts); this file only tells it where the bank is (per-cell edge flags, exact) and how
  // deep a corner reads (bilinear over the cell), plus the vertex wave on surface corners.
  const look = createWaterLook(
    {
      key: opts.cut ? 'realm-cut' : 'realm',
      vDecl:
        'attribute float aWave;\nattribute vec4 aEdges;\nattribute float aShade;\nattribute vec4 aDeep;\nattribute vec2 aFlow;\nattribute float aKind;\nattribute float aLine;\nvarying float vLine;\nvarying vec4 vEdges;\nvarying float vShade;\nvarying vec4 vDeep;\nvarying vec2 vFlow;\nvarying float vKind;',
      vBody: `transformed.y += aWave * uAmp * sin(wp.x * 1.7 + uTime * ${WATER_WAVE.speed.toFixed(2)}) * cos(wp.z * 1.3 + uTime * ${(WATER_WAVE.speed * 0.8).toFixed(2)});
    vEdges = aEdges;
    vShade = aShade;
    vDeep = aDeep;
    vFlow = aFlow;
    vKind = aKind;
    vLine = aLine;`,
      fDecl: `varying float vLine;\nvarying vec4 vEdges;\nvarying float vShade;\nvarying vec4 vDeep;\nvarying vec2 vFlow;\nvarying float vKind;${opts.cut ? '\nuniform vec3 uCut;\nuniform vec3 uCam;\nuniform float uFeet;\nuniform float uR;' : ''}`,
      uniforms: opts.cut ? { uCut: opts.cut.uCut, uCam: opts.cut.uCam, uFeet: opts.cut.uFeet, uR: opts.cut.uR } : undefined,
      fBody: `vec2 cl = fract(vWaterPos.xz);
    wDeep = mix(mix(vDeep.x, vDeep.w, cl.x), mix(vDeep.y, vDeep.z, cl.x), cl.y);
    wShade = vShade;
    // Distance (blocks) to the nearest shore edge of this column (flags are the same on all 4 corners of a top quad).
    wShore = min(wShore, mix(9.0, 1.0 - cl.x, step(0.5, vEdges.x)));
    wShore = min(wShore, mix(9.0, cl.x, step(0.5, vEdges.y)));
    wShore = min(wShore, mix(9.0, 1.0 - cl.y, step(0.5, vEdges.z)));
    wShore = min(wShore, mix(9.0, cl.y, step(0.5, vEdges.w)));
    if (vLine < 1.0) wShore = min(wShore, max(0.0, vLine)); // a sloping bank: its own soft line
    wKind = vKind;
    // R22-PLACE: the light streaks come and go in slow patches (on a whole screen of sea they were one striped sheet).
    wStreak = 0.05 + 0.4 * smoothstep(0.1, 0.75, sin(vWaterPos.x * 0.31 + 1.3 + uTime * uLive * 0.04) * sin(vWaterPos.z * 0.27 + 0.4) + 0.25 * sin((vWaterPos.x + vWaterPos.z) * 0.6));`,
      // BIG-LAND-1b RIPPLE: on a sloped running surface, soft pale bands that run downhill (faster where it is steeper); still water has
      // no vFlow and stays as it was. Under reduced motion t stands still, so the bands do too.
      fAfter: `if (wKind < 0.5 && wShade > 0.99) {
      // LAND GROUND 26 DEC: short soft light strokes that drift over the water (the sheet's ripples), none at the very edge
      float rl = sin(p.y * 6.1 + sin(p.x * 2.6 + t * 0.35) * 1.1 + p.x * 1.4 + t * 0.5);
      float rm = sin(p.x * 3.4 - p.y * 1.1 - t * 0.2) * sin(p.y * 1.7 + p.x * 0.6 + 2.0);
      diffuseColor.rgb += vec3(0.12, 0.24, 0.27) * smoothstep(0.8, 1.0, rl) * smoothstep(0.1, 0.7, rm) * smoothstep(0.12, 0.35, wShore) * (0.4 + wStreak) * (1.0 - 0.6 * uNight);
    }
    float fl = length(vFlow);
    if (fl > 0.001 && wKind < 0.5) {
      vec2 fd = vFlow / fl;
      float along = dot(p, fd);
      float across = dot(p, vec2(-fd.y, fd.x));
      float rip = sin(along * 9.0 - t * (3.0 + 6.0 * min(fl, 1.0)) + sin(across * 5.0 + t * 0.7) * 0.8);
      float m = smoothstep(0.45, 1.0, rip) * min(1.0, fl * 3.0) * 0.28;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.96, 1.0), m);
      diffuseColor.a = min(1.0, diffuseColor.a + m * 0.3);
    }
    if (vDeep.x > 1.5) diffuseColor.a = 1.0; // openSea3d.ts: no bed under the open sea${opts.cut ? WATER_CUT_GLSL : ''}`,
    },
    { tone: 'land', calm: opts.calm, wave: WATER_WAVE.amp },
  );
  // LAND GROUND 26 DEC: the surface is flat, so a glossy one mirrors the low sun over a whole pond at once and bleaches it white.
  look.material.roughness = 0.85;
  const mat = look.material;

  const nx = Math.ceil(g.w / REALM_CHUNK);
  const nz = Math.ceil(g.d / REALM_CHUNK);
  const key = (cx: number, cz: number): number => cz * nx + cx;
  const meshes = new Map<number, THREE.Mesh>();
  const dirty = new Set<number>();
  const buildMs = { last: 0, max: 0 };
  let first = true;
  let cullTest: ((box: THREE.Box3, casts: boolean) => boolean) | null = null;
  const live = (cx: number, cz: number): boolean =>
    cx >= 0 && cz >= 0 && cx < nx && cz < nz && (cx + 1) * REALM_CHUNK > g.x0 && cx * REALM_CHUNK < g.x0 + g.size && (cz + 1) * REALM_CHUNK > g.z0 && cz * REALM_CHUNK < g.z0 + g.size;
  for (let cz = 0; cz < nz; cz++) for (let cx = 0; cx < nx; cx++) if (live(cx, cz)) dirty.add(key(cx, cz));

  const build = (k: number): void => {
    const t0 = performance.now();
    const cx = k % nx;
    const cz = Math.floor(k / nx);
    const old = meshes.get(k);
    if (old) {
      old.geometry.dispose();
      group.remove(old);
      meshes.delete(k);
    }
    const w = meshWater(stream.view, cx, cz, stream.flowAt, opts.openSea);
    if (w.idx.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(w.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(w.nrm, 3));
      geo.setAttribute('aWave', new THREE.Float32BufferAttribute(w.wave, 1));
      geo.setAttribute('aEdges', new THREE.Float32BufferAttribute(w.edges, 4));
      geo.setAttribute('aShade', new THREE.Float32BufferAttribute(w.shade, 1));
      geo.setAttribute('aDeep', new THREE.Float32BufferAttribute(w.deep, 4));
      geo.setAttribute('aFlow', new THREE.Float32BufferAttribute(w.flow, 2));
      geo.setAttribute('aKind', new THREE.Float32BufferAttribute(w.kind, 1));
      geo.setAttribute('aLine', new THREE.Float32BufferAttribute(w.line, 1));
      geo.setIndex(w.idx);
      geo.computeBoundingSphere();
      if (geo.boundingSphere) geo.boundingSphere.radius += WATER_WAVE.amp;
      const mesh = tagWater(new THREE.Mesh(geo, mat));
      mesh.name = 'realmWaterChunk';
      mesh.renderOrder = 1;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.userData.quads = w.idx.length / 6;
      // G2-1: the world box for cull() (the wave lifts and drops the surface by its amplitude).
      geo.computeBoundingBox();
      mesh.userData.cullBox = geo.boundingBox!.clone().expandByScalar(WATER_WAVE.amp);
      mesh.visible = !cullTest || cullTest(mesh.userData.cullBox as THREE.Box3, false);
      group.add(mesh);
      meshes.set(k, mesh);
    }
    buildMs.last = performance.now() - t0;
    buildMs.max = Math.max(buildMs.max, buildMs.last);
  };

  const mark = (cx: number, cz: number): void => {
    if (live(cx, cz)) dirty.add(key(cx, cz));
  };

  const stream = streamView(g, (x,z) => {
    const cx = Math.floor(x / REALM_CHUNK), cz = Math.floor(z / REALM_CHUNK);
    mark(cx, cz);
    for (const [dx,dz] of [[-1,0],[1,0],[0,-1],[0,1]] as const) {
      mark(Math.floor((x+dx)/REALM_CHUNK), Math.floor((z+dz)/REALM_CHUNK));
    }
  }, opts.onRecede);

  // BIG-LAND-1b tickFlow: the realm the stream was last read from and when its next poured edge dries (realmFlowNextChange).
  let flowRealm: RealmState | null = null;
  let flowNext: number | null = null;
  let calm = !!opts.calm;
  const syncFlow = (r: RealmState, instant: boolean): void => {
    const now = opts.now?.();
    flowRealm = r;
    flowNext = now === undefined ? null : realmFlowNextChange(r, now);
    stream.sync(realmWaterFlow(g, r, now), instant); // poured streams dry by the API clock
  };

  return {
    group,
    material: mat,
    syncFlow,
    tickFlow() {
      if (flowNext === null || !flowRealm || !opts.now || opts.now() < flowNext) return;
      syncFlow(flowRealm, calm);
    },
    advanceFlow: stream.advance,
    flowCount: stream.count,
    flowsAt: stream.flowsAt,
    dirtyChunk(cx, cz) {
      mark(cx, cz);
      // Side faces and shore foam read one cell across the border.
      mark(cx - 1, cz);
      mark(cx + 1, cz);
      mark(cx, cz - 1);
      mark(cx, cz + 1);
    },
    changed(x, z) {
      const cx = Math.floor(x / REALM_CHUNK);
      const cz = Math.floor(z / REALM_CHUNK);
      mark(cx, cz);
      const lx = x - cx * REALM_CHUNK;
      const lz = z - cz * REALM_CHUNK;
      if (lx === 0) mark(cx - 1, cz);
      if (lx === REALM_CHUNK - 1) mark(cx + 1, cz);
      if (lz === 0) mark(cx, cz - 1);
      if (lz === REALM_CHUNK - 1) mark(cx, cz + 1);
    },
    flush() {
      if (dirty.size === 0) return;
      let n = 0;
      for (const k of dirty) {
        if (!first && n >= MAX_PER_FLUSH) break;
        dirty.delete(k);
        build(k);
        n++;
      }
      first = false;
    },
    update(t) {
      look.update(t);
    },
    setCalm(c) {
      calm = c;
      look.setCalm(c);
    },
    setNight(n) {
      look.setNight(n);
    },
    cull(needs) {
      cullTest = needs;
      for (const m of meshes.values()) m.visible = needs(m.userData.cullBox as THREE.Box3, false);
    },
    dispose() {
      for (const m of meshes.values()) m.geometry.dispose();
      meshes.clear();
      group.clear();
      look.dispose();
    },
    stats() {
      let quads = 0;
      let shown = 0;
      for (const m of meshes.values()) {
        quads += (m.userData.quads as number) ?? 0;
        if (m.visible) shown++;
      }
      return { meshes: meshes.size, quads, shown, buildMs: { ...buildMs } };
    },
  };
}
