// 3.1 TRIP LINE + EXIT CARD + HAUL VALUE: goal pick, progress with a bag, haul worth.
import { describe, expect, it } from 'vitest';
import type { RunBag } from './dungeon/run.ts';
import { getMaterialType } from './materials.ts';
import { bagMaterials, haulValue, itemWorth, pickTripGoal, tripCandidates, tripProgress, type TripPlayer } from './tripLine.ts';
import type { GearId, MaterialId } from './types.ts';

const player = (materials: Partial<Record<MaterialId, number>> = {}, gear: GearId[] = [], unlockedStyles: string[] = []): TripPlayer => ({ materials, gear, unlockedStyles });
const bag = (slots: RunBag['slots'], gold = 0, gems = 0): RunBag => ({ slots, gold, gems });

describe('pickTripGoal (mine)', () => {
  it('a fresh player aims at a first-tier piece', () => {
    const g = pickTripGoal(player(), 'mine');
    expect(g?.kind).toBe('forge');
    expect(['copper_sword', 'leather_armor', 'copper_reel_rod', 'steel_pickaxe', 'steel_axe']).toContain(g?.id);
  });

  it('picks the piece closest to done; ore counts as whole bars', () => {
    // 2 copper bars + 3 copper ore = 3 bars: leather armor (3) is done, so the sword (4) at 3/4 is the closest unfinished one.
    const p = player({ copper_bar: 2, copper_ore: 3 });
    const g = pickTripGoal(p, 'mine')!;
    expect(g.id).toBe('copper_sword');
    expect(tripProgress(p, g).text).toBe('Copper sword: 3 of 4 bars');
  });

  it('follows the slot ladder: with a copper sword the next weapon is the iron sword', () => {
    const p = player({ iron_bar: 3 }, ['copper_sword', 'leather_armor', 'steel_pickaxe', 'steel_axe', 'copper_reel_rod']);
    const ids = tripCandidates(p, 'mine').map((g) => g.id);
    expect(ids).toContain('iron_sword');
    expect(ids).not.toContain('copper_sword');
    const g = pickTripGoal(p, 'mine')!;
    expect(tripProgress(p, g).text).toMatch(/^Iron (sword|armor): 3 of 5 bars$/);
  });

  it('null when every forge slot is finished', () => {
    const p = player({}, ['mithril_sword', 'mithril_armor', 'steel_pickaxe', 'steel_axe', 'mithril_rod']);
    expect(pickTripGoal(p, 'mine')).toBeNull();
  });
});

describe('pickTripGoal (crypt)', () => {
  it('only recipes made of crypt loot (no fish tank)', () => {
    const ids = tripCandidates(player(), 'crypt').map((g) => g.id);
    expect(ids).toContain('bone_chair');
    expect(ids).not.toContain('fish_tank');
  });

  it('picks the recipe closest to done and names its single input', () => {
    const p = player({ bone_dust: 7 });
    const g = pickTripGoal(p, 'crypt')!;
    expect(g.id).toBe('skull_trophy');
    expect(tripProgress(p, g).text).toBe('Skull trophy: 7 of 9 parts');
  });

  it('drops a style recipe the player already unlocked', () => {
    const all = tripCandidates(player(), 'crypt').map((g) => g.id);
    expect(all).toContain('crypt_flagstones');
    const fs = tripCandidates(player({}, [], ['floor:crypt_flagstones']), 'crypt').map((g) => g.id);
    expect(fs).not.toContain('crypt_flagstones');
    expect(fs.length).toBe(all.length - 1);
  });
});

describe('tripProgress with the bag (exit card)', () => {
  it('counts the bag and says what this trip added', () => {
    const p = player({ copper_bar: 1 });
    const g = tripCandidates(p, 'mine').find((x) => x.id === 'copper_sword')!;
    const pr = tripProgress(p, g, bagMaterials(bag([{ kind: 'material', id: 'copper_ore', qty: 7 }])));
    expect(pr.gained).toBe(2);
    expect(pr.text).toBe('Copper sword: 3 of 4 bars (+2 this trip)');
  });

  it('done wording when the bag finishes it; inputs are capped at the need', () => {
    const p = player({ copper_bar: 3 });
    const g = tripCandidates(p, 'mine').find((x) => x.id === 'copper_sword')!;
    const pr = tripProgress(p, g, { copper_bar: 9 });
    expect(pr.done).toBe(true);
    expect(pr.have).toBe(4);
    expect(pr.gained).toBe(1);
    expect(pr.text).toBe('Copper sword: all 4 bars, forge it at home (+1 this trip)');
  });

  it('bagMaterials sums material slots and skips furniture', () => {
    const m = bagMaterials(bag([{ kind: 'material', id: 'bone', qty: 3 }, { kind: 'material', id: 'bone', qty: 2 }, { kind: 'furniture', typeId: 'bone_chair' }]));
    expect(m).toEqual({ bone: 5 });
    expect(bagMaterials(null)).toEqual({});
  });
});

describe('haulValue', () => {
  it('ore is worth its share of a bar, never less than its own value', () => {
    expect(itemWorth('copper_ore')).toBeCloseTo(getMaterialType('copper_bar').baseValue / 3);
    expect(itemWorth('bone')).toBe(getMaterialType('bone').baseValue);
    for (const id of ['copper_ore', 'iron_ore', 'turnip', 'bone', 'crystal'] as MaterialId[]) expect(itemWorth(id)).toBeGreaterThanOrEqual(getMaterialType(id).baseValue);
  });

  it('a crop counts as its best dish or brew share', () => {
    expect(itemWorth('turnip')).toBeGreaterThan(getMaterialType('turnip').baseValue);
  });

  it('adds gold and gems; lifted only when cooking or forging adds value', () => {
    const plainBag = haulValue(bag([{ kind: 'material', id: 'bone', qty: 5 }], 3, 2));
    expect(plainBag).toEqual({ total: 25, plain: 25, lifted: false });
    const ore = haulValue(bag([{ kind: 'material', id: 'copper_ore', qty: 6 }]));
    expect(ore.plain).toBe(30);
    expect(ore.total).toBe(36);
    expect(ore.lifted).toBe(true);
    expect(haulValue(bag([])).total).toBe(0);
  });

  it('rounds to 5 from 100', () => {
    const v = haulValue(bag([], 101, 0));
    expect(v.total).toBe(100);
  });
});
