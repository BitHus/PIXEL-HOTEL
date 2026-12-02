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

export { barrel } from './models/barrel.ts';

/** The top of every surface piece in units (what onSurface items stand on). */
export const SURFACE_Y: Record<string, number> = { ...TAVERN_SURFACES, ...KITCHEN_SURFACES, ...HOME_SURFACES, ...OUTDOOR_SURFACES, ...CANDY_SURFACES };

/** Every hand-made model by furniture type id. */
export const HAND_MADE: Record<string, Build> = { ...TAVERN_MODELS, ...KITCHEN_MODELS, ...HOME_MODELS, ...WALL_MODELS, ...OUTDOOR_MODELS, ...CANDY_MODELS, ...STAIR_MODELS, ...CLAW_MODELS, ...GOLD_MODELS };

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
