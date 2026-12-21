// 3D blocks and plants: every block id and every seed has a look, the looks are data-driven (a block with no data line still gets one),
// stacks and cracks map to instances, and plants map to the right growth stage and ripe state.
import { describe, expect, it } from 'vitest';
import { allSeedIds, BLOCK_CRACK_STAGES, BLOCK_STACK_MAX, BLOCK_TYPES, FAMILY_CELLS, createRoom, familyCell, formOf, getBlockType, isFormWork, isPaletteName, type Plant, type Room } from '@pixel-hotel/shared';
import { BLOCK_H, BLOCK_W, blockInstances, blockY, cellTop, groupBy, groupByCrack, isTopOfStack, nextHealAt, SOIL_TOP } from './blockLayout.ts';
import { BLOCK_LOOK_DATA, BLOCK_OVERLAY_LIST, BLOCK_PATTERN_LIST, blockLook, makeLook, patternFromName } from './blockLooks.ts';
import { rareFxOf } from './rareBlockFx.ts';
import { PLANT_FORMS, plantLook, plantState, stageScale } from './plantLooks.ts';

function roomWith(blocks: Room['blocks'], plants: Room['plants'] = {}): Room {
  return { ...createRoom(1, 'farm', 1, 1), blocks, plants };
}

describe('3D block looks (data-driven)', () => {
  it('every block id has a data line (or is a worked block of the splice tree, derived) and a valid look', () => {
    for (const b of BLOCK_TYPES) {
      const derived = familyCell(b.id) !== undefined && familyCell(b.id)!.existing !== true;
      expect(BLOCK_LOOK_DATA[b.id] !== undefined || derived, b.id).toBe(true);
      expect(BLOCK_LOOK_DATA[b.id] !== undefined && derived, `${b.id}: a derived block needs no data line`).toBe(false);
      const l = blockLook(b.id);
      expect(BLOCK_PATTERN_LIST).toContain(l.pattern);
      expect(BLOCK_OVERLAY_LIST).toContain(l.overlay);
      for (const c of [l.base, l.detail, l.top]) expect(isPaletteName(c), `${b.id} ${c}`).toBe(true);
      expect(l.opacity).toBeGreaterThan(0);
      expect(l.opacity).toBeLessThanOrEqual(1);
    }
  });

  it('SPLICE TREE (plan 2.4 machine check): no two blocks share a look key; a worked block differs from its material and from every block of the same work in two channels', () => {
    const keys = new Map<string, string>();
    // S4: a grown shape (granite stairs) shares its material's look on purpose (checked below); every other block has its own
    const shape = (id: string): boolean => formOf(id) !== undefined && familyCell(id)?.existing !== true;
    for (const b of BLOCK_TYPES.filter((x) => !shape(x.id))) {
      const k = blockLook(b.id).key;
      expect(keys.get(k), `${b.id} looks like ${keys.get(k)}`).toBeUndefined();
      keys.set(k, b.id);
    }
    const channels = (x: string, y: string): number => {
      const a = blockLook(x);
      const c = blockLook(y);
      return [a.pattern !== c.pattern, a.overlay !== c.overlay, a.top !== c.top, a.base !== c.base, a.detail !== c.detail, a.mortar !== c.mortar, Math.abs(a.shine - c.shine) >= 0.2].filter(Boolean).length;
    };
    const cells = FAMILY_CELLS.filter((c) => !c.existing && !isFormWork(c.w));
    for (const c of cells) {
      expect(channels(c.id, c.m), `${c.id} vs its material ${c.m}`).toBeGreaterThanOrEqual(2);
      for (const o of cells) if (o.id !== c.id && o.w === c.w) expect(channels(c.id, o.id), `${c.id} vs ${o.id}`).toBeGreaterThanOrEqual(2);
    }
  });

  it('SPLICE TREE S4: a grown shape wears its material\'s look (same face, one shared texture); a rare shape shows its rank (sheen + emblem)', () => {
    const shapes = FAMILY_CELLS.filter((c) => !c.existing && isFormWork(c.w));
    expect(shapes).toHaveLength(47);
    for (const c of shapes) {
      const a = blockLook(c.id);
      const m = blockLook(c.m);
      expect([a.pattern, a.overlay, a.base, a.detail, a.top, a.mortar], c.id).toEqual([m.pattern, m.overlay, m.base, m.detail, m.top, m.mortar]);
      const rank = getBlockType(c.id).rank;
      if (rank === getBlockType(c.m).rank) expect(a.key, c.id).toBe(m.key);
      else expect(a.rarity, c.id).toBe('sheen');
      expect(rareFxOf(c.id) !== null, c.id).toBe(rank !== 'common');
    }
    expect(blockLook('stone_brick_stairs').rarity).toBe('sheen'); // a second work: rare, though stone bricks are common
    expect(rareFxOf('stone_brick_stairs')!.emblem).toBe('glint');
    expect(rareFxOf('marble_post')!.emblem).toBe('glint'); // B3: marble's gold vein is in its face
    expect(blockLook('granite_slab').key).toBe(blockLook('granite').key);
  });

  it('every data line names a real block, a known pattern and palette colours (no typos)', () => {
    const ids = new Set(BLOCK_TYPES.map((b) => b.id as string));
    for (const [id, e] of Object.entries(BLOCK_LOOK_DATA)) {
      if (id.startsWith('_')) continue;
      expect(ids.has(id), id).toBe(true);
      if (e.pattern) expect(BLOCK_PATTERN_LIST, id).toContain(e.pattern);
      if (e.overlay) expect(BLOCK_OVERLAY_LIST, id).toContain(e.overlay);
      for (const c of [e.base, e.detail, e.top, e.mortar]) if (c !== undefined) expect(isPaletteName(c), `${id} ${c}`).toBe(true);
    }
  });

  it('a block with no data line gets a look from its name, icon colours and rank (no code needed)', () => {
    expect(patternFromName('oak_log', 'Oak log')).toBe('planks');
    expect(patternFromName('red_brick', 'Red brick')).toBe('brick');
    expect(patternFromName('wool_white', 'White wool')).toBe('cloth');
    expect(patternFromName('mystery', 'Mystery block')).toBe('stone');
    const l = makeLook('gold_tile', 'Gold tile', ['gold', 'butter'], 'legendary', undefined);
    expect(l.pattern).toBe('tile');
    expect(l.base).toBe('gold');
    expect(l.rarity).toBe('radiant');
    expect(l.glow).toBeGreaterThan(0);
    // An unknown colour in data falls back to the icon colour.
    expect(makeLook('x', 'X', ['slate'], 'common', { base: 'not_a_colour' }).base).toBe('slate');
  });

  it('the rarity effect follows the rank, and equal looks share one key (one mesh, one texture)', () => {
    expect(makeLook('a', 'A', ['slate'], 'common', { pattern: 'stone' }).rarity).toBe('none');
    expect(makeLook('a', 'A', ['slate'], 'rare', { pattern: 'stone' }).rarity).toBe('sheen');
    expect(makeLook('a', 'A', ['slate'], 'ultra_rare', { pattern: 'stone' }).rarity).toBe('twinkle');
    expect(makeLook('a', 'A', ['slate'], 'common', { pattern: 'stone' }).key).toBe(makeLook('b', 'B', ['slate'], 'common', { pattern: 'stone' }).key);
    expect(new Set(BLOCK_TYPES.map((b) => blockLook(b.id).key)).size).toBeLessThanOrEqual(BLOCK_TYPES.length);
  });
});

describe('3D block layout', () => {
  const cell = (id: string, hits = 0, hitAt = 0) => ({ id: id as never, hits, hitAt });

  it('a room block is a full cube (owner 3 Dec "half blocks"): the square side texture is never squashed, stacks sit flush', () => {
    // The side faces carry one square 32x32 texture (BoxGeometry uv 0..1): face width / height must be 1 or the courses squash.
    expect(BLOCK_W / BLOCK_H).toBeCloseTo(1);
    expect(BLOCK_H).toBeGreaterThan(0.9);
    // No gap and no overlap between stacked blocks (a seam would read as a cut).
    for (let level = 0; level < BLOCK_STACK_MAX; level++) expect(blockY(level + 1) - blockY(level)).toBeCloseTo(BLOCK_H);
  });

  it('stacks of up to 3 map to one instance per block with its level', () => {
    const stack = Array.from({ length: BLOCK_STACK_MAX }, (_, i) => cell(i % 2 ? 'stone' : 'dirt'));
    const room = roomWith({ '2,3': stack, '4,4': [cell('glass')] });
    const list = blockInstances(room, 0);
    expect(list).toHaveLength(BLOCK_STACK_MAX + 1);
    expect(list.filter((b) => b.c === 2).map((b) => b.level)).toEqual([0, 1, 2]);
    expect(cellTop(room, 2, 3)).toBeCloseTo(BLOCK_H * BLOCK_STACK_MAX);
    expect(cellTop(room, 4, 4)).toBeCloseTo(BLOCK_H);
    expect(cellTop(room, 0, 0)).toBe(SOIL_TOP);
    expect(list.filter((b) => isTopOfStack(room, b)).length).toBe(2);
  });

  it('crack stages come from the shared rule and heal; the change key only changes when a group changes', () => {
    const now = 10_000;
    const room = roomWith({ '1,1': [cell('brick', 3, now - 100)], '2,1': [cell('brick')] });
    const list = blockInstances(room, now);
    const cracked = list.find((b) => b.c === 1)!;
    expect(cracked.crack).toBeGreaterThan(0);
    expect(cracked.crack).toBeLessThan(BLOCK_CRACK_STAGES);
    expect(groupByCrack(list).size).toBe(1);
    expect(nextHealAt(room, now)).toBeGreaterThan(now);
    // Long after: healed.
    expect(blockInstances(room, now + 60_000).every((b) => b.crack === 0)).toBe(true);
    const a = groupBy(list, (b) => b.id).get('brick')!.key;
    const b = groupBy(blockInstances(roomWith({ '1,1': [cell('brick', 1, now)], '2,1': [cell('brick')] }), now), (x) => x.id).get('brick')!.key;
    expect(a).toBe(b); // a crack alone does not rewrite the block mesh
  });
});

describe('3D plant looks and stages', () => {
  it('every seed of the game has a plant form and palette colours', () => {
    for (const seed of allSeedIds()) {
      const l = plantLook(seed);
      expect(PLANT_FORMS, seed).toContain(l.form);
      for (const c of [l.main, l.accent, l.leaf]) expect(isPaletteName(c), `${seed} ${c}`).toBe(true);
    }
  });

  it('forms follow what a seed grows', () => {
    expect(plantLook('turnip_seed' as never).form).toBe('root');
    expect(plantLook('pumpkin_seed' as never).form).toBe('pumpkin');
    expect(plantLook('brown_cap_seed' as never).form).toBe('mushroom');
    expect(plantLook('stone_seed' as never).form).toBe('blockbud');
    expect(plantLook('hopvine_seed' as never).form).toBe('vine');
  });

  it('maps a plant to sprout, small, full and ripe on the clock', () => {
    const p: Plant = { seed: 'turnip_seed' as never, plantedAt: 1000, readyAt: 11_000 };
    expect(plantState(p, 1000)).toMatchObject({ stage: 'sprout', ripe: false, grow: 0, spliced: false });
    expect(plantState(p, 7000).stage).toBe('small');
    expect(plantState(p, 11_000)).toMatchObject({ stage: 'full', ripe: true, grow: 1 });
    expect(plantState({ ...p, with: 'potato_seed' as never }, 0).spliced).toBe(true);
    expect(stageScale('sprout')).toBeLessThan(stageScale('small'));
    expect(stageScale('small')).toBeLessThan(stageScale('full'));
  });
});
