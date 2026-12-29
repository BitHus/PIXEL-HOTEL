import { describe, expect, it } from 'vitest';
import { FISH_TICK_MS } from './config.ts';
import { pullHoldS, tensionStep } from './fishFight.ts';
import { newFishSession } from './fishing.ts';
import { GEAR_PIECES, type RodType } from './gear.ts';
import { nextRod, nextRodLine } from './nextRod.ts';
import { seededRng } from './rng.ts';
import type { GearId, MaterialId } from './types.ts';

const stock = (have: Partial<Record<MaterialId, number>>) => (id: MaterialId) => have[id] ?? 0;
const rods = GEAR_PIECES.filter((g) => g.slot === 'rod') as RodType[];

describe('the rod ladder', () => {
  it('every rod holds a hard pull a good third of a second longer, and the reel really counts it', () => {
    const s = rods.map((r) => pullHoldS(r.lineHold));
    for (let i = 1; i < s.length; i++) expect(s[i]!).toBeGreaterThan(s[i - 1]! + 0.33);
    expect(newFishSession(seededRng(1), ['basic_rod']).lineHold).toBeUndefined();
    rods.forEach((r, i) => {
      const hold = newFishSession(seededRng(1), [r.id]).lineHold ?? 1;
      let t = 0;
      let ms = 0;
      for (; t < 1; ms += FISH_TICK_MS) t = tensionStep(t, { style: 'heavy', rank: 'rare', mood: 'pull', held: true, scale: 1 / hold }, FISH_TICK_MS / 1000);
      expect(Math.abs(ms / 1000 - s[i]!)).toBeLessThanOrEqual(0.051);
    });
  });
  it('names the next rod, what it gives and what is missing', () => {
    expect(nextRodLine(nextRod(['basic_rod'], stock({ copper_bar: 1 }))!)).toBe('Next: Copper-reel rod (the line holds a hard pull 2.2 s instead of 1.8, and rare fish bite more often). Still needs 3 copper bars.');
    expect(nextRod([], stock({}))!.id).toBe('copper_reel_rod');
    expect(nextRodLine(nextRod(['copper_reel_rod'], stock({ mithril_bar: 4 }))!)).toContain('make it in the Workshop');
  });
  it('after the best forged rod come its fittings, then the rod of the fishmonger, then nothing', () => {
    const gear = ['mithril_rod', 'rodup_copper_wide'] as GearId[];
    expect(nextRodLine(nextRod(gear, stock({ stripe_pike: 1 }))!)).toBe('Next: Whisper line (more time to hook a bite). Still needs 1 mithril bar, 3 stripe pike and 1 message bottle.');
    expect(nextRod([...gear, 'rodup_mithril_keen'] as GearId[], stock({}))!.id).toBe('rodup_mithril_steady');
    expect(nextRod([...gear, 'rodup_mithril_keen', 'rodup_mithril_steady'] as GearId[], stock({}))!.id).toBe('merrow_rod');
    expect(nextRodLine(nextRod([...gear, 'rodup_mithril_keen', 'rodup_mithril_steady'] as GearId[], stock({ merrow_scale: 20 }))!)).toContain('see the fishmonger');
    expect(nextRod(['merrow_rod', 'rodup_mithril_keen', 'rodup_mithril_steady'] as GearId[], stock({}))).toBeNull();
  });
});
