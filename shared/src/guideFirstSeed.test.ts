import { describe, expect, it } from 'vitest';
import { BLOCK_DROPS, GUIDE_FIRST_SEED_PITY, GUIDE_FIRST_SEED_PITY_BLOCK, GUIDE_FIRST_SEED_PITY_SEED, GUIDE_V2_SEED_STEP } from './config.ts';
import { getBlockType } from './blockTypes.ts';
import { blockDrops } from './blocks.ts';
import { FIRST_SEED_PITY_NEW, firstSeedPityStep, firstSeedPityUndo, parseFirstSeedPity, serializeFirstSeedPity, type FirstSeedPity } from './guideFirstSeed.ts';
import { guideV2Step } from './guideV2.ts';
import { isMaterialId } from './materials.ts';
import { realmBlockId } from './realm/kinds.ts';

const open = { stepOpen: true, block: 'dirt', seedAbout: false };

/** Breaks `n` dirt blocks; returns the state and how many seeds were given. */
function run(n: number, b = open, s: FirstSeedPity = FIRST_SEED_PITY_NEW): { state: FirstSeedPity; seeds: number } {
  let seeds = 0;
  for (let i = 0; i < n; i++) {
    const r = firstSeedPityStep(s, b);
    s = r.state;
    seeds += r.give?.[GUIDE_FIRST_SEED_PITY_SEED] ?? 0;
  }
  return { state: s, seeds };
}

describe('first seed pity', () => {
  it('the data it leans on exists', () => {
    expect(isMaterialId(GUIDE_FIRST_SEED_PITY_SEED)).toBe(true);
    expect(guideV2Step(GUIDE_V2_SEED_STEP)?.event).toBe('seed_gained');
    for (const k of ['grass', 't:dirt', 'dirt']) expect(realmBlockId(k)).toBe(GUIDE_FIRST_SEED_PITY_BLOCK);
    expect(GUIDE_FIRST_SEED_PITY).toBeGreaterThanOrEqual(2); // never the very first break: the normal roll comes first
  });
  it('gives exactly one seed on the Nth dirt break, nothing before', () => {
    expect(run(GUIDE_FIRST_SEED_PITY - 1)).toEqual({ state: { breaks: GUIDE_FIRST_SEED_PITY - 1, given: false }, seeds: 0 });
    const r = firstSeedPityStep({ breaks: GUIDE_FIRST_SEED_PITY - 1, given: false }, open);
    expect(r.give).toEqual({ [GUIDE_FIRST_SEED_PITY_SEED]: 1 });
    expect(r.state.given).toBe(true);
  });
  it('NO FAUCET: once given it never gives again, however many blocks break', () => {
    const r = run(GUIDE_FIRST_SEED_PITY * 50);
    expect(r.seeds).toBe(1);
    expect(r.state).toEqual({ breaks: GUIDE_FIRST_SEED_PITY, given: true }); // the counter stops too
    const after = firstSeedPityStep(r.state, open);
    expect(after.state).toBe(r.state);
    expect(after.give).toBeNull();
  });
  it('outside the step nothing counts and nothing is given', () => {
    const r = run(100, { ...open, stepOpen: false });
    expect(r).toEqual({ state: FIRST_SEED_PITY_NEW, seeds: 0 });
  });
  it('only dirt breaks count', () => {
    for (const block of ['stone', 'planks', 'sand', '']) expect(run(100, { ...open, block }), block).toEqual({ state: FIRST_SEED_PITY_NEW, seeds: 0 });
  });
  it('a seed already in the bag or on the ground stops it (the normal drop worked)', () => {
    expect(run(100, { ...open, seedAbout: true })).toEqual({ state: FIRST_SEED_PITY_NEW, seeds: 0 });
    const s = { breaks: GUIDE_FIRST_SEED_PITY - 1, given: false };
    expect(firstSeedPityStep(s, { ...open, seedAbout: true })).toEqual({ state: s, give: null });
  });
  it('a refused gift can be tried again, still only one seed in the end', () => {
    const r = run(GUIDE_FIRST_SEED_PITY);
    const back = firstSeedPityUndo(r.state);
    expect(back.given).toBe(false);
    const again = firstSeedPityStep(back, open);
    expect(again.give).toEqual({ [GUIDE_FIRST_SEED_PITY_SEED]: 1 });
    expect(firstSeedPityUndo(FIRST_SEED_PITY_NEW)).toBe(FIRST_SEED_PITY_NEW);
  });
  it('a custom threshold is floored and at least 1', () => {
    expect(firstSeedPityStep(FIRST_SEED_PITY_NEW, open, 0).give).not.toBeNull();
    expect(firstSeedPityStep(FIRST_SEED_PITY_NEW, open, 2.9).give).toBeNull();
  });
  it('storage: round trip, nothing stored = new, a broken note = given (never a second gift)', () => {
    expect(parseFirstSeedPity(null)).toEqual(FIRST_SEED_PITY_NEW);
    const s = { breaks: 5, given: false };
    expect(parseFirstSeedPity(serializeFirstSeedPity(s))).toEqual(s);
    expect(parseFirstSeedPity(serializeFirstSeedPity({ breaks: 8, given: true }))).toEqual({ breaks: 8, given: true });
    for (const bad of ['', '{', 'null', '7', '"x"']) expect(parseFirstSeedPity(bad).given, bad).toBe(true);
    expect(parseFirstSeedPity('{"breaks":-3,"given":"yes"}')).toEqual({ breaks: 0, given: false });
    expect(parseFirstSeedPity('{"breaks":2.7}')).toEqual({ breaks: 2, given: false });
  });
  it('the block roll itself is untouched: the dirt seed chance is still the config odds', () => {
    // The pity never enters blockDrops: same rng in, same drops out, and the long-run seed rate stays BLOCK_DROPS.common.seed.
    const dirt = getBlockType('dirt');
    let seed = 12345;
    const rng = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    let seeds = 0;
    const N = 20000;
    for (let i = 0; i < N; i++) seeds += blockDrops(dirt, rng).materials.dirt_seed ?? 0;
    expect(seeds / N).toBeGreaterThan(BLOCK_DROPS.common.seed * 0.8);
    expect(seeds / N).toBeLessThan(BLOCK_DROPS.common.seed * 1.2);
  });
});
