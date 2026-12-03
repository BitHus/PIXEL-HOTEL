import { describe, expect, it } from 'vitest';
import { hitsToBreak } from './blockHardness.ts';
import { BLOCK_FAMILIES, BLOCK_TYPES, getBlockType } from './blockTypes.ts';
import { hitBlock, placeBlock } from './blocks.ts';
import { SHOVEL_HIT_FACTOR } from './config/sweep.ts';
import { canForge, forgePiece, forgeSlotOpen, nextPiece } from './forge.ts';
import type { GameState } from './gameState.ts';
import { getPiece, ownedShovel, type ShovelType } from './gear.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { toolHardness } from './sweep.ts';
import { bestToolFor, FAMILY_TOOL, HAND_KIT, hitsForKind, kindFamily, lineTierOf, shovelEffect, toolKitOf, type ToolKit } from './toolClass.ts';

const kit = (k: Partial<ToolKit>): ToolKit => ({ ...HAND_KIT, ...k });

describe('WG10 block families', () => {
  it('every block has one of the five families', () => {
    for (const b of BLOCK_TYPES) expect(BLOCK_FAMILIES, b.id).toContain(b.family);
  });
  it('the plan table: soil, wood, stone, glass, metal', () => {
    const fam = (id: string): string => getBlockType(id).family;
    for (const id of ['dirt', 'clay', 'rich_soil']) expect(fam(id), id).toBe('soil');
    for (const id of ['planks', 'thatch', 'wicker', 'hay_bale', 'plank_stairs', 'oak_stairs']) expect(fam(id), id).toBe('wood');
    for (const id of ['stone', 'brick', 'sandstone', 'mossy_stone', 'marble', 'rune_stone', 'frost_brick']) expect(fam(id), id).toBe('stone');
    for (const id of ['glass', 'lantern_block', 'amber_block', 'lava_glass', 'quartz', 'red_glass']) expect(fam(id), id).toBe('glass');
    for (const id of ['copper_plate', 'cinder_block', 'obsidian']) expect(fam(id), id).toBe('metal');
  });
  it('realm kinds take the family of the block they break as; non-blocks have none', () => {
    expect(kindFamily('grass')).toBe('soil');
    expect(kindFamily('t:dirt')).toBe('soil');
    expect(kindFamily('t:sand')).toBe('soil');
    expect(kindFamily('t:stone')).toBe('stone');
    expect(kindFamily('t:cobble')).toBe('stone');
    expect(kindFamily('t:fence')).toBe('wood');
    expect(kindFamily('oak_stairs@2')).toBe('wood');
    for (const k of ['air', 'bedrock', 'lava', 'nope']) expect(kindFamily(k), k).toBeNull();
  });
});

describe('WG10 tools: the right tool is picked by itself', () => {
  it('toolKitOf reads the forged pickaxe, axe and shovel', () => {
    expect(toolKitOf([])).toEqual(HAND_KIT);
    expect(toolKitOf(['iron_pickaxe', 'copper_axe', 'steel_shovel'])).toEqual({ pickaxe: 'iron', axe: 'copper', shovel: 'steel' });
  });
  it('each family has its tool; glass takes the best owned tool of any class', () => {
    expect(FAMILY_TOOL).toEqual({ soil: 'shovel', wood: 'axe', stone: 'pickaxe', metal: 'pickaxe', glass: null });
    const k = kit({ pickaxe: 'copper', axe: 'steel', shovel: 'iron' });
    expect(bestToolFor('soil', k)).toEqual({ tool: 'shovel', tier: 'iron', factor: 0.5 });
    expect(bestToolFor('wood', k)).toEqual({ tool: 'axe', tier: 'steel', factor: 0.5 });
    expect(bestToolFor('stone', k)).toEqual({ tool: 'pickaxe', tier: 'copper', factor: 0.75 });
    expect(bestToolFor('metal', k)).toEqual({ tool: 'pickaxe', tier: 'copper', factor: 0.75 });
    expect(bestToolFor('glass', k)).toEqual({ tool: 'axe', tier: 'steel', factor: 0.5 }); // the lowest factor (the first class on a tie)
    expect(bestToolFor('glass', HAND_KIT)).toEqual({ tool: null, tier: 'hand', factor: 1 });
  });
  it('the wrong tool changes nothing: a steel shovel and axe leave stone at its hand hardness', () => {
    const k = kit({ axe: 'steel', shovel: 'steel' });
    expect(hitsToBreak('stone', { tier: k })).toBe(getBlockType('stone').hardness);
    expect(hitsToBreak('t:stone', { tier: k })).toBe(hitsToBreak('t:stone'));
    expect(hitsToBreak('stone', { tier: kit({ pickaxe: 'steel' }) })).toBe(toolHardness(4, 'steel'));
  });
  it('the right tool needs fewer hits (one block, never under 1)', () => {
    expect(hitsToBreak('planks', { tier: kit({ axe: 'iron' }) })).toBe(toolHardness(3, 'iron'));
    expect(hitsToBreak('planks', { tier: kit({ pickaxe: 'steel' }) })).toBe(3); // a pickaxe is no wood tool
    expect(hitsToBreak('clay', { tier: kit({ shovel: 'steel' }) })).toBe(1);
    expect(hitsToBreak('t:path', { tier: kit({ shovel: 'steel' }) })).toBe(1);
    // basic soil: 2 by hand, 1 with ANY shovel (SHOVEL_HIT_FACTOR 0.5); the pickaxe does not help
    for (const k of ['dirt', 'grass', 't:dirt', 't:sand', 't:tilled', 't:moss']) {
      expect(hitsToBreak(k), k).toBe(2);
      for (const t of ['copper', 'iron', 'steel'] as const) expect(hitsToBreak(k, { tier: kit({ shovel: t }) }), k + t).toBe(1);
      expect(hitsToBreak(k, { tier: kit({ pickaxe: 'steel' }) }), k).toBe(2);
    }
    expect(hitsToBreak('obsidian', { tier: kit({ pickaxe: 'steel' }) })).toBe(4);
  });
  it('a single tier still means every block (balance tables, old callers)', () => {
    expect(hitsForKind(4, 'stone', 'steel')).toBe(2);
    expect(hitsForKind(4, 'stone', undefined)).toBe(4);
    expect(lineTierOf(kit({ pickaxe: 'iron' }))).toBe('iron');
  });
  it('never faster than twice the hand for any kit and any block (tap saving <= 2)', () => {
    const tiers = ['hand', 'copper', 'iron', 'steel'] as const;
    for (const p of tiers)
      for (const a of tiers)
        for (const s of tiers)
          for (const b of BLOCK_TYPES) {
            const h = hitsToBreak(b.id, { tier: { pickaxe: p, axe: a, shovel: s } })!;
            expect(h).toBeGreaterThanOrEqual(1);
            expect(b.hardness / h, b.id).toBeLessThanOrEqual(2 + 1e-9);
          }
  });
});

describe('WG10 the hit rule picks the tool (rooms)', () => {
  const rich = (): GameState => applyChange(createNewPlayer(undefined, 0), { reason: 'debug', gems: 1000, materials: { stone: 10, planks: 10 } }, 0)!;
  const put = (s: GameState, c: number, id: string): GameState => {
    const res = placeBlock(s, s.player.hotelRoomId, c, 3, id, 10, { standing: [], from: null });
    if (!res.ok) throw new Error(res.problem);
    return res.state;
  };
  it('a kit: planks crack against the axe hardness, stone against the pickaxe one', () => {
    const s = put(put(rich(), 3, 'planks'), 5, 'stone');
    const id = s.player.hotelRoomId;
    const k = kit({ axe: 'steel', pickaxe: 'copper' });
    const wood = hitBlock(s, id, 3, 3, 1000, -Infinity, () => 0.99, null, undefined, false, k);
    expect(wood).toMatchObject({ ok: true, kind: 'cracked', hardness: toolHardness(3, 'steel') });
    const stone = hitBlock(s, id, 5, 3, 1000, -Infinity, () => 0.99, null, undefined, false, k);
    expect(stone).toMatchObject({ ok: true, kind: 'cracked', hardness: toolHardness(4, 'copper') });
  });
});

describe('WG10 the shovel at the forge', () => {
  it('copper -> iron -> steel shovel, one slot, the offered slot', () => {
    expect(forgeSlotOpen('shovel')).toBe(true);
    expect(nextPiece([], 'shovel')?.id).toBe('copper_shovel');
    expect(nextPiece(['copper_shovel'], 'shovel')?.id).toBe('iron_shovel');
    expect(nextPiece(['iron_shovel'], 'shovel')?.id).toBe('steel_shovel');
    expect(ownedShovel(['copper_shovel', 'iron_shovel'])?.id).toBe('iron_shovel');
  });
  it('forging takes the bars through the ledger and the next punch on soil uses it', () => {
    let s = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { copper_bar: 2 } }, 0)!;
    expect(canForge(s, 'copper_shovel')).toBe(true);
    s = forgePiece(s, 'copper_shovel', 1)!;
    expect(s.player.gear).toContain('copper_shovel');
    expect(s.player.materials.copper_bar ?? 0).toBe(0);
    expect(toolKitOf(s.player.gear).shovel).toBe('copper');
  });
  it('workshop text names soil and the hit saving', () => {
    expect(shovelEffect(getPiece('copper_shovel') as ShovelType)).toContain(`${Math.round((1 - SHOVEL_HIT_FACTOR.copper) * 100)}% fewer hits`);
  });
});
