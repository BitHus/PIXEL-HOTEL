// The model families the geometry check knows (geometryCheck.ts), and what is MEANT to float or gape (GEO_ALLOW). Dev and tests only.
// A new family: one line in FAMILIES. In a test: `expect(familyFindings('tool')).toEqual([])`.
import type * as THREE from 'three';
import { CATCH_TYPES, DRINK_TYPES, FOOD_TYPES, FURNITURE_TYPES, TIER_DRINK_TYPES, type MaterialId } from '@pixel-hotel/shared';
import { FISH_MODEL_IDS, loadFish } from '../fx/fishModels3d.ts';
import { buildFish3d } from '../game/catchShow3d.ts';
import { createMob } from '../mobs/createMob.ts';
import { MOB_KINDS, type MobKind } from '../mobs/mobTypes.ts';
import { furnitureModel } from '../models.ts';
import { heldModel } from '../people/held3d.ts';
import { HELD_IDS, type HeldId } from '../people/look3d.ts';
import { carryModel } from '../tavern/carryModels3d.ts';
import { loadPlaygroundFurniture } from './playgroundFurniture.ts';
import { checkGeometry, findingLine, type GeoAllow, type GeoCheck, type GeoFinding, type GeoOptions } from './geometryCheck.ts';

await loadPlaygroundFurniture(); // the late pieces: never check their stand-in
if (typeof document !== 'undefined') await Promise.all(FISH_MODEL_IDS.map(loadFish));

export interface Family {
  ids: readonly string[];
  build: (id: string) => THREE.Object3D;
  base: (id: string) => NonNullable<GeoOptions['base']>;
}
const FLIES: ReadonlySet<string> = new Set(['gloom_bat', 'cave_bat']);
export const FAMILIES: Readonly<Record<string, Family>> = {
  furniture: {
    ids: FURNITURE_TYPES.map((t) => t.id),
    build: (id) => {
      const t = FURNITURE_TYPES.find((f) => f.id === id)!;
      return furnitureModel(id, t.w, t.d);
    },
    base: (id) => (FURNITURE_TYPES.find((f) => f.id === id)!.wall ? 'wall' : 'floor'),
  },
  mob: {
    ids: MOB_KINDS,
    build: (id) => {
      const m = createMob(id as MobKind);
      m.update({ t: 0 });
      return m.root;
    },
    base: (id) => (FLIES.has(id) ? 'none' : 'floor'),
  },
  /** The fish in the hand. */
  fish: { ids: CATCH_TYPES.map((c) => c.id), build: (id) => buildFish3d(id, []), base: () => 'none' },
  /** Everything a hand holds. */
  tool: { ids: HELD_IDS, build: (id) => heldModel(id as HeldId), base: () => 'none' },
  /** Dishes on the table and on the tray. */
  dish: { ids: FOOD_TYPES.map((t) => t.id), build: (id) => carryModel(id as MaterialId), base: () => 'floor' },
  drink: { ids: [...DRINK_TYPES, ...TIER_DRINK_TYPES].map((t) => t.id), build: (id) => carryModel(id as MaterialId), base: () => 'floor' },
};

/** Meant to be so, with the reason. The key is `family:id`, or `family:*` for the whole family. */
export const GEO_ALLOW: Readonly<Record<string, readonly GeoAllow[]>> = {
  'dish:*': [
    { check: 'gap', part: /^white 0\.0[78]x0\.1[245]x0\.05/, why: 'a curl of steam' },
    { check: 'floating', part: /^butter 0\.04x0\.04x0\.04/, why: 'the glowing sparks above a special dish' },
  ],
  'mob:bell_keeper': [{ check: 'lifted', why: 'the robe floats, it has no legs' }],
  'mob:laser_sentinel': [{ check: 'floating', part: /^silver/, why: 'rune shards that float round the stone' }],
  'mob:rock_worm': [{ check: 'below', why: 'the stones it pushed up stick out of the ground' }],
  'mob:gloom_bat': [{ check: 'floating', near: [0, 0.015, 0], why: 'its shadow on the floor' }],
  'mob:cave_bat': [{ check: 'floating', near: [0, 0.015, 0], why: 'its shadow on the floor' }],
  'furniture:shard_lantern': [{ check: 'floating', part: /^cyan/, why: 'the shard floats inside' }],
};

export function modelFindings(family: string, id: string): GeoFinding[] {
  const f = FAMILIES[family];
  if (!f?.ids.includes(id)) throw new Error(`unknown model ${family}:${id}`);
  return checkGeometry(f.build(id), { base: f.base(id), allow: [...(GEO_ALLOW[`${family}:*`] ?? []), ...(GEO_ALLOW[`${family}:${id}`] ?? [])] });
}

/** For a vitest gate: every finding of a family (or of some of its models) as text; [] = clean. `checks` = only these kinds. */
export function familyFindings(family: string, ids: readonly string[] = FAMILIES[family]!.ids, checks?: readonly GeoCheck[]): string[] {
  return ids.flatMap((id) => modelFindings(family, id).filter((f) => !checks || checks.includes(f.check)).map((f) => `${family}:${id} ${findingLine(f)}`));
}
