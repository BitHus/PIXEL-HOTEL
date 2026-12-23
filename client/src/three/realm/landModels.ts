// B7 (23 Dec, artist): the blocks that are NOT a cube on the land. A cut stone, a gift box, a toadstool, a trellis, the little door and the
// ball wear the very shape they have in a room and in the bag (gemShapes.ts, shapeGeo.ts, toyModels3d.ts). Here a geometry becomes plain
// arrays in cell space (0..1, on 0.01 steps, like every corner of the mesher); realmMeshCore.ts modelQuads writes them into the chunk
// itself, so there is no extra draw call, material or light. The block still fills its whole cell for the rules (walking, stacking).
import type * as THREE from 'three';
import { getBlockType, isBlockId } from '@pixel-hotel/shared';
import { BLOCK_W } from '../blocks/blockLayout.ts';
import { gemShapeCached, gemShapeOf, type GemShapeKind } from '../blocks/gemShapes.ts';
import { shapeGeometry } from '../blocks/shapeGeo.ts';
import { toyModel } from '../blocks/toyModels3d.ts';
import type { LandModel } from './realmMeshCore.ts';

/** The room shapes the land draws. The bell and the cushion stay a painted box: realmToys3d.ts stands their moving part on it. The rope
 *  post stays a painted cube: its water gauge is fixed to the cube's faces (waterGauge3d.ts). */
const LAND_SHAPES: ReadonlySet<GemShapeKind> = new Set(['bevel', 'crown', 'bowl', 'spires', 'caps', 'bow', 'hood', 'padlock']);
const snap = (v: number): number => Math.round(v * 100) / 100;

function fromGeometry(geo: THREE.BufferGeometry, scale: readonly [number, number, number], turns: boolean): LandModel {
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  const uv = geo.getAttribute('uv');
  const colour = geo.getAttribute('color');
  const index = geo.getIndex();
  const side = new Uint8Array(pos.count).fill(1);
  if (index) for (const g of geo.groups) if (g.materialIndex === 2) for (let i = g.start; i < g.start + g.count; i++) side[index.getX(i)] = 0;
  const m: LandModel = {
    pos: new Float32Array(pos.count * 3), nrm: new Float32Array(pos.count * 3), uv: new Float32Array(pos.count * 2), side,
    col: colour ? new Float32Array(pos.count * 3) : null, idx: index ? Uint16Array.from(index.array) : Uint16Array.from({ length: pos.count }, (_, i) => i), turns,
  };
  for (let i = 0; i < pos.count; i++) {
    m.pos.set([Math.min(1, Math.max(0, snap(0.5 + pos.getX(i) * scale[0]))), Math.max(0, snap(0.5 + pos.getY(i) * scale[1])), Math.min(1, Math.max(0, snap(0.5 + pos.getZ(i) * scale[2])))], i * 3);
    m.nrm.set([nrm.getX(i), nrm.getY(i), nrm.getZ(i)], i * 3);
    if (uv) m.uv.set([uv.getX(i), uv.getY(i)], i * 2);
    // the flat texel of the ground tile is 238 / 255 bright: the paint makes up for it
    if (m.col && colour) m.col.set([colour.getX(i) * 1.15, colour.getY(i) * 1.15, colour.getZ(i) * 1.15], i * 3);
  }
  return m;
}

const cache = new Map<string, { open: LandModel | null; capped: LandModel | null } | null>();
/** The model of a block id with air on top (`open`) and with a block on it (`capped`); a null one is the painted cube. Null = always a cube. */
export function landModelOf(id: string): { open: LandModel | null; capped: LandModel | null } | null {
  const had = cache.get(id);
  if (had !== undefined) return had;
  let out: { open: LandModel | null; capped: LandModel | null } | null = null;
  if (isBlockId(id)) {
    const b = getBlockType(id) as { use?: string; shape?: string };
    const s = 1 / BLOCK_W;
    const shape = (open: boolean): LandModel | null => {
      const k = b.shape ? null : gemShapeOf(id, open);
      return k && LAND_SHAPES.has(k) ? fromGeometry(gemShapeCached(k), [s, s, s], false) : null;
    };
    if (b.use === 'door' || b.use === 'ball') {
      const t = toyModel(b.use);
      // whole in its cell, never stretched: the longest side fills it
      const long = Math.max(t.aspect.x, t.aspect.y, t.aspect.z);
      const m = fromGeometry(t.body, [(s * t.aspect.x) / long, (s * t.aspect.y) / long, (s * t.aspect.z) / long], b.use === 'door');
      out = { open: m, capped: m };
    } else if (id === 'grape_trellis') {
      const m = fromGeometry(shapeGeometry('trellis'), [s, s, s], true);
      out = { open: m, capped: m };
    } else if (shape(true)) out = { open: shape(true), capped: shape(false) };
  }
  cache.set(id, out);
  return out;
}
