// 3D furniture: original models made in code. Each is built facing +z ('down'), centred on its footprint, floor at y = 0.
// The parts live in ./models/ by theme; a type without a hand-made model is built from its 2D art.boxes (never a plain crate).
// One build per type (baked to one mesh per material), then cheap clones that share geometry and materials.
import type * as THREE from 'three';
import { getFurnitureType } from '@pixel-hotel/shared';
import { U } from './kit.ts';
import { fromBoxes, instance, type Build } from './models/common.ts';
import { TAVERN_MODELS, TAVERN_SURFACES } from './models/tavern.ts';
import { KITCHEN_MODELS, KITCHEN_SURFACES } from './models/kitchen.ts';
import { HOME_MODELS, HOME_SURFACES } from './models/home.ts';
import { WALL_MODELS } from './models/wall.ts';
import { OUTDOOR_MODELS, OUTDOOR_SURFACES } from './models/outdoor.ts';
import { CANDY_MODELS, CANDY_SURFACES } from './models/candy.ts';
import { STAIR_MODELS } from './models/stair.ts';
import { CLAW_MODELS } from './models/claw.ts';
import { GOLD_MODELS } from './models/gold.ts';
import { CHUNKY_MODELS } from './models/chunky.ts';
import { CHUNKY2_MODELS } from './models/chunky2.ts';
import { CHUNKY3_MODELS } from './models/chunky3.ts';
import { CHUNKY4_MODELS } from './models/chunky4.ts';
import { MIDWINTER_MODELS } from './models/midwinter.ts';
import { CHUNKY5_MODELS, CHUNKY5_SURFACES } from './models/chunky5.ts';

export { barrel } from './models/barrel.ts';

/** The top of every surface piece in units (what onSurface items stand on). */
export const SURFACE_Y: Record<string, number> = { ...TAVERN_SURFACES, ...KITCHEN_SURFACES, ...HOME_SURFACES, ...OUTDOOR_SURFACES, ...CANDY_SURFACES, ...CHUNKY5_SURFACES };

/** The builds from before furniture round 1 (kept so the dev gallery can show a before / after: ?old=1). */
const HAND_MADE_OLD: Record<string, Build> = { ...TAVERN_MODELS, ...KITCHEN_MODELS, ...HOME_MODELS, ...WALL_MODELS, ...OUTDOOR_MODELS, ...CANDY_MODELS, ...STAIR_MODELS, ...CLAW_MODELS, ...GOLD_MODELS };

/** Dev only (three-models.html?old=1): show the pre-round-1 builds. Never true in the game. */
const SHOW_OLD = typeof location !== 'undefined' && location.pathname.endsWith('three-models.html') && new URLSearchParams(location.search).get('old') === '1';

/** Every hand-made model by furniture type id; the round 1 + 2 chunky rebuilds (models/chunky.ts, chunky2.ts; docs/ART-FURNITURE-3D.md) win over the older builds. */
export const HAND_MADE: Record<string, Build> = SHOW_OLD ? HAND_MADE_OLD : { ...HAND_MADE_OLD, ...CHUNKY_MODELS, ...CHUNKY2_MODELS, ...CHUNKY3_MODELS, ...CHUNKY4_MODELS, ...CHUNKY5_MODELS, ...MIDWINTER_MODELS };

/** Builds the model for a furniture type (footprint in world px, as in the data). */
export function furnitureModel(typeId: string, wPx: number, dPx: number): THREE.Group {
  const w = wPx / U;
  const d = dPx / U;
  const hand = HAND_MADE[typeId];
  const g = instance(`${typeId}:${wPx}x${dPx}`, (raw) => {
    if (hand) hand(raw, w, d);
    else {
      let type;
      try { type = getFurnitureType(typeId); } catch { type = undefined; }
      if (type) fromBoxes(raw, type);
      else fromBoxes(raw, { id: typeId, w: wPx, d: dPx, art: { boxes: [] } } as unknown as Parameters<typeof fromBoxes>[1]);
    }
  });
  g.userData.typeId = typeId;
  return g;
}
