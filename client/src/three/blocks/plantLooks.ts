// 3D plants: what a seed LOOKS like while it grows (a form and colours from what it grows) and which of the 3 growth stages and the
// ripe state a plant is in now (shared farm.ts growthStage / isRipe). Pure (no three.js): tested in Node.
import overrideData from './plantLooks.json';
import { getBlockType, getMaterialType, growthStage, isPaletteName, isRipe, materialGroup, seedGrows, seedProduct, type PaletteName, type Plant, type PlantStage, type SeedId } from '@pixel-hotel/shared';

/**
 * The plant model family. Crops by their icon shape (root, leafy, pumpkin, mushroom, berry), block seeds grow a block bud, drink seeds a
 * hop vine, ore and gem seeds a crystal, furniture seeds a little sapling, clothing seeds a flax bloom, anything else a flower.
 */
export type PlantForm = 'root' | 'leafy' | 'pumpkin' | 'mushroom' | 'berry' | 'vine' | 'blockbud' | 'crystal' | 'sapling' | 'flax' | 'flower';

export const PLANT_FORMS: readonly PlantForm[] = ['root', 'leafy', 'pumpkin', 'mushroom', 'berry', 'vine', 'blockbud', 'crystal', 'sapling', 'flax', 'flower'];

export interface PlantLook {
  form: PlantForm;
  /** The fruit, bud or bloom. */
  main: PaletteName;
  accent: PaletteName;
  /** Leaves and stems. */
  leaf: PaletteName;
}

/** Optional per-seed overrides (plantLooks.json); normally empty: the look is derived from what the seed grows. */
export const PLANT_OVERRIDES = overrideData as unknown as Readonly<Record<string, { form?: string; main?: string; accent?: string; leaf?: string }>>;

const CROP_SHAPE_FORM: Readonly<Record<string, PlantForm>> = { root: 'root', leaf: 'leafy', pumpkin: 'pumpkin', mushroom: 'mushroom', orb: 'berry' };

const cache = new Map<string, PlantLook>();

/** The look of a growing seed (any seed id of the game). */
export function plantLook(seed: SeedId): PlantLook {
  let look = cache.get(seed);
  if (look) return look;
  const g = seedGrows(seed);
  const own = getMaterialType(seed).icon.colors as PaletteName[];
  let form: PlantForm = 'flower';
  let colors = own;
  if (g.kind === 'furniture') form = 'sapling';
  else if (g.kind === 'clothing') form = 'flax';
  else {
    const id = seedProduct(seed);
    const group = materialGroup(id);
    colors = (group === 'block' ? getBlockType(id).icon.colors : getMaterialType(id).icon.colors) as PaletteName[];
    if (group === 'block') form = 'blockbud';
    else if (group === 'crop' || group === 'food') form = CROP_SHAPE_FORM[getMaterialType(id).icon.shape] ?? 'leafy';
    else if (group === 'drink') form = 'vine';
    else if (id.endsWith('_ore') || ['gem', 'ore', 'bar', 'dust'].includes(getMaterialType(id).icon.shape)) form = 'crystal';
  }
  const main = colors[0]!;
  const o = PLANT_OVERRIDES[seed];
  const pal = (v: string | undefined, d: PaletteName): PaletteName => (v !== undefined && isPaletteName(v) ? v : d);
  if (o?.form && (PLANT_FORMS as readonly string[]).includes(o.form)) form = o.form as PlantForm;
  look = {
    form,
    main: pal(o?.main, main),
    accent: pal(o?.accent, colors[1] ?? main),
    leaf: pal(o?.leaf, form === 'mushroom' || form === 'crystal' ? 'tan' : 'green'),
  };
  cache.set(seed, look);
  return look;
}

export interface PlantState {
  stage: PlantStage;
  /** The look drawn: as `stage`, but the last part of the small stage is drawn half grown (looks only, 25 Dec). */
  look: PlantStage | 'half';
  ripe: boolean;
  /** 0 at planting to 1 when fully grown (a smooth size between the stage steps). */
  grow: number;
  /** Two seeds in this cell (step BG7): a small marker shows it. */
  spliced: boolean;
}

/** From this share of its time a small plant is drawn half grown (its fruit starts to show). */
export const HALF_GROWN_AT = 0.75;

/** The state of a plant at `now` (the API clock). */
export function plantState(plant: Plant, now: number): PlantState {
  const total = Math.max(1, plant.readyAt - plant.plantedAt);
  const stage = growthStage(plant, now);
  const grow = Math.max(0, Math.min(1, (now - plant.plantedAt) / total));
  return {
    stage,
    look: stage === 'small' && grow >= HALF_GROWN_AT ? 'half' : stage,
    ripe: isRipe(plant, now),
    grow,
    spliced: plant.with !== undefined,
  };
}

/** The model size of a stage (1 = full): sprout small, the small plant about two thirds. */
export function stageScale(stage: PlantStage): number {
  return stage === 'sprout' ? 0.38 : stage === 'small' ? 0.68 : 1;
}
