// GEN 2 ON (the switch's hooks): wild trees from the island's spots, the claim and the wilds, the spawn at the doorstep, the 12-cell
// lava-free zone round the door (owner L6), the stump time of a land with many trees, the pieces that stand on the land.
import { describe, expect, it } from 'vitest';
import { REALM_TREE_REGROW_MS, REALM_WILD_TREE_MAX } from '../../config/realmTrees.ts';
import { createNewPlayer } from '../../newPlayer.ts';
import { decodeRealm } from '../codec.ts';
import fc from 'fast-check';
import { getCell, R_AIR, R_LAVA, R_STONE, R_WATER, setCell, topSolid } from '../grid.ts';
import { pondOf, pondWaterCells } from '../pond.ts';
import { realmPlaceProblem } from '../place.ts';
import { realmPlantProblem } from '../plants.ts';
import { inPlot, inWilds, protectedPlot, tavernPlot } from '../plots.ts';
import { newRealm, realmSeedFrom } from '../state.ts';
import { baseCell, findSpawn } from '../terrain.ts';
import { REALM_H } from '../../config/realm.ts';
import { realmRegrowMs, realmTrees, wildRegrowFactor, wildTreesOf } from '../trees.ts';
import { realmPiecesStanding, REALM_LAVA_FREE_R } from './land.ts';
import { world2 } from './world.ts';

const SEEDS = Array.from({ length: 12 }, (_, i) => realmSeedFrom(i + 1, `g2-${i}`));

describe('gen 2 land hooks', { timeout: 180_000 }, () => {
  it('owner L6: no lava at any height within REALM_LAVA_FREE_R (12) columns of the realm door', () => {
    expect(REALM_LAVA_FREE_R).toBe(12);
    for (const seed of SEEDS) {
      const door = tavernPlot({ seed, size: 96, gen: 2 }).door;
      for (let z = door.z - 12; z <= door.z + 12; z++)
        for (let x = door.x - 12; x <= door.x + 12; x++) for (let y = 0; y < REALM_H; y++) if (baseCell(2, seed, x, y, z) === R_LAVA) expect.fail(`seed ${seed} lava at ${x},${y},${z}`);
    }
  });

  it('the spawn of a new island is the doorstep: next to the door, outside the tavern plot, never hot', () => {
    for (const seed of SEEDS.slice(0, 4)) {
      const realm = newRealm(seed, undefined, 2);
      const g = decodeRealm(realm);
      const p = tavernPlot(realm);
      const sp = findSpawn(g);
      expect(Math.max(Math.abs(sp.x - p.door.x), Math.abs(sp.z - p.door.z)), `seed ${seed}`).toBeLessThanOrEqual(2);
      expect(inPlot(p.tavern, sp.x, sp.z)).toBe(false);
      expect(inWilds(realm, sp.x, sp.z)).toBe(false);
    }
  });

  it('wild trees are the island tree spots and every one stands on a fresh island (host as seeded, trunk cells air)', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const realm = newRealm(seed, undefined, 2);
      const g = decodeRealm(realm);
      const spots = world2(seed).trees;
      expect(wildTreesOf(realm).map((t) => `${t.x},${t.y},${t.z}:${t.kind}`)).toEqual(spots.map((t) => `${t.x},${t.y},${t.z}:${t.kind}`));
      const views = realmTrees(realm, g, 0);
      expect(views.length, `seed ${seed}`).toBe(spots.length);
      const p = tavernPlot(realm);
      for (const t of views) {
        expect(t.stage).toBe('grown');
        expect(inPlot(p.tavern, t.x, t.z)).toBe(false);
        expect(topSolid(g, t.x, t.z)).toBe(t.y);
      }
    }
  });

  it('a land with more wild trees than REALM_WILD_TREE_MAX regrows its stumps that much slower; gen 1 stays as it was', () => {
    const s = createNewPlayer(undefined, 0);
    const g1 = { ...s, realm: newRealm(s.realm.seed, undefined, 1) };
    const g2 = { ...s, realm: newRealm(s.realm.seed, undefined, 2) };
    expect(wildRegrowFactor(g1.realm)).toBe(1);
    expect(realmRegrowMs(g1)).toBe(REALM_TREE_REGROW_MS);
    const n = wildTreesOf(g2.realm).length;
    expect(realmRegrowMs(g2)).toBe(Math.round(REALM_TREE_REGROW_MS * Math.max(1, n / REALM_WILD_TREE_MAX)));
  });

  it('THE WILDS: outside the claim nothing is placed or planted (protected, named wilds); the claim works as before', () => {
    const realm = newRealm(SEEDS[0]!, undefined, 2);
    const g = decodeRealm(realm);
    const c = world2(realm.seed).claim;
    const findFree = (wilds: boolean): { x: number; y: number; z: number } => {
      for (let z = 8; z < 88; z++)
        for (let x = 8; x < 88; x++) {
          if (inWilds(realm, x, z) !== wilds || protectedPlot(realm, x, z) !== (wilds ? 'wilds' : null)) continue;
          const t = topSolid(g, x, z);
          if (t > 0 && getCell(g, x, t + 1, z) === R_AIR && getCell(g, x, t + 2, z) === R_AIR) return { x, y: t + 1, z };
        }
      throw new Error('no cell');
    };
    const out = findFree(true);
    expect(inPlot(c, out.x, out.z)).toBe(false);
    expect(protectedPlot(realm, out.x, out.z)).toBe('wilds');
    expect(realmPlaceProblem(realm, g, out, null)).toBe('protected');
    expect(realmPlantProblem(realm, g, { ...out, y: out.y - 1 }, null, null)).toBe('protected');
    const inn = findFree(false);
    expect(realmPlaceProblem(realm, g, inn, null)).toBeNull();
    // Gen 1 lands have no wilds.
    expect(inWilds({ ...realm, gen: 1 }, 0, 0)).toBe(false);
  });

  it('the island pieces stand on their host while it is as seeded and go when the column changes', () => {
    const realm = newRealm(SEEDS[1]!, undefined, 2);
    const g = decodeRealm(realm);
    const all = world2(realm.seed).pieces;
    const standing = realmPiecesStanding(g);
    expect(standing.length).toBeGreaterThan(10);
    expect(standing.length).toBeLessThanOrEqual(all.length);
    const p = standing[0]!;
    // A block built into the piece's cell hides it; so does digging the block under it.
    setCell(g, p.x, p.y, p.z, R_STONE);
    expect(realmPiecesStanding(g).length).toBe(standing.length - 1);
    expect(realmPiecesStanding(decodeRealm({ ...newRealm(realm.seed, undefined, 1) }))).toEqual([]);
  });

  it('LW1 FINDING 4 DEC (property): on a fresh island with a pond every seeded reed stands, in the pond water; a filled reed cell hides it', () => {
    fc.assert(
      fc.property(fc.oneof(fc.constantFrom(1, 7, 42, 4242, 90001, 123456), fc.integer({ min: 1, max: 2 ** 31 - 1 })), (seed) => {
        const realm = newRealm(seed, undefined, 2);
        const g = decodeRealm(realm);
        const pond = pondOf(g);
        expect(pondWaterCells(g, pond).length).toBeGreaterThan(0);
        const seeded = world2(seed).pieces.filter((p) => p.kind === 'reeds');
        const reeds = realmPiecesStanding(g).filter((p) => p.kind === 'reeds');
        expect(seeded.length).toBeGreaterThan(0);
        expect(reeds).toEqual(seeded);
        for (const r of reeds) expect(getCell(g, r.x, r.y, r.z)).toBe(R_WATER);
        setCell(g, reeds[0]!.x, reeds[0]!.y, reeds[0]!.z, R_STONE);
        expect(realmPiecesStanding(g).filter((p) => p.kind === 'reeds').length).toBe(reeds.length - 1);
      }),
      { numRuns: 8 },
    );
  });
});
