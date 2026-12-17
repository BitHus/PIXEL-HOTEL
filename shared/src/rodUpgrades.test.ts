import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ROD_UPGRADE_BOX_CAP,
  ROD_UPGRADE_FISH_MAX,
  ROD_UPGRADE_FISH_MIN,
  ROD_UPGRADE_GRAVITY_FLOOR,
  ROD_UPGRADE_STRIKE_CAP_MS,
} from './config.ts';
import { CATCH_TYPES, getCatchType } from './fish.ts';
import { newFishSession } from './fishing.ts';
import { forgePiece } from './forge.ts';
import type { GameState } from './gameState.ts';
import { GEAR_PIECES } from './gear.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { ROD_UPGRADES, applyRodUpgrade, rodBoost, rodUpgradeCost, rodUpgradeProblem, rodUpgradesFor } from './rodUpgrades.ts';
import { ledgerMaterials } from './testState.ts';
import type { GearId, MaterialId } from './types.ts';

function withGear(gear: GearId[], materials: Partial<Record<MaterialId, number>> = {}): GameState {
  const s = Object.keys(materials).length ? applyChange(createNewPlayer(), { reason: 'debug', materials }, 0)! : createNewPlayer();
  return { ...s, player: { ...s.player, gear } };
}
const rods = GEAR_PIECES.filter((g) => g.slot === 'rod').map((g) => g.id);

describe('rod upgrades: the data gate', () => {
  it('every fitting fits a forged rod, uses bars + ONE kind of 3-5 lakeside fish + one fished-up thing, and has ONE effect', () => {
    expect(ROD_UPGRADES.length).toBeGreaterThan(0);
    expect(new Set(ROD_UPGRADES.map((u) => u.id)).size).toBe(ROD_UPGRADES.length);
    for (const u of ROD_UPGRADES) {
      expect(rods).toContain(u.rod);
      expect(Object.values(u.bars).reduce((a, n) => a + (n ?? 0), 0)).toBeGreaterThan(0);
      const fish = Object.entries(u.fish);
      expect(fish).toHaveLength(1);
      const [fishId, n] = fish[0]!;
      expect(n).toBeGreaterThanOrEqual(ROD_UPGRADE_FISH_MIN);
      expect(n).toBeLessThanOrEqual(ROD_UPGRADE_FISH_MAX);
      expect(getCatchType(fishId)).toMatchObject({ kind: 'fish' });
      expect(getCatchType(fishId).only).toBeFalsy(); // it bites at the lakeside: always reachable
      expect(getCatchType(u.thing)).toMatchObject({ kind: 'thing' });
      expect(Object.keys(u.effect)).toHaveLength(1);
    }
  });

  it('all fittings of one rod together stay inside the caps', () => {
    for (const rod of rods) {
      const ids = rodUpgradesFor(rod).map((u) => u.id);
      const b = rodBoost([rod, ...ids]);
      expect(b.strikeMs).toBeLessThanOrEqual(ROD_UPGRADE_STRIKE_CAP_MS);
      expect(b.boxBonus).toBeLessThanOrEqual(ROD_UPGRADE_BOX_CAP);
      expect(b.gravityScale).toBeGreaterThanOrEqual(ROD_UPGRADE_GRAVITY_FLOOR);
    }
  });
});

describe('rod upgrades: the reel', () => {
  it('a fitting changes only the window, the box or the drag, never what bites (same seed = same catch, same rank, same size)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000_000 }), fc.constantFrom(...rods), (seed, rod) => {
        const all = [rod, ...rodUpgradesFor(rod).map((u) => u.id)];
        const plain = newFishSession(seededRng(seed), [rod]);
        const fitted = newFishSession(seededRng(seed), all);
        expect([fitted.catchId, fitted.rank, fitted.cm, fitted.waitMs]).toEqual([plain.catchId, plain.rank, plain.cm, plain.waitMs]);
        const b = rodBoost(all);
        expect(fitted.boxSize).toBe(plain.boxSize + b.boxBonus);
        expect(fitted.gravityScale).toBeCloseTo(plain.gravityScale * b.gravityScale);
        expect(fitted.strikeBonusMs ?? 0).toBe((plain.strikeBonusMs ?? 0) + b.strikeMs);
      }),
      { numRuns: 60 },
    );
  });

  it('fittings work only on the rod they fit (forging the next rod leaves them inert) and only while switched on', () => {
    expect(rodBoost(['copper_reel_rod', 'rodup_copper_wide'])).toEqual({ strikeMs: 0, boxBonus: 4, gravityScale: 1 });
    expect(rodBoost(['mithril_rod', 'rodup_copper_wide', 'rodup_copper_keen'])).toEqual({ strikeMs: 0, boxBonus: 0, gravityScale: 1 });
    expect(rodBoost(['rodup_copper_wide'])).toEqual({ strikeMs: 0, boxBonus: 0, gravityScale: 1 });
    expect(rodBoost(['copper_reel_rod', 'rodup_copper_wide'], false)).toEqual({ strikeMs: 0, boxBonus: 0, gravityScale: 1 });
  });
});

describe('rod upgrades: fitting at the Forge', () => {
  const u = ROD_UPGRADES.find((x) => x.id === 'rodup_copper_wide')!;
  const cost = rodUpgradeCost(u);

  it('uses up exactly the bars, fish and thing through the ledger and adds the fitting to the gear, once', () => {
    const s = withGear(['copper_reel_rod'], { ...cost, mudfin: 2 });
    const next = applyRodUpgrade(s, u.id, 5)!;
    expect(next).not.toBeNull();
    for (const [id, n] of Object.entries(cost)) expect(next.player.materials[id as MaterialId] ?? 0).toBe((s.player.materials[id as MaterialId] ?? 0) - (n ?? 0));
    expect(next.player.materials.mudfin).toBe(s.player.materials.mudfin);
    expect(next.player.gear).toEqual(['copper_reel_rod', u.id]);
    expect(next.player.wallet.gems).toBe(s.player.wallet.gems); // never gems in or out
    expect(next.ledger.at(-1)).toMatchObject({ reason: 'forge' });
    expect(ledgerMaterials(next)).toEqual(next.player.materials);
    expect(rodUpgradeProblem(next, u.id)).toBe('owned');
    expect(applyRodUpgrade(next, u.id, 6)).toBeNull();
  });

  it('refuses without the rod, while off, for an unknown id', () => {
    expect(rodUpgradeProblem(withGear([], cost), u.id)).toBe('no_rod');
    expect(rodUpgradeProblem(withGear(['mithril_rod'], cost), u.id)).toBe('no_rod');
    expect(rodUpgradeProblem(withGear(['copper_reel_rod'], cost), u.id, false)).toBe('off');
    expect(applyRodUpgrade(withGear(['copper_reel_rod'], cost), u.id, 1, false)).toBeNull();
    expect(rodUpgradeProblem(withGear(['copper_reel_rod'], cost), 'copper_sword')).toBe('unknown');
  });

  it('works exactly when every part is in the bag; a refusal changes nothing (property)', () => {
    const keys = Object.keys(cost) as MaterialId[];
    fc.assert(
      fc.property(fc.constantFrom(...ROD_UPGRADES), fc.array(fc.integer({ min: 0, max: 6 }), { minLength: 6, maxLength: 6 }), (up, counts) => {
        const c = rodUpgradeCost(up);
        const ks = Object.keys(c) as MaterialId[];
        const mats = Object.fromEntries(ks.map((k, i) => [k, counts[i % counts.length]!]).filter(([, n]) => (n as number) > 0));
        const s = withGear([up.rod], mats);
        const enough = ks.every((k) => (s.player.materials[k] ?? 0) >= (c[k] ?? 0));
        const next = applyRodUpgrade(s, up.id, 1);
        expect(next !== null).toBe(enough);
        if (next) for (const k of ks) expect(next.player.materials[k] ?? 0).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: 120 },
    );
    expect(keys.length).toBeGreaterThan(2);
  });

  it('a fitting in the gear never blocks forging the next rod', () => {
    const s = withGear(['copper_reel_rod', 'rodup_copper_wide'], { mithril_bar: 4 });
    const next = forgePiece(s, 'mithril_rod', 1)!;
    expect(next.player.gear).toEqual(['rodup_copper_wide', 'mithril_rod']);
  });

  it('fished-up things the item card shows a line for', () => {
    expect(CATCH_TYPES.find((c) => c.id === 'rusty_key')?.line).toBeTruthy();
    expect(CATCH_TYPES.find((c) => c.id === 'message_bottle')?.line).toBeTruthy();
  });
});
