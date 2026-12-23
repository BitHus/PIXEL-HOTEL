import { describe, expect, it } from 'vitest';
import { CaskLife, caskNear, type LivingCask } from './caskLife.ts';

const cask = (o: Partial<LivingCask> = {}): LivingCask => ({ rackUid: 1, slot: 0, tier: 'fresh', best: false, startedAt: 5, ...o });
const run = (life: CaskLife, casks: LivingCask[], s: number) => Array.from({ length: s * 10 }, () => life.tick(0.1, casks, () => 0.5)).flat();

describe('when a cask stirs', () => {
  it('a young cask plops more often than an old one; a ready one never plops, it glints', () => {
    const young = run(new CaskLife(), [cask()], 120);
    const old = run(new CaskLife(), [cask({ tier: 'vintage' })], 120);
    const ready = run(new CaskLife(), [cask({ tier: 'vintage', best: true })], 120);
    expect(young.length).toBeGreaterThan(old.length);
    expect(young.every((e) => e.kind === 'plop')).toBe(true);
    expect(ready.length).toBeGreaterThan(0);
    expect(ready.every((e) => e.kind === 'glint')).toBe(true);
  });
  it('says once that a stage was reached, not on walking in and not for a new batch', () => {
    const life = new CaskLife();
    expect(life.tick(0.1, [cask({ tier: 'aged' })], () => 0.5)).toEqual([]);
    expect(life.tick(0.1, [cask({ tier: 'vintage' })], () => 0.5).map((e) => e.kind)).toEqual(['turn']);
    expect(life.tick(0.1, [cask({ tier: 'vintage' })], () => 0.5)).toEqual([]);
    expect(life.tick(0.1, [cask({ tier: 'fresh', startedAt: 9 })], () => 0.5)).toEqual([]);
  });
  it('a full cellar stays calm: under one stir a second with six young casks', () => {
    const six = [1, 2].flatMap((rackUid) => [0, 1, 2].map((slot) => cask({ rackUid, slot })));
    expect(run(new CaskLife(), six, 60).length / 60).toBeLessThan(1.05);
  });
  it('is loud beside you and gone far away', () => {
    expect(caskNear(0.5)).toBe(1);
    expect(caskNear(4)).toBeLessThan(0.7);
    expect(caskNear(12)).toBe(0);
  });
});
