// MI-11 GARDEN AND BARN (docs/PLAN-MORE-ITEMS-10DEC.md): content only. Every piece has a real source (Plank & Peg sells four as gem
// sinks, the workshop makes eight from materials only), appeal is the median of its rank, nothing pays gems or gold (rules 3, 5, 8).
import { describe, expect, it } from 'vitest';
import { RECIPES, craft, getRecipe } from './crafting.ts';
import { FURNITURE_TYPES, fitsRoomKind, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { getMaterialType } from './materials.ts';
import { GARDEN_BARN_PIECES } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { stallOfItem } from './square.ts';
import type { Room } from './room.ts';
import type { MaterialId, Rank } from './types.ts';

const fresh = (): GameState => createNewPlayer(undefined, 1000);
const APPEAL: Record<Rank, number> = { common: 2, rare: 3, ultra_rare: 5, legendary: 8 };

describe('MI-11 Garden and Barn (12 garden and yard pieces)', () => {
  it('12 pieces, one row each, appeal = the median of their rank, ranks as the plan', () => {
    expect(GARDEN_BARN_PIECES).toHaveLength(12);
    for (const id of GARDEN_BARN_PIECES) {
      const t = getFurnitureType(id);
      expect(FURNITURE_TYPES.filter((x) => x.id === id), id).toHaveLength(1);
      expect(t.appeal, id).toBe(APPEAL[t.rank]);
      expect(t.theme, id).toBe('farm');
      expect(t.placeIn, id).toBe('both');
      expect(t.w % 32, id).toBe(0);
      expect(t.d % 32, id).toBe(0);
    }
    expect(GARDEN_BARN_PIECES.map((id) => getFurnitureType(id).rank)).toEqual([
      'common', 'common', 'common', 'common', 'common', 'common', 'common', 'rare', 'rare', 'rare', 'rare', 'ultra_rare',
    ]);
  });

  it('they fit the hotel room, the tavern and the farm room', () => {
    for (const kind of ['hotel', 'shop', 'farm'] as const) {
      const room = { kind } as Room;
      for (const id of GARDEN_BARN_PIECES) expect(fitsRoomKind(getFurnitureType(id), room), `${id} ${kind}`).toBe(true);
    }
  });

  it('sources: four at Plank & Peg (gem sinks), eight workshop recipes that only eat materials worth at least the piece', () => {
    for (const id of ['wheelbarrow', 'rain_barrel', 'crop_crates', 'hay_cart']) {
      const t = getFurnitureType(id);
      expect(t.inCatalog, id).toBe(true);
      expect(t.category, id).toBe('farm_furniture');
      expect(stallOfItem('furniture', id), id).toBe('plank_peg');
      expect(RECIPES.some((r) => r.makes === id), id).toBe(false);
    }
    const crafted: Record<string, Partial<Record<MaterialId, number>>> = {
      picket_fence: { planks: 1 },
      bird_bath: { stone: 4 },
      tool_rack: { planks: 3, copper_bar: 1 },
      bee_skep: { thatch: 4, honey_root: 1 },
      sundial: { stone: 4, copper_bar: 1 },
      garden_well: { stone: 12, wood: 4, cloth: 1 },
      pumpkin_scarecrow: { pumpkin: 2, hay_bale: 2, cloth: 1 },
      rose_arch: { planks: 4, berry: 3, red_dye: 2 },
    };
    for (const [id, inputs] of Object.entries(crafted)) {
      const t = getFurnitureType(id);
      expect(t.inCatalog, id).toBe(false);
      expect(stallOfItem('furniture', id), id).toBeNull();
      const rs = RECIPES.filter((r) => r.makes === id);
      expect(rs, id).toHaveLength(1);
      expect(rs[0]).toMatchObject({ station: 'carpentry', makesKind: 'furniture', inputs });
      const cost = Object.entries(rs[0]!.inputs).reduce((a, [m, n]) => a + getMaterialType(m as MaterialId).baseValue * (n ?? 0), 0);
      expect(t.baseValue, id).toBeLessThanOrEqual(cost);
    }
    expect(Object.keys(crafted).length + 4).toBe(GARDEN_BARN_PIECES.length);
  });

  it('uses as the plan: sundial = clock, garden well and pumpkin scarecrow = toggle, the scarecrow and the rose arch give light', () => {
    expect(getFurnitureType('sundial').use).toBe('clock');
    expect(getFurnitureType('garden_well')).toMatchObject({ use: 'toggle', w: 64, d: 64 });
    expect(getFurnitureType('pumpkin_scarecrow').use).toBe('toggle');
    expect(getFurnitureType('pumpkin_scarecrow').light).toBeDefined();
    expect(getFurnitureType('rose_arch').light).toBeDefined();
    for (const id of GARDEN_BARN_PIECES) expect(getFurnitureType(id).sittable, id).toBe(false);
  });

  it('crafting the rose arch only eats materials (no gems, no gold) and gives one piece', () => {
    const s = fresh();
    const inputs = getRecipe('rose_arch').inputs;
    const rich: GameState = { ...s, player: { ...s.player, materials: { ...s.player.materials, ...inputs } } };
    const next = craft(getRecipe('rose_arch'), rich, 3000)!;
    expect(next).not.toBeNull();
    expect(next.player.wallet).toEqual(rich.player.wallet);
    expect(next.items.filter((i) => i.typeId === 'rose_arch')).toHaveLength(1);
    for (const m of Object.keys(inputs)) expect(next.player.materials[m as MaterialId] ?? 0, m).toBe(s.player.materials[m as MaterialId] ?? 0);
  });
});
