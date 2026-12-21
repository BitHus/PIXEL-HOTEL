import { describe, expect, it } from 'vitest';
import { STAGES } from './balance.ts';
import {
  cappedPoissonMean,
  spliceLifetime,
  containerValue,
  finiteDayValue,
  focusedPerActivity,
  hoursToTopPiece,
  ladderItemValue,
  sourceRows,
  surpriseGateFailures,
  surpriseMixedHour,
} from './balanceSurprise.ts';
import { SURPRISE_GATES, SURPRISE_TIERS } from './config/surprise.ts';
import { ladderItemIds, type SurpriseMode } from './surprise.ts';

const MODES: SurpriseMode[] = ['tavern', 'fish', 'mine', 'crypt', 'farm', 'realm'];

describe('surprise ladder balance (V1 gates, vault Verrassingsladder section 7)', () => {
  it('every ladder item has a value (known id or a set piece)', () => {
    for (const id of ladderItemIds()) expect(ladderItemValue(id), id).toBeGreaterThan(0);
  });

  it('a higher tier is worth more in every mode', () => {
    for (const m of MODES) {
      const v = SURPRISE_TIERS.map((t) => containerValue(m, t));
      for (let i = 1; i < v.length; i++) expect(v[i]!, `${m} ${SURPRISE_TIERS[i]}`).toBeGreaterThan(v[i - 1]!);
    }
  });

  it('all gates hold: containers per mixed / focused hour, value share of the gem-hour, the finite day', () => {
    expect(surpriseGateFailures()).toEqual([]);
    for (const s of STAGES) {
      const h = surpriseMixedHour(s);
      expect(h.containers).toBeGreaterThan(0);
      expect(h.containers).toBeLessThanOrEqual(SURPRISE_GATES.maxPerMixedHour);
      expect(h.valueShare).toBeLessThanOrEqual(SURPRISE_GATES.maxValueShare);
      for (const n of focusedPerActivity(s).values()) expect(n).toBeLessThanOrEqual(SURPRISE_GATES.maxPerFocusedHour);
      expect(finiteDayValue(s).minutes).toBeLessThanOrEqual(SURPRISE_GATES.maxFiniteDayMinutes);
    }
  });

  it('splice milestone chests are finite: 100 splices = 13 chests (10 silver, 3 gold)', () => {
    expect(spliceLifetime(100)).toMatchObject({ chests: 13, silver: 10, gold: 3 });
    expect(spliceLifetime(1).chests).toBe(1);
  });

  it('the capped mine mean is below the plain mean and below the cap', () => {
    expect(cappedPoissonMean(1.5, 2)).toBeLessThan(1.5);
    expect(cappedPoissonMean(50, 2)).toBeCloseTo(2, 5);
    expect(cappedPoissonMean(0, 2)).toBe(0);
  });

  it('the mine chest (R21-CHEST-1c) is a rare deep find: under one a focused hour, only from the vault depth, worth more than a pouch', () => {
    expect(sourceRows('level3').some((r) => r.id === 'mine_chest')).toBe(false);
    const rows = sourceRows('level8');
    const chest = rows.find((r) => r.id === 'mine_chest')!;
    const pouch = rows.find((r) => r.id === 'mine_pouch')!;
    expect(chest.focused).toBeGreaterThan(0.3);
    expect(chest.focused).toBeLessThan(1);
    expect(chest.value).toBeGreaterThan(pouch.value * 1.5);
  });

  it('every hourly source is reachable: a top piece comes in finite time', () => {
    for (const s of STAGES) {
      expect(sourceRows(s).every((r) => r.focused > 0 && r.value > 0)).toBe(true);
      for (const [m, h] of hoursToTopPiece(s)) expect(Number.isFinite(h), `${s} ${m}`).toBe(true);
    }
  });
});
