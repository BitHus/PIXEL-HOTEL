// WA4 FISH BY PLACE: the biome classifier (counts -> biome) and the bank reader (grid -> counts).
import { describe, expect, it } from 'vitest';
import { WATER_BIOME_FOREST_TREES } from '../config/realmWater.ts';
import { kindIndex, R_STONE, R_WATER, setCell, type RealmCell, type RealmGrid } from './grid.ts';
import { flat } from './testKit.ts';
import { bankClassOf, bankSamplesOf, classifyWaterBiome, emptySamples, waterBiomeOf } from './waterBiome.ts';

/** A 3 x 2 pond dug into the flat grass at y 3 (x 4..6, z 4..5), filled with water; returns its surface. */
function pond(g: RealmGrid): RealmCell[] {
  const out: RealmCell[] = [];
  for (let z = 4; z <= 5; z++)
    for (let x = 4; x <= 6; x++) {
      setCell(g, x, 3, z, R_WATER);
      out.push({ x, y: 3, z });
    }
  return out;
}

/** Sets the bank ring (y 3) and the bed (y 2) of the pond to `kind`. */
function dress(g: RealmGrid, kind: string): void {
  const k = kindIndex(g, kind);
  for (let z = 3; z <= 6; z++)
    for (let x = 3; x <= 7; x++) {
      const inside = x >= 4 && x <= 6 && z >= 4 && z <= 5;
      setCell(g, x, inside ? 2 : 3, z, k);
    }
}

describe('bankClassOf', () => {
  it('sorts terrain, placed and stair kinds into classes', () => {
    expect(bankClassOf('t:sand')).toBe('sand');
    expect(bankClassOf('sandstone')).toBe('sand');
    expect(bankClassOf('grass')).toBe('soil');
    expect(bankClassOf('t:moss')).toBe('soil');
    expect(bankClassOf('t:stone')).toBe('rock');
    expect(bankClassOf('cobble')).toBe('rock');
    expect(bankClassOf('frost_brick')).toBe('snow');
    expect(bankClassOf('snow_block')).toBe('snow'); // the block shop's snow
    expect(bankClassOf('planks')).toBe('other');
    expect(bankClassOf('t:clay')).toBe('other');
    expect(bankClassOf('oak_stairs@2')).toBe('other');
  });
});

describe('classifyWaterBiome', () => {
  const s = (o: Partial<ReturnType<typeof emptySamples>>) => ({ ...emptySamples(), surface: 6, ...o });
  it('the class with half the samples names the water', () => {
    expect(classifyWaterBiome(s({ sand: 8, soil: 2 }))).toBe('desert');
    expect(classifyWaterBiome(s({ soil: 8, rock: 2 }))).toBe('meadow');
    expect(classifyWaterBiome(s({ rock: 6, soil: 4 }))).toBe('rock');
    expect(classifyWaterBiome(s({ snow: 5, sand: 5 }))).toBe('desert'); // a tie keeps the first (stable order)
    expect(classifyWaterBiome(s({ snow: 7, soil: 3 }))).toBe('snow');
  });
  it('no class strong enough = mixed; nothing classed = mixed', () => {
    expect(classifyWaterBiome(s({ sand: 3, soil: 3, rock: 3 }))).toBe('mixed');
    expect(classifyWaterBiome(s({}))).toBe('mixed');
  });
  it('trees make soil banks forest water (and a mixed bank too)', () => {
    expect(classifyWaterBiome(s({ soil: 8, trees: WATER_BIOME_FOREST_TREES }))).toBe('forest');
    expect(classifyWaterBiome(s({ soil: 8, trees: WATER_BIOME_FOREST_TREES - 1 }))).toBe('meadow');
    expect(classifyWaterBiome(s({ sand: 3, soil: 3, rock: 3, trees: 9 }))).toBe('forest');
    expect(classifyWaterBiome(s({ sand: 9, trees: 9 }))).toBe('desert'); // an oasis with palms is still sandy water
  });
  it('half the surface under a roof = a cave pool (rock)', () => {
    expect(classifyWaterBiome(s({ sand: 9, roofed: 3 }))).toBe('rock');
    expect(classifyWaterBiome(s({ sand: 9, roofed: 2 }))).toBe('desert');
  });
  it('in winter soil reads as snow', () => {
    expect(classifyWaterBiome(s({ soil: 8, rock: 2 }), true)).toBe('snow');
    expect(classifyWaterBiome(s({ sand: 8, soil: 2 }), true)).toBe('desert');
  });
});

describe('bankSamplesOf / waterBiomeOf on a grid', () => {
  it('a pond dug in the meadow is meadow water (grass banks beat the stone bed)', () => {
    const g = flat();
    const surface = pond(g);
    const s = bankSamplesOf(g, surface);
    expect(s.surface).toBe(6);
    expect(s.soil).toBe(10); // the ring: 3 + 3 + 2 + 2 columns
    expect(s.rock).toBe(6); // the bed
    expect(waterBiomeOf(g, surface)).toBe('meadow');
  });
  it('sand round and under = desert; stone = rock; frost brick = snow', () => {
    for (const [kind, biome] of [['t:sand', 'desert'], ['cobble', 'rock'], ['frost_brick', 'snow']] as const) {
      const g = flat();
      const surface = pond(g);
      dress(g, kind);
      expect(waterBiomeOf(g, surface), kind).toBe(biome);
    }
  });
  it('trees near the water make it forest water; far trees do not count', () => {
    const g = flat();
    const surface = pond(g);
    const near = [{ x: 2, z: 4 }, { x: 8, z: 5 }, { x: 5, z: 8 }];
    expect(bankSamplesOf(g, surface, near).trees).toBe(3);
    expect(waterBiomeOf(g, surface, near)).toBe('forest');
    expect(waterBiomeOf(g, surface, [{ x: 20, z: 20 }, { x: 30, z: 4 }, { x: 4, z: 30 }])).toBe('meadow');
  });
  it('a roof over the pond makes a cave pool', () => {
    const g = flat();
    const surface = pond(g);
    for (const c of surface) setCell(g, c.x, 6, c.z, R_STONE);
    expect(bankSamplesOf(g, surface).roofed).toBe(6);
    expect(waterBiomeOf(g, surface)).toBe('rock');
  });
  it('the same grid always gives the same biome (pure)', () => {
    const g = flat();
    const surface = pond(g);
    expect(waterBiomeOf(g, surface)).toBe(waterBiomeOf(g, surface));
  });
});
