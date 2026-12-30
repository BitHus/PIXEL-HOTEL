// 3D furniture: original models made in code. Each is built facing +z ('down'), centred on its footprint, floor at y = 0.
// The parts live in ./models/ by theme; a type without a hand-made model is built from its 2D art.boxes (never a plain crate).
// One build per type (baked to one mesh per material), then cheap clones that share geometry and materials.
import * as THREE from 'three';
import { getFurnitureType, isPaletteName, paletteColor } from '@pixel-hotel/shared';
import { U } from './kit.ts';
import { fromBoxes, instance, instanceAhead, type Build } from './models/common.ts';
import type { Steps } from './models/finish.ts';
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
import { CHUNKY4_MODELS, MOUNTED_FISH } from './models/chunky4.ts';
import { MIDWINTER_MODELS } from './models/midwinter.ts';
import { CHUNKY5_MODELS } from './models/chunky5.ts';
import { TROPHY_MODELS } from './models/trophies.ts';
import { SHOWCASE_MODELS } from './models/showcase.ts';
import { SHARD_DECOR_MODELS } from './models/shardDecor.ts';
import { KEEPSAKE_MODELS } from './models/keepsakes.ts';
import { RARE_FIND_MODELS } from './models/rareFinds.ts';
import { BEDCHAMBER_MODELS } from './models/bedchamber.ts';
import { MINER_LODGE_MODELS } from './models/minerLodge.ts';
import { beaconBottle, FISHERS_REST_MODELS } from './models/fishersRest.ts';
import { BARDS_CORNER_MODELS } from './models/bardsCorner.ts';
import { GARDEN_BARN_MODELS } from './models/gardenBarn.ts';
import { CLAW_SHELF2_MODELS } from './models/clawShelf2.ts';
import { BLOOMS_CURIOS_MODELS } from './models/bloomsCurios.ts';
import { GREAT_HEARTH_MODELS } from './models/greatHearth.ts';
import { BAKEHOUSE_MODELS } from './models/bakehouse.ts';
import { PARLOUR_MODELS } from './models/parlour.ts';
import { HEARTH_SUPPER_MODELS } from './models/hearthSupper.ts';
import { TAVERN_CRAFT_MODELS } from './models/tavernCraft.ts';
import { HOME_CRAFT_MODELS } from './models/homeCraft.ts';
import { HOME_CRAFT_MODELS_2 } from './models/homeCraft2.ts';
import { FITTINGS_MODELS } from './models/fittings.ts';
import { STATION_MODELS } from './models/stations.ts';
import { SHOP_CRAFT_MODELS, SHOP_SURFACES } from './models/shopCraft.ts';
import { SHOP_CRAFT_MODELS_2 } from './models/shopCraft2.ts';
import { pageSearch } from '../api/pageQuery.ts';
import { fishLate, loadFish } from './fx/fishModels3d.ts';
import { SMOKED_FISH } from './models/racks.ts';
import { loadPlaygroundFurniture, PLAYGROUND_FURNITURE, playgroundLate } from './models/playgroundFurniture.ts';
import { loadShowpiece, SHOWPIECE_MODELS, showpieceLate } from './models/showpieces.ts';

export { barrel } from './models/barrel.ts';

/** The top of every surface piece in units (what onSurface items stand on). */
export const SURFACE_Y: Record<string, number> = { ...TAVERN_SURFACES, ...KITCHEN_SURFACES, ...HOME_SURFACES, ...OUTDOOR_SURFACES, ...CANDY_SURFACES, ...SHOP_SURFACES };

/** The builds from before furniture round 1 (kept so the dev gallery can show a before / after: ?old=1). */
const HAND_MADE_OLD: Record<string, Build> = { ...TAVERN_MODELS, ...KITCHEN_MODELS, ...HOME_MODELS, ...WALL_MODELS, ...OUTDOOR_MODELS, ...CANDY_MODELS, ...STAIR_MODELS, ...CLAW_MODELS, ...GOLD_MODELS };

/** Dev only (three-models.html?old=1): show the pre-round-1 builds. Never true in the game. */
const SHOW_OLD = typeof location !== 'undefined' && location.pathname.endsWith('three-models.html') && new URLSearchParams(pageSearch()).get('old') === '1';

/** Every hand-made model by furniture type id; the round 1 + 2 chunky rebuilds (models/chunky.ts, chunky2.ts; docs/ART-FURNITURE-3D.md) win over the older builds. */
export const HAND_MADE: Record<string, Build> = SHOW_OLD ? HAND_MADE_OLD : { ...HAND_MADE_OLD, ...CHUNKY_MODELS, ...CHUNKY2_MODELS, ...CHUNKY3_MODELS, ...CHUNKY4_MODELS, ...CHUNKY5_MODELS, ...MIDWINTER_MODELS, ...TROPHY_MODELS, ...SHOWCASE_MODELS, ...SHARD_DECOR_MODELS, ...KEEPSAKE_MODELS, ...RARE_FIND_MODELS, ...BEDCHAMBER_MODELS, ...MINER_LODGE_MODELS, ...FISHERS_REST_MODELS, beacon_bottle: beaconBottle, ...BARDS_CORNER_MODELS, ...GARDEN_BARN_MODELS, ...CLAW_SHELF2_MODELS, ...BLOOMS_CURIOS_MODELS, ...HEARTH_SUPPER_MODELS, ...BAKEHOUSE_MODELS, ...PARLOUR_MODELS, ...TAVERN_CRAFT_MODELS, ...HOME_CRAFT_MODELS, ...HOME_CRAFT_MODELS_2, ...FITTINGS_MODELS, ...STATION_MODELS, ...SHOP_CRAFT_MODELS, ...SHOP_CRAFT_MODELS_2, ...GREAT_HEARTH_MODELS };

/** EV3 soft tint: the opaque, non-glowing materials of a reused model lean TINT_AMOUNT toward the tint colour. One clone per material, so the draw calls stay as flat as the plain model. */
const TINT_AMOUNT = 0.32;
function tintModel(raw: THREE.Group, tint: string): void {
  if (!isPaletteName(tint)) return;
  const to = new THREE.Color(paletteColor(tint));
  const seen = new Map<THREE.Material, THREE.Material>();
  raw.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const src = o.material as THREE.MeshStandardMaterial;
    if (src.transparent || !src.color) return;
    if (src.emissive && src.emissive.getHex() !== 0) return; // flames and glass glow keep their own colour
    let t = seen.get(src);
    if (!t) {
      const c = src.clone();
      c.color.lerp(to, TINT_AMOUNT);
      t = c;
      seen.set(src, t);
    }
    o.material = t;
  });
}

/** The soft tint (palette name) a piece asks for, or undefined. */
function tintOfType(typeId: string): string | undefined {
  try {
    return getFurnitureType(typeId).tint;
  } catch {
    return undefined;
  }
}

/** The type id whose model a piece reuses (FurnitureType.modelOf), or undefined. */
function modelOfType(typeId: string): string | undefined {
  try {
    return getFurnitureType(typeId).modelOf;
  } catch {
    return undefined;
  }
}

/** The pieces with a fish of the fish book in them (fx/fishModels3d.ts ids). */
export const PIECE_FISH: Readonly<Record<string, string>> = { mounted_fish: MOUNTED_FISH, smoke_rack: SMOKED_FISH };
/** Its fish is still a stand-in (fx/fishModels3d.ts; asking for the model fetches it). */
export const mountedLate = (typeId: string): boolean => fishLate(PIECE_FISH[typeId] ?? '');

/** The template key of a furniture model and what builds it (footprint in world px, as in the data). */
function recipe(typeId: string, wPx: number, dPx: number): { key: string; build: (raw: THREE.Group) => void } {
  const w = wPx / U;
  const d = dPx / U;
  // EV3 event decor: a piece with modelOf draws that type's hand-made model (a reused model until it gets its own).
  const hand = (!SHOW_OLD && PLAYGROUND_FURNITURE[typeId]) || SHOWPIECE_MODELS[typeId] || HAND_MADE[typeId] || HAND_MADE[modelOfType(typeId) ?? ''];
  // Its shape is still on the way: the older model stands in under its own key, and the room draws the piece again when it is in (roomView.ts).
  const late = !SHOW_OLD && playgroundLate(typeId);
  if (late) {
    if (typeof document === 'undefined') throw new Error(`${typeId}: await loadPlaygroundFurniture() first`); // tests and tools: never check the stand-in
    loadPlaygroundFurniture().catch(() => undefined);
  }
  const showLate = showpieceLate(typeId) || mountedLate(typeId);
  if (showLate && typeof document !== 'undefined') loadShowpiece(typeId).catch(() => undefined);
  if (mountedLate(typeId) && typeof document !== 'undefined') loadFish(PIECE_FISH[typeId]!).catch(() => undefined);
  const tint = !HAND_MADE[typeId] && hand ? tintOfType(typeId) : undefined; // only reused models (modelOf) are tinted
  return { key: `${typeId}:${wPx}x${dPx}${late || showLate ? ':late' : ''}`, build: (raw) => {
    if (hand) {
      hand(raw, w, d);
      if (tint) tintModel(raw, tint);
    } else {
      let type;
      try { type = getFurnitureType(typeId); } catch { type = undefined; }
      if (type) fromBoxes(raw, type);
      else fromBoxes(raw, { id: typeId, w: wPx, d: dPx, art: { boxes: [] } } as unknown as Parameters<typeof fromBoxes>[1]);
    }
  } };
}

/** The template key of a furniture type at its own size. */
export const furnitureKey = (typeId: string): string => {
  const t = getFurnitureType(typeId);
  return recipe(typeId, t.w, t.d).key;
};
/** The steps that build a furniture type's model ahead of time (models/prebuild.ts); null = it is there. */
export function furnitureAhead(typeId: string): Steps<unknown> | null {
  const t = getFurnitureType(typeId);
  const r = recipe(typeId, t.w, t.d);
  return instanceAhead(r.key, r.build);
}

/** Builds the model for a furniture type (footprint in world px, as in the data). */
export function furnitureModel(typeId: string, wPx: number, dPx: number): THREE.Group {
  const { key, build } = recipe(typeId, wPx, dPx);
  const g = instance(key, build);
  g.userData.typeId = typeId;
  return g;
}
