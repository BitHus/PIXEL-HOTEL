import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES, getBlockType } from './blockTypes.ts';
import { blockDrops, isPreciousBlock } from './blocks.ts';
import { bookEntries } from './book.ts';
import { JEWEL_ALL_DAYS, JEWEL_FIRST_DAYS, JEWEL_SUPPLY_KEEN_DAY, JEWELS_ALWAYS_COME_BACK, SEVENFOLD_DAYS } from './config/jewels.ts';
import { BLOCK_DROPS, REALM_BLOCK_DROPS } from './config.ts';
import { RECIPES } from './crafting.ts';
import { JEWEL_IDS, SEVENFOLD, SEVENFOLD_SETTINGS, sevenfoldTotal, allJewelsDays, isJewelBlock, isJewelId, jewelBook, jewelDays, jewelMadeLine, jewelPlaceLine, jewelRecipe, sevenfoldDays, sevenfoldRecipes, workAgentOf } from './jewels.ts';
import { craft } from './crafting.ts';
import { createNewPlayer } from './newPlayer.ts';
import { packPool } from './packs.ts';
import { SPLICE_RECIPES } from './splice.ts';
import { seededRng } from './rng.ts';

const MINE = new Set(['crystal', 'diamond', 'gold_nugget']);
/** Things a pack, the catalog, gems or money can give (never a jewel input). */
const BOUGHT = new Set<string>([
  ...BLOCK_TYPES.filter((b) => b.inCatalog || (b.inPack ?? !b.spliceOnly)).map((b) => b.id),
]);

describe('RB2 jewel blocks: set, not grown, never bought', () => {
  it('six ultra rare jewel blocks, crafted, no seed, in no pack, not in the catalog (precious: LR1)', () => {
    expect(BLOCK_TYPES.filter((b) => b.jewel).map((b) => b.id)).toEqual([...JEWEL_IDS, 'sevenfold']); // RB7: the Sevenfold is a jewel block too
    for (const id of JEWEL_IDS) {
      const b = getBlockType(id);
      expect(b.rank, id).toBe('ultra_rare');
      expect(b.crafted && b.inPack === false && !b.inCatalog && b.seedId === null, id).toBe(true);
      expect(isPreciousBlock(id), id).toBe(true);
      expect(isJewelId(id)).toBe(true);
    }
    expect(isJewelId('hearthstar')).toBe(false);
    const pool = packPool('blocks').map((e) => e.id);
    for (const id of JEWEL_IDS) expect(pool, id).not.toContain(id);
  });

  it('each is ONE carpentry recipe: a mine find + a land part (a rare work or a tree find), nothing a pack, the catalog or gems give', () => {
    for (const id of JEWEL_IDS) {
      const r = jewelRecipe(id);
      expect(r.station).toBe('carpentry');
      expect(r.makesKind).toBe('material');
      expect(RECIPES.filter((x) => x.makes === id)).toHaveLength(1);
      const inputs = Object.keys(r.inputs);
      expect(inputs.some((k) => MINE.has(k)), id).toBe(true);
      expect(inputs.some((k) => workAgentOf(k) !== null || k === 'resin' || k === 'amber'), id).toBe(true);
      for (const k of inputs) expect(BOUGHT.has(k), `${id}: ${k} can be bought`).toBe(false);
      // never Live cinder works: its pocket under the vent is tiny and never refills (CINDER 19 Dec: about 3 cinder per island ever)
      for (const k of inputs) expect(workAgentOf(k), `${id}: ${k}`).not.toBe('cinder_seed');
    }
    // no splice makes a jewel
    for (const s of SPLICE_RECIPES) expect(isJewelId(String(s.result).replace(/_seed$/, ''))).toBe(false);
  });

  it('MEASURED TARGETS (config JEWEL_SUPPLY_KEEN_DAY from simulate:jewels): the first jewel after 3-5 keen days, all six in 14-21', () => {
    const first = Math.min(...JEWEL_IDS.map((id) => jewelDays(id)));
    expect(first).toBeGreaterThanOrEqual(JEWEL_FIRST_DAYS.min);
    expect(first).toBeLessThanOrEqual(JEWEL_FIRST_DAYS.max);
    const all = allJewelsDays();
    expect(all).toBeGreaterThanOrEqual(JEWEL_ALL_DAYS.min);
    expect(all).toBeLessThanOrEqual(JEWEL_ALL_DAYS.max);
    // a recipe with a source that has no supply can never be made
    expect(jewelDays('cinderheart', { ...JEWEL_SUPPLY_KEEN_DAY, crystal: 0 })).toBe(Infinity);
  });

  it('breaking a jewel follows LR1 unchanged while JEWELS_ALWAYS_COME_BACK is off (OWNER OPEN)', () => {
    expect(JEWELS_ALWAYS_COME_BACK).toBe(false);
    const t = getBlockType('cinderheart');
    let back = 0;
    let gems = 0;
    const rng = seededRng(7);
    for (let i = 0; i < 4000; i++) {
      const d = blockDrops(t, rng, { gems: true });
      back += d.materials.cinderheart ?? 0;
      if (d.gems > 0) gems++;
      expect(Object.keys(d.materials).every((k) => k === 'cinderheart')).toBe(true); // no seed: there is none
    }
    expect(back / 4000).toBeCloseTo(BLOCK_DROPS.ultra_rare.block, 1);
    expect(gems / 4000).toBeCloseTo(BLOCK_DROPS.ultra_rare.gem, 1);
    expect(REALM_BLOCK_DROPS.ultra_rare.block).toBeLessThan(1);
  });
});

describe('RB3 the jewel moment and the Book page', () => {
  it('a line when set, and a line when first placed in a room (none for a second one)', () => {
    expect(jewelMadeLine('tarnwater')).toMatch(/^Tarnwater set\./);
    expect(jewelMadeLine('stone')).toBeNull();
    expect(jewelPlaceLine('fernlight', { blocks: {} })).toMatch(/Fernlight/);
    expect(jewelPlaceLine('fernlight', { blocks: { '1,1': [{ id: 'fernlight', hits: 0, hitAt: 0 }] } })).toBeNull();
    expect(jewelPlaceLine('fernlight', { blocks: { '1,1': [{ id: 'cinderheart', hits: 0, hitAt: 0 }] } })).not.toBeNull();
    expect(jewelPlaceLine('stone', { blocks: {} })).toBeNull();
  });

  it('the Jewels page lists all six from day one (grey until seen) with the exact recipe; the Blocks tab never lists them', () => {
    const page = jewelBook({ sunvault: { n: 1, at: 0 } } as never);
    expect(page.map((e) => e.id)).toEqual([...JEWEL_IDS, SEVENFOLD]);
    expect(page.filter((e) => e.found).map((e) => e.id)).toEqual(['sunvault']);
    for (const e of page.filter((x) => isJewelId(x.id))) {
      expect(e.inputs).toEqual(Object.entries(jewelRecipe(e.id as never).inputs).map(([id, qty]) => ({ id, qty })));
      expect(e.look.length).toBeGreaterThan(10);
    }
    const blocksTab = bookEntries('blocks').map((e) => e.id);
    for (const id of JEWEL_IDS) expect(blocksTab).not.toContain(id);
  });
});

describe('RB7 the Sevenfold: the legendary jewel', () => {
  it('legendary, crafted, no seed, in no pack or catalog, precious, never one of the six (the plinth list stays six)', () => {
    const b = getBlockType(SEVENFOLD);
    expect(b.rank).toBe('legendary');
    expect(b.crafted && b.jewel && b.inPack === false && !b.inCatalog && b.seedId === null && b.noSplice).toBe(true);
    expect(isPreciousBlock(SEVENFOLD)).toBe(true);
    expect(isJewelId(SEVENFOLD)).toBe(false);
    expect(isJewelBlock(SEVENFOLD)).toBe(true);
    expect(packPool('blocks').map((e) => e.id)).not.toContain(SEVENFOLD);
    for (const s of SPLICE_RECIPES) expect(String(s.result).replace(/_seed$/, '')).not.toBe(SEVENFOLD);
  });

  it('two carpentry recipes: the two settings (ONE of each of the six) + a Hearthstar OR a Moonwell + the same mine part; nothing else can be bought', () => {
    const [hs, mw] = sevenfoldRecipes();
    expect(sevenfoldRecipes()).toHaveLength(2);
    expect(hs!.inputs).toMatchObject({ hearthstar: 1 });
    expect(mw!.inputs).toMatchObject({ moonwell: 1 });
    for (const r of [hs!, mw!]) {
      expect(r.station).toBe('carpentry');
      expect(r.makesKind).toBe('material');
      const total = sevenfoldTotal(r);
      for (const id of JEWEL_IDS) expect(total[id], id).toBe(1);
      for (const id of SEVENFOLD_SETTINGS) expect(r.inputs[id as never], id).toBe(1);
      expect(Object.keys(r.inputs).length).toBeLessThanOrEqual(4); // the bench holds four kinds (bench.test.ts)
      // the legendary block is the only input a pack may hold (Random Blocks, 0.2%); the six jewels and the mine part never
      for (const k of Object.keys(total).filter((x) => x !== 'hearthstar' && x !== 'moonwell')) expect(BOUGHT.has(k), k).toBe(false);
    }
    for (const id of SEVENFOLD_SETTINGS) {
      expect(RECIPES.filter((x) => x.makes === id)).toHaveLength(1);
      expect(packPool('blocks').map((e) => e.id)).not.toContain(id);
    }
    const { hearthstar: _h, ...restH } = hs!.inputs as Record<string, number>;
    const { moonwell: _m, ...restM } = mw!.inputs as Record<string, number>;
    expect(restH).toEqual(restM);
  });

  it('MEASURED TARGET: 4 to 6 keen weeks (config SEVENFOLD_DAYS), never sooner than all six', () => {
    const d = sevenfoldDays();
    expect(d).toBeGreaterThanOrEqual(SEVENFOLD_DAYS.min);
    expect(d).toBeLessThanOrEqual(SEVENFOLD_DAYS.max);
    expect(d).toBeGreaterThan(allJewelsDays());
  });

  it('crafting the two settings, then the Sevenfold, takes one of each jewel and the legendary block through the ledger; one short = refused', () => {
    let s = createNewPlayer(undefined, 1_000);
    const r = sevenfoldRecipes()[1]!; // the Moonwell one
    for (const [k, n] of Object.entries(sevenfoldTotal(r))) s.player.materials[k as never] = n as never;
    for (const id of SEVENFOLD_SETTINGS) {
      const next = craft(RECIPES.find((x) => x.makes === id)!, s, 2_000);
      expect(next, id).not.toBeNull();
      s = next!;
    }
    const out = craft(r, s, 3_000);
    expect(out).not.toBeNull();
    if (!out) return;
    expect(out.player.materials[SEVENFOLD]).toBe(1);
    for (const id of [...JEWEL_IDS, ...SEVENFOLD_SETTINGS, 'moonwell', 'diamond', 'gold_nugget']) expect(out.player.materials[id as never] ?? 0, id).toBe(0);
    const short = createNewPlayer(undefined, 1_000);
    for (const [k, n] of Object.entries(sevenfoldTotal(r))) if (k !== 'stillfrost') short.player.materials[k as never] = n as never;
    expect(craft(RECIPES.find((x) => x.makes === 'moonward_setting')!, short, 2_000)).toBeNull();
  });

  it('its words: a line when set and when first placed; the Book page names the Moonwell as the stand-in', () => {
    expect(jewelMadeLine(SEVENFOLD)).toMatch(/^Sevenfold set\./);
    expect(jewelPlaceLine(SEVENFOLD, { blocks: {} })).toMatch(/Sevenfold/);
    const e = jewelBook({}).find((x) => x.id === SEVENFOLD)!;
    expect(e.rank).toBe('legendary');
    expect(e.found).toBe(false);
    expect(e.inputs.find((x) => x.id === 'hearthstar')?.or).toBe('moonwell');
    expect(e.settings?.map((x) => x.id)).toEqual([...SEVENFOLD_SETTINGS]);
  });
});
