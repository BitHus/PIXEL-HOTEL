// The block list with its look, as JSON, for build.py (blocks.json + blockLooks.json stay the one source).
import { BLOCK_TYPES } from '@pixel-hotel/shared';
import { roomMeshKind } from '../../../client/src/three/blocks/blockLayout.ts';
import { findModel } from '../../../client/src/three/blocks/findModels3d.ts';
import { gemShapeOf } from '../../../client/src/three/blocks/gemShapes.ts';
import { blockLook } from '../../../client/src/three/blocks/blockLooks.ts';

console.log(JSON.stringify(BLOCK_TYPES.map((b) => {
  const { pattern, overlay, base, detail, top, mortar, gem } = blockLook(b.id);
  // a wild find, a hand toy, the bell, the cushion and the lock are models, no cubes: their picture is the 3D bake (e2e/tools/block-icon-bake.mjs)
  const model = ['door', 'ball', 'campfire'].includes(b.use ?? '') || ['bell', 'cushion', 'padlock'].includes(gemShapeOf(b.id) ?? '') || (b.id !== 'ice_crystal' && findModel(b.id, false) !== null);
  return { id: b.id, model, rank: b.rank, use: b.use ?? null, shape: roomMeshKind(b.id, (b as { shape?: string }).shape) ?? 'cube', pattern, overlay, base, detail, top, mortar, gem };
})));
