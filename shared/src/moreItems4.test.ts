// MI-9 CLAW PILE, SECOND SHELF + MI-13 PRESSED BLOOMS AND WILD CURIOS (docs/PLAN-MORE-ITEMS-10DEC.md): content only. Every piece has a real
// source (the claw: skill only, free tries + earned tokens; the workshop: materials only; the daily wild finds: items only), nothing pays
// gems or gold, the claw's rank mix and the wild-find day gate stay as they were.
import { describe, expect, it } from 'vitest';
import { sourceOf } from './book.ts';
import { CLAW_PRIZES, clawPrizeRank, layoutPile } from './claw.ts';
import { CLAW_PILE_MIX, CLAW_SPECIAL_LEGENDARY } from './config/claw.ts';
import { RECIPES, craft, getRecipe } from './crafting.ts';
import { FURNITURE_TYPES, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { interactiveAct } from './interactiveFurniture.ts';
import { CROP_TYPES, getMaterialType } from './materials.ts';
import { CLAW_SHELF2_PIECES, pressedBloomId, WILD_CURIOS } from './moreItems.ts';
import { createNewPlayer } from './newPlayer.ts';
import { FIND_DECOR, findDecor } from './realm/dailyFinds.ts';
import { DAILY_FINDS_DECOR_EVERY } from './config/realmLife.ts';
import { seededRng } from './rng.ts';
import type { MaterialId, Rank } from './types.ts';

const APPEAL: Record<Rank, number> = { common: 2, rare: 3, ultra_rare: 5, legendary: 8 };
const CLAW_VALUE: Record<Rank, number> = { common: 5, rare: 15, ultra_rare: 40, legendary: 100 };

describe('MI-9 claw pile, second shelf (12 prizes)', () => {
  it('12 new prizes, one furniture row each, ranks as the plan, the same value and appeal per rank as the first shelf', () => {
    expect(CLAW_SHELF2_PIECES).toHaveLength(12);
    expect(CLAW_PRIZES).toHaveLength(28);
    for (const id of CLAW_SHELF2_PIECES) {
      const t = getFurnitureType(id);
      expect(FURNITURE_TYPES.filter((x) => x.id === id), id).toHaveLength(1);
      expect(clawPrizeRank(id), id).toBe(t.rank);
      expect(t.inCatalog, id).toBe(false);
      expect(t.noDrop, id).toBe(true);
      expect(t.baseValue, id).toBe(CLAW_VALUE[t.rank]);
      expect(t.appeal, id).toBe(APPEAL[t.rank]);
      expect(RECIPES.some((r) => r.makes === id), id).toBe(false);
      expect(sourceOf(id), id).toBe('Tavern claw');
    }
    expect(CLAW_SHELF2_PIECES.map((id) => getFurnitureType(id).rank)).toEqual([
      'common', 'common', 'common', 'common', 'common', 'rare', 'rare', 'rare', 'rare', 'ultra_rare', 'ultra_rare', 'legendary',
    ]);
    // Every rank of the first shelf keeps the same value: the claw's prize worth per try does not move.
    for (const p of CLAW_PRIZES) expect(getFurnitureType(p.id).baseValue, p.id).toBe(CLAW_VALUE[p.rank]);
  });

  it('the pile keeps its rank mix (rank first, then the prize); Barrelby lies only in the special pile', () => {
    const want = CLAW_PILE_MIX.common + CLAW_PILE_MIX.rare + CLAW_PILE_MIX.ultra_rare + CLAW_PILE_MIX.legendary;
    const seen = new Set<string>();
    for (let d = 0; d < 200; d++) {
      const plain = layoutPile(`2026-12-${d}`, false, seededRng(d + 1));
      expect(plain.prizes).toHaveLength(want);
      for (const r of ['common', 'rare', 'ultra_rare', 'legendary'] as const) {
        expect(plain.prizes.filter((p) => clawPrizeRank(p.id) === r).length, r).toBe(CLAW_PILE_MIX[r]);
      }
      expect(plain.prizes.some((p) => p.id === 'claw_barrelby')).toBe(false);
      const special = layoutPile(`2026-12-${d}`, true, seededRng(d + 1));
      expect(special.prizes.filter((p) => clawPrizeRank(p.id) === 'legendary')).toHaveLength(CLAW_PILE_MIX.legendary + CLAW_SPECIAL_LEGENDARY);
      for (const p of [...plain.prizes, ...special.prizes]) seen.add(p.id);
    }
    for (const id of CLAW_SHELF2_PIECES) expect(seen.has(id), id).toBe(true);
  });

  it('look and use: the slime squishes and Rattles rattles on a tap; the lantern, windmill and toy tavern switch; nothing pays', () => {
    expect(interactiveAct('claw_plush_slime')).toBe('squish');
    expect(interactiveAct('claw_plush_skeleton')).toBe('rattle');
    for (const id of ['claw_paper_lantern', 'claw_toy_windmill', 'claw_toy_tavern']) expect(getFurnitureType(id).use, id).toBe('toggle');
    expect(getFurnitureType('claw_paper_lantern').light).toBeDefined();
    expect(getFurnitureType('claw_toy_tavern').light).toBeDefined();
    expect(getFurnitureType('claw_fair_bunting').w).toBe(64);
  });
});

describe('MI-13 pressed blooms (one frame per crop)', () => {
  const ids = CROP_TYPES.map((c) => pressedBloomId(c.id));
  it('one wall frame per crop (19), rank = the crop rank, workshop: 1 of the crop + 1 glass + 1 wood, worth no more than its inputs', () => {
    expect(ids).toHaveLength(19);
    for (const c of CROP_TYPES) {
      const id = pressedBloomId(c.id);
      const t = getFurnitureType(id);
      expect(t.rank, id).toBe(c.rank);
      expect(t.wall, id).toBe(true);
      expect(t.inCatalog, id).toBe(false);
      expect(t.appeal, id).toBe(APPEAL[t.rank]);
      expect(t.placeIn, id).toBe('both');
      const r = getRecipe(id);
      expect(r.station, id).toBe('carpentry');
      expect(r.inputs, id).toEqual({ [c.id]: 1, glass: 1, wood: 1 });
      const worth = Object.entries(r.inputs).reduce((v, [m, n]) => v + (n ?? 0) * getMaterialType(m as MaterialId).baseValue, 0);
      expect(t.baseValue, id).toBeLessThanOrEqual(worth);
      expect(sourceOf(id), id).toBe('Crafted');
    }
  });

  it('crafting one eats the inputs and pays nothing', () => {
    const s = createNewPlayer(undefined, 1000);
    const rich: GameState = { ...s, player: { ...s.player, materials: { ...s.player.materials, pumpkin: 1, glass: 1, wood: 5 } } };
    const made = craft(getRecipe('pressed_pumpkin'), rich, 1500)!;
    expect(made.items.some((i) => i.typeId === 'pressed_pumpkin')).toBe(true);
    expect(made.player.materials.pumpkin ?? 0).toBe(0);
    expect(made.player.materials.glass ?? 0).toBe(0);
    expect(made.player.materials.wood).toBe(4);
    expect(made.player.wallet).toEqual(rich.player.wallet);
  });
});

describe('MI-13 wild curios (daily wild finds)', () => {
  it('8 curios, found only (no catalog, no recipe), common or rare, in the daily-find decor list', () => {
    expect(WILD_CURIOS).toHaveLength(8);
    for (const id of WILD_CURIOS) {
      const t = getFurnitureType(id);
      expect(t.inCatalog, id).toBe(false);
      expect(RECIPES.some((r) => r.makes === id), id).toBe(false);
      expect(['common', 'rare']).toContain(t.rank);
      expect(t.appeal, id).toBe(APPEAL[t.rank]);
      expect(FIND_DECOR, id).toContain(id);
      expect(sourceOf(id), id).toBe('Wild finds on your land');
    }
    expect(WILD_CURIOS.filter((id) => getFurnitureType(id).rank === 'rare')).toEqual(['curio_acorn_garland', 'curio_amber_bug', 'curio_fox_skull']);
  });

  it('every curio comes round within one pass of the decor list (no repeats until the list ends)', () => {
    const L = FIND_DECOR.length;
    const got = Array.from({ length: L }, (_, j) => findDecor(12345, (j + 1) * DAILY_FINDS_DECOR_EVERY));
    for (const id of WILD_CURIOS) expect(got, id).toContain(id);
  });
});
