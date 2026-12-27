// WA4 FISH BY PLACE (owner 4 Dec: "a pond with only sand around it has other fish than a pond in a meadow, forest, rocks or snow"): the
// BIOME of a water body, read from the blocks around it. Two pure steps, so the rule is testable without a grid:
//   bankSamplesOf (grid -> counts): the top block of every bank column next to the surface (one sample per column) and the bed under every
//   surface column, each sorted into a bank class; standing trees within WATER_BIOME_TREE_R columns; surface columns with a roof above.
//   classifyWaterBiome (counts -> biome): half the surface roofed = a cave pool ('rock'); else the class with WATER_BIOME_MIN_SHARE of
//   the classed samples names it (sand 'desert', soil and grass 'meadow' or 'forest' with WATER_BIOME_FOREST_TREES trees, stone 'rock',
//   snow 'snow'); no class that strong = 'forest' with the trees, else 'mixed'. In WINTER (the Midwinter season) grass and soil banks read
//   as snow, so every meadow pond is snowmelt water while the land is white. Kinds that say nothing (planks, glass, clay beds) are left out.
import { WATER_BIOME_FOREST_TREES, WATER_BIOME_MIN_SHARE, WATER_BIOME_ROOF_UP, WATER_BIOME_TREE_R } from '../config/realmWater.ts';
import type { WaterBiome } from '../fishWhen.ts';
import { getCell, isSolid, kindOf, R_WATER, type RealmCell, type RealmGrid } from './grid.ts';

export type BankClass = 'sand' | 'soil' | 'rock' | 'snow' | 'other';

const SAND = new Set(['sand', 'sandstone']);
const SOIL = new Set(['grass', 'dirt', 'moss', 'heath', 'tilled', 'path', 'rich_soil', 'hay_bale', 'thatch']);
const ROCK = new Set(['stone', 'cobble', 'mossy_stone', 'cinder_block', 'marble', 'obsidian', 'quartz', 'rune_stone', 'brick', 'bedrock']);
const SNOW = new Set(['frost_brick', 'snow', 'snow_block']);

/** The bank class of a realm kind ("t:sand", "grass", "stone@2", ...). */
export function bankClassOf(kind: string): BankClass {
  const base = kind.startsWith('t:') ? kind.slice(2) : kind.split('@')[0]!;
  if (SAND.has(base)) return 'sand';
  if (SOIL.has(base)) return 'soil';
  if (ROCK.has(base)) return 'rock';
  if (SNOW.has(base)) return 'snow';
  return 'other';
}

/** What the classifier reads. */
export interface BankSamples {
  sand: number;
  soil: number;
  rock: number;
  snow: number;
  /** Standing trees near the water. */
  trees: number;
  /** Surface columns with a solid block within WATER_BIOME_ROOF_UP above. */
  roofed: number;
  /** Surface columns. */
  surface: number;
}

export const emptySamples = (): BankSamples => ({ sand: 0, soil: 0, rock: 0, snow: 0, trees: 0, roofed: 0, surface: 0 });

/** The biome of a water from its samples (see the head of this file). `winter` = soil reads as snow. */
export function classifyWaterBiome(s: BankSamples, winter = false): WaterBiome {
  if (s.surface > 0 && s.roofed * 2 >= s.surface) return 'rock';
  const snow = s.snow + (winter ? s.soil : 0);
  const soil = winter ? 0 : s.soil;
  const total = s.sand + soil + s.rock + snow;
  const forest = s.trees >= WATER_BIOME_FOREST_TREES;
  if (total > 0) {
    const ranked: [WaterBiome, number][] = [
      ['desert', s.sand],
      [forest ? 'forest' : 'meadow', soil],
      ['rock', s.rock],
      ['snow', snow],
    ];
    let best = ranked[0]!;
    for (const r of ranked) if (r[1] > best[1]) best = r;
    if (best[1] / total >= WATER_BIOME_MIN_SHARE) return best[0];
  }
  return forest && !winter ? 'forest' : 'mixed';
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** The top solid block of column (x, z) within [y - 3, y + 2] (a bank at, a little above or below the water line), or null. */
function bankTop(g: RealmGrid, x: number, y: number, z: number): string | null {
  for (let yy = y + 2; yy >= Math.max(0, y - 3); yy--) {
    if (getCell(g, x, yy, z) === R_WATER) return null;
    if (isSolid(g, x, yy, z)) return kindOf(g, x, yy, z);
  }
  return null;
}

/** The samples of a water body (its surface: the top water cell per column) with the standing tree columns of the land. */
export function bankSamplesOf(g: RealmGrid, surface: readonly RealmCell[], trees: readonly { x: number; z: number }[] = []): BankSamples {
  const s = emptySamples();
  const add = (kind: string | null): void => {
    if (!kind) return;
    const c = bankClassOf(kind);
    if (c !== 'other') s[c]++;
  };
  const cols = new Set(surface.map((c) => `${c.x},${c.z}`));
  const seen = new Set<string>();
  for (const c of surface) {
    s.surface++;
    for (const [dx, dz] of SIDES) {
      const k = `${c.x + dx},${c.z + dz}`;
      if (cols.has(k) || seen.has(k)) continue;
      seen.add(k);
      add(bankTop(g, c.x + dx, c.y, c.z + dz));
    }
    let y = c.y;
    while (y > 0 && getCell(g, c.x, y, c.z) === R_WATER) y--;
    if (isSolid(g, c.x, y, c.z)) add(kindOf(g, c.x, y, c.z));
    for (let up = 1; up <= WATER_BIOME_ROOF_UP; up++)
      if (isSolid(g, c.x, c.y + up, c.z)) {
        s.roofed++;
        break;
      }
  }
  const r = WATER_BIOME_TREE_R;
  for (const t of trees) if (surface.some((c) => Math.abs(c.x - t.x) <= r && Math.abs(c.z - t.z) <= r)) s.trees++;
  return s;
}

/** The biome of a water body (grid + surface + standing trees). */
export function waterBiomeOf(g: RealmGrid, surface: readonly RealmCell[], trees: readonly { x: number; z: number }[] = [], winter = false): WaterBiome {
  return classifyWaterBiome(bankSamplesOf(g, surface, trees), winter);
}
