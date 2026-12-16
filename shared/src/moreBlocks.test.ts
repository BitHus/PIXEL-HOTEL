// MORE BLOCKS 10 DEC (owner: "more blocks and items, more of what we already have"): the 24 new blocks of blocks.json (docs/NOTES.md
// MORE BLOCKS 10 DEC). Guards: the new blocks never move an existing splice result (seven are catalog starters, the other seventeen are
// specialOnly with ONE hand-made recipe that always uses a new seed), every one can be reached, the values stay in the bands of their
// rank, the packs' rare / ultra rare / legendary pools are untouched, and each block works in a room (place, stack, punch, pick up or
// precious), on the land, in the Book and as a gift.
import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES, getBlockType, isBasicTerrain } from './blockTypes.ts';
import { CROP_TYPES } from './materials.ts';
import { canPickUpBlock, hitBlock, isPreciousBlock, pickUpBlock, placeBlock, type BlockContext } from './blocks.ts';
import { bookEntries, sourceOf } from './book.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { giftBlocked } from './net/gift.ts';
import { createNewPlayer } from './newPlayer.ts';
import { packPool } from './packs.ts';
import { placeRealmBlock } from './realm/place.ts';
import { realmKit } from './realm/testKit.ts';
import { blockStack } from './room.ts';
import { isSpecialOnlySeed, isStarterSeed } from './seeds.ts';
import { SPLICE_RECIPES } from './spliceData.ts';
import { allRecipes, poolResultSeeds, spliceResult } from './spliceRule.ts';
import type { BlockId, SeedId } from './types.ts';

/** The catalog starters (in the Random Blocks Pack, their seeds in the Block Seeds Pack, sold at the mason's stall). */
const STARTERS = ['roof_tiles', 'cobblestone', 'half_timber', 'birch_planks', 'oak_log', 'hedge_block', 'snow_block'] as const;
/** Splice only: one hand-made recipe each. */
const SPLICED = [
  'slate_roof', 'wood_shingles', 'castle_stone', 'herringbone', 'lattice', 'moss_block', 'gingerbread', 'woven_rug',
  'leaded_window', 'flower_bed', 'toadstool', 'gift_box', 'banner_block', 'star_lantern', 'firefly_hedge', 'glowshroom', 'aurora_glass',
] as const;
const NEW: readonly string[] = [...STARTERS, ...SPLICED];
const NEW_SEEDS = new Set(NEW.map((id) => `${id}_seed`));
const seedOf = (id: string): SeedId => `${id}_seed` as SeedId;

describe('MORE BLOCKS 10 DEC: the data', () => {
  it('24 new blocks, ranks 15 common / 7 rare / 2 ultra rare, none basic, none crafted, every one with a seed', () => {
    expect(NEW).toHaveLength(24);
    for (const id of NEW) {
      const b = getBlockType(id);
      expect(b.seedId, id).toBe(seedOf(id));
      expect(isBasicTerrain(id), id).toBe(false);
      expect(b.crafted, id).toBeUndefined();
      expect(b.placeIn, id).toEqual(['hotel', 'shop', 'farm']);
      expect(b.appeal, id).toBeUndefined(); // no tavern appeal: no guest-rate (gold) change
      expect(b.drops, id).toEqual([]);
    }
    const by = (r: string) => NEW.filter((id) => getBlockType(id).rank === r).length;
    expect([by('common'), by('rare'), by('ultra_rare'), by('legendary')]).toEqual([15, 7, 2, 0]);
    expect(NEW.filter((id) => getBlockType(id).rank === 'ultra_rare').sort()).toEqual(['aurora_glass', 'glowshroom']);
  });

  it('values and hardness stay in the bands of the blocks already there (OWNER OPEN: the numbers)', () => {
    const band = { common: [3, 6], rare: [9, 12], ultra_rare: [9, 24] } as const;
    for (const id of NEW) {
      const b = getBlockType(id);
      const [lo, hi] = band[b.rank as keyof typeof band];
      expect(b.baseValue, id).toBeGreaterThanOrEqual(lo);
      expect(b.baseValue, id).toBeLessThanOrEqual(hi);
      expect(b.hardness, id).toBeGreaterThanOrEqual(1);
      expect(b.hardness, id).toBeLessThanOrEqual(b.rank === 'common' ? 5 : 7);
    }
  });

  it('the starters are catalog commons (not splice-only); the rest are splice-only and specialOnly', () => {
    for (const id of STARTERS) {
      const b = getBlockType(id);
      expect([b.rank, b.inCatalog, b.spliceOnly ?? false, b.specialOnly ?? false], id).toEqual(['common', true, false, false]);
      expect(isStarterSeed(seedOf(id)), id).toBe(true);
    }
    for (const id of SPLICED) {
      const b = getBlockType(id);
      expect([b.inCatalog, b.spliceOnly, b.specialOnly], id).toEqual([false, true, true]);
      expect(isSpecialOnlySeed(seedOf(id)), id).toBe(true);
    }
  });
});

describe('MORE BLOCKS 10 DEC: splicing never moves an existing result', () => {
  it('no new seed joins the general rule pool (so every hashed pair of the old seeds keeps its result)', () => {
    const pool = poolResultSeeds();
    for (const s of NEW_SEEDS) expect(pool.includes(s as SeedId), s).toBe(false);
  });

  it('every new splice-only block has exactly ONE hand-made recipe, and every recipe that makes a new seed uses a new seed', () => {
    for (const id of SPLICED) {
      const made = SPLICE_RECIPES.filter((r) => r.result === seedOf(id));
      expect(made, id).toHaveLength(1);
      const r = made[0]!;
      expect(NEW_SEEDS.has(r.a) || NEW_SEEDS.has(r.b), `${r.a} + ${r.b}`).toBe(true);
      expect(spliceResult(r.a, r.b)).toBe(r.result);
      expect(spliceResult(r.b, r.a)).toBe(r.result);
    }
    // the old special recipes are untouched: none of them uses or makes a new seed
    for (const r of SPLICE_RECIPES.filter((x) => !NEW_SEEDS.has(x.result))) {
      expect(NEW_SEEDS.has(r.a) || NEW_SEEDS.has(r.b), `${r.a} + ${r.b}`).toBe(false);
    }
  });

  it('a general pair never hands out a new seed (only the hand-made recipes make them)', () => {
    for (const r of allRecipes()) if (!r.special) expect(NEW_SEEDS.has(r.result), `${r.a} + ${r.b}`).toBe(false);
  });

  it('every new block is reachable from the catalog seeds and the seeds the game already makes (a graph walk)', () => {
    const have = new Set<string>([...CROP_TYPES.filter((c) => c.seedPrice !== null).map((c) => c.seed), ...BLOCK_TYPES.filter((b) => b.inCatalog).map((b) => b.seedId!), 'glowcap_spore']);
    for (let again = true; again; ) {
      again = false;
      for (const r of allRecipes()) {
        if (have.has(r.a) && have.has(r.b) && !have.has(r.result)) {
          have.add(r.result);
          again = true;
        }
      }
    }
    for (const id of NEW) expect(have.has(seedOf(id)), id).toBe(true);
  });
});

describe('MORE BLOCKS 10 DEC: packs', () => {
  it('the Random Blocks Pack gains the 7 commons only; its rare, ultra rare and legendary pools are as before', () => {
    const pool = packPool('blocks');
    for (const id of STARTERS) expect(pool.some((p) => p.id === id), id).toBe(true);
    for (const id of SPLICED) expect(pool.some((p) => p.id === id), id).toBe(false);
    const ids = (rank: string) => pool.filter((p) => p.rank === rank).map((p) => p.id).sort();
    expect(ids('rare')).toEqual(['glass', 'lantern_block', 'mossy_stone']);
    expect(ids('ultra_rare')).toEqual(['cinder_block']);
    expect(ids('legendary')).toEqual(['hearthstar', 'moonwell']);
  });
  it('the Block Seeds Pack gains the 7 starter seeds and no splice-only seed', () => {
    const pool = packPool('seeds').map((p) => p.id as string);
    for (const id of STARTERS) expect(pool, id).toContain(seedOf(id));
    for (const id of SPLICED) expect(pool, id).not.toContain(seedOf(id));
  });
});

describe('MORE BLOCKS 10 DEC: each block works', () => {
  const free: BlockContext = { standing: [], from: null };
  /** A time after the LR1 cut (an ultra rare placed now is precious). */
  const T = 2_000_000_000_000;
  const stocked = (): GameState => {
    const materials = Object.fromEntries(NEW.map((id) => [id, 4]));
    return applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials }, 0)!;
  };

  it('in a room: stacks three high, the top one breaks after its hardness in hits; commons and rares pick up whole, ultra rares are precious', () => {
    for (const id of NEW) {
      let s = stocked();
      const roomId = s.player.hotelRoomId;
      for (let k = 0; k < 3; k++) {
        const r = placeBlock(s, roomId, 4, 4, id, T + k, free);
        if (!r.ok) throw new Error(`${id} ${r.problem}`);
        s = r.state;
      }
      const room = s.rooms.find((x) => x.id === roomId)!;
      expect(blockStack(room, 4, 4).map((c) => c.id), id).toEqual([id, id, id]);
      expect(isPreciousBlock(id), id).toBe(getBlockType(id).rank === 'ultra_rare');
      const pick = pickUpBlock(s, roomId, 4, 4, T + 10, null);
      expect(pick.ok, id).toBe(!isPreciousBlock(id));
      expect(canPickUpBlock({ id: id as BlockId, hitAt: T }), id).toBe(!isPreciousBlock(id));
      // punch the top block until it breaks
      let at = T + 1000;
      let last = 0;
      let broke = false;
      for (let i = 0; i < 20 && !broke; i++) {
        const h = hitBlock(s, roomId, 4, 4, at, last, () => 0.99, null);
        if (!h.ok) throw new Error(`${id} ${h.problem}`);
        s = h.state;
        last = at;
        at += 1000;
        broke = h.kind === 'broken';
        if (broke) expect(i + 1, id).toBe(getBlockType(id).hardness);
      }
      expect(broke, id).toBe(true);
      expect(blockStack(s.rooms.find((x) => x.id === roomId)!, 4, 4), id).toHaveLength(2);
    }
  });

  it('on the land: every new block goes on a face', () => {
    for (const id of NEW) {
      const { s, g, ground, body } = realmKit({ [id]: 1 } as never);
      const r = placeRealmBlock(s, g, { ...ground, n: [0, 1, 0] }, id, 100, body);
      if (!r.ok) throw new Error(`${id} ${r.problem}`);
      // New roof placements point north by default. Other blocks keep their untagged form.
      const slope = id === 'roof_tiles' || id === 'wood_shingles' || id === 'slate_roof';
      expect(r.kind, id).toBe(slope ? id + '@0' : id);
      expect(r.state.player.materials[id as BlockId] ?? 0, id).toBe(0);
    }
  });

  it('the Book lists each block and seed; commons can be a gift, rare and up cannot', () => {
    const blocks = bookEntries('blocks').map((e) => e.id);
    const seeds = bookEntries('food').map((e) => e.id);
    for (const id of NEW) {
      expect(blocks, id).toContain(id);
      expect(seeds, id).toContain(seedOf(id));
      expect(sourceOf(id), id).toContain('Punching blocks');
      expect(giftBlocked({ kind: 'material', id: id as BlockId }), id).toBe(getBlockType(id).rank === 'common' ? null : 'rank');
    }
    for (const id of STARTERS) expect(sourceOf(id), id).toContain('Catalog');
    for (const id of SPLICED) expect(sourceOf(seedOf(id)), id).toContain('Punching blocks');
  });
});
