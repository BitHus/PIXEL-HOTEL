import { describe, expect, it } from 'vitest';
import { fishWear, FISH_TRADES, fishTradeProblem, fishBonusesOf, getFishTrade, makeFishTrade, rollWaterFind, DROWNED_STAR_CHANCE, MERROW_SCALE_CHANCE } from './index.ts';
import { getClothing } from './clothing.ts';
import { bankCatchResult, castLean, newFishSession, type FishSession } from './fishing.ts';
import { canForge, nextPaidPiece, nextPiece } from './forge.ts';
import { GEAR_PIECES, ownedRod, type RodType } from './gear.ts';
import { applyChange } from './ledger.ts';
import { getMaterialType } from './materials.ts';
import { createNewPlayer } from './newPlayer.ts';
import { nextRod } from './nextRod.ts';
import { seededRng } from './rng.ts';
import { rodBoost, rodUpgradesFor } from './rodUpgrades.ts';
import type { GameState } from './gameState.ts';
import type { GearId, MaterialId } from './types.ts';

const player = (gear: GearId[], materials: Partial<Record<MaterialId, number>> = {}, gems = 0): GameState => {
  const s = createNewPlayer(undefined, 1);
  const p = { ...s, player: { ...s.player, gear, wallet: { ...s.player.wallet, gems } } };
  return Object.keys(materials).length > 0 ? applyChange(p, { reason: 'debug', materials }, 1)! : p;
};

describe('rare finds of the water', () => {
  it('THE REAL ODDS: two million landed catches bring the Drowned Star once in a thousand, whatever the rank', () => {
    const rng = seededRng(2026);
    for (const rank of ['common', 'legendary'] as const) {
      const n = 1_000_000;
      let stars = 0;
      let scales = 0;
      for (let i = 0; i < n; i++) {
        const f = rollWaterFind(rank, rng);
        if (f === 'drowned_star') stars++;
        else if (f) scales++;
      }
      expect(n / stars).toBeGreaterThan(900);
      expect(n / stars).toBeLessThan(1_110);
      expect(scales / n).toBeCloseTo(Math.min(MERROW_SCALE_CHANCE[rank], 1 - DROWNED_STAR_CHANCE), 2);
    }
  });

  it('the find goes into the bag with the catch, through the ledger, and is reported', () => {
    const s: FishSession = { ...newFishSession(seededRng(3), ['basic_rod']), phase: 'done', outcome: 'caught', catchId: 'mudfin', rank: 'common', cm: 12 };
    const got = (top: number) => {
      const r = bankCatchResult(player(['basic_rod']), s, 5, () => top)!;
      return [r.find, r.state.player.materials.mudfin, r.state.player.materials.merrow_scale ?? 0, r.state.player.materials.drowned_star ?? 0];
    };
    expect(got(0.5)).toEqual([undefined, 1, 0, 0]);
    expect(got(0.98)).toEqual(['merrow_scale', 1, 1, 0]);
    expect(got(0.9995)).toEqual(['drowned_star', 1, 0, 1]);
    const lucky = bankCatchResult(player(['basic_rod']), s, 5, () => 0.98)!.state.ledger.filter((l) => l.reason === 'fish');
    expect(lucky, 'one catch = one line, or a fishing quest would count two').toHaveLength(1);
    expect(bankCatchResult(player(['basic_rod']), { ...s, outcome: 'escaped' }, 5, () => 0.9995)).toBeNull();
  });

  it('nothing is bound: finds and clothes are plain items, the star is the only legendary one', () => {
    expect(getMaterialType('merrow_scale').rank).toBe('rare');
    expect(getMaterialType('drowned_star').rank).toBe('legendary');
    for (const t of FISH_TRADES.filter((x) => x.kind === 'clothing')) expect(getClothing(t.id)).toMatchObject({ free: false, pack: false, source: 'fish' });
  });
});

describe('the fishmonger trades', () => {
  it('scales for clothes: the scales go, one real wardrobe copy comes; a second one is a spare', () => {
    let s = player(['basic_rod'], { merrow_scale: 13 });
    s = makeFishTrade(s, 'reedbrim_hat', 9)!;
    expect(s.player.materials.merrow_scale).toBe(7);
    expect(s.player.wardrobe.reedbrim_hat).toBe(1);
    expect(s.ledger.at(-1)).toMatchObject({ reason: 'fish_trade' });
    s = makeFishTrade(s, 'reedbrim_hat', 9)!;
    expect(s.player.wardrobe.reedbrim_hat).toBe(2);
    expect(makeFishTrade(s, 'reedbrim_hat', 9)).toBeNull();
    expect(fishTradeProblem(s, 'reedbrim_hat')).toBe('short');
  });

  it('the merrow rod costs scales and gems and takes the place of any older rod; never a step back', () => {
    const t = getFishTrade('merrow_rod')!;
    const n = t.materials.merrow_scale!;
    expect(fishTradeProblem(player(['copper_reel_rod'], { merrow_scale: n }, t.gems - 1), 'merrow_rod')).toBe('gems');
    const s = makeFishTrade(player(['copper_reel_rod', 'bucket'], { merrow_scale: n }, t.gems), 'merrow_rod', 9)!;
    expect(s.player.gear).toEqual(['bucket', 'merrow_rod']);
    expect(s.player.wallet.gems).toBe(0);
    expect(fishTradeProblem(player(['star_rod'], { merrow_scale: 99 }, 9_999), 'merrow_rod')).toBe('have');
    expect(fishTradeProblem(player(['merrow_rod'], { merrow_scale: 99 }, 9_999), 'merrow_rod')).toBe('have');
  });

  it('the Drowned Star is never spent without the second yes, and then becomes the rod or the gems', () => {
    const s = player(['basic_rod'], { drowned_star: 1, merrow_scale: 6 });
    for (const id of ['star_rod', 'star_sale']) expect(makeFishTrade(s, id, 9)).toBeNull();
    expect(ownedRod(makeFishTrade(s, 'star_rod', 9, true)!.player.gear)!.id).toBe('star_rod');
    const sold = makeFishTrade(s, 'star_sale', 9, true)!;
    expect([sold.player.wallet.gems, sold.player.materials.drowned_star ?? 0]).toEqual([600, 0]);
    expect(makeFishTrade(sold, 'star_sale', 9, true)).toBeNull();
    expect(makeFishTrade(s, 'no_such', 9, true)).toBeNull();
  });

  it('the forge never makes or offers the traded rods; the mithril fittings move along', () => {
    expect(nextPiece(['mithril_rod'], 'rod')).toBeNull();
    expect(nextPaidPiece(['mithril_rod'], 'rod')).toBeNull();
    expect(nextPiece(['merrow_rod'], 'rod')).toBeNull();
    for (const id of ['merrow_rod', 'star_rod'] as const) expect(canForge(player(['mithril_rod']), id)).toBe(false);
    expect(rodUpgradesFor('star_rod')).toEqual(rodUpgradesFor('mithril_rod'));
    expect(rodBoost(['merrow_rod', 'rodup_mithril_keen'])).toEqual(rodBoost(['mithril_rod', 'rodup_mithril_keen']));
    expect(nextRod(['mithril_rod', 'rodup_mithril_keen', 'rodup_mithril_steady'], () => 0)).toMatchObject({ id: 'merrow_rod', missing: { merrow_scale: 18 } });
    expect(nextRod(['star_rod', 'rodup_mithril_keen', 'rodup_mithril_steady'], () => 0)).toBeNull();
  });

  it('every rod is at least as good as the one before it, in everything the reel reads', () => {
    const rods = GEAR_PIECES.filter((g) => g.slot === 'rod') as RodType[];
    for (let i = 1; i < rods.length; i++) {
      const [a, b] = [rods[i - 1]!, rods[i]!];
      expect(b.boxBonus, b.id).toBeGreaterThan(a.boxBonus);
      expect(b.gravityScale, b.id).toBeLessThan(a.gravityScale);
      expect(b.lineHold, b.id).toBeGreaterThan(a.lineHold);
      expect(b.sizeLean ?? 0, b.id).toBeGreaterThanOrEqual(a.sizeLean ?? 0);
      expect(b.rankMultiplier.legendary ?? 1, b.id).toBeGreaterThanOrEqual(a.rankMultiplier.legendary ?? 1);
    }
  });

  it('the clothes help only while worn, each in its own way', () => {
    for (const t of FISH_TRADES.filter((x) => x.kind === 'clothing')) expect(Object.keys(t.effect!), t.id).toHaveLength(1);
    let s = player(['basic_rod'], { merrow_scale: 22 });
    for (const id of ['reedbrim_hat', 'pocket_vest', 'eelskin_waders']) s = makeFishTrade(s, id, 9)!;
    expect(fishBonusesOf(s)).toEqual({});
    s = { ...s, look: { ...s.look, hat: 'reedbrim_hat', outer: 'pocket_vest', shoesStyle: 'eelskin_waders' } };
    expect(fishBonusesOf(s)).toEqual(fishWear(['reedbrim_hat', 'pocket_vest', 'eelskin_waders']));
    const c = newFishSession(seededRng(1), ['basic_rod'], fishBonusesOf(s));
    expect(c.strikeBonusMs).toBe(200);
    expect(castLean(['basic_rod'], fishBonusesOf(s))).toBeCloseTo(0.1);
    expect(castLean(['star_rod'], fishBonusesOf(s), { rankMultiplier: {}, sizeLean: 1 })).toBeCloseTo(1.22);
  });
});
