import { describe, expect, it } from 'vitest';
import { MINE_BLOCKS } from './dungeon/mineBlocks.ts';
import { GEAR_PIECES, type PickaxeType } from './gear.ts';
import { ironSwings, nextPick, nextPickLine } from './nextPick.ts';
import type { MaterialId } from './types.ts';

const stock = (have: Partial<Record<MaterialId, number>>) => (id: MaterialId) => have[id] ?? 0;
const picks = GEAR_PIECES.filter((g) => g.slot === 'pickaxe') as PickaxeType[];

describe('the pickaxe ladder', () => {
  it('every pickaxe takes one swing less for iron ore, and is never slower on any rock', () => {
    expect(picks.map(ironSwings)).toEqual([5, 4, 3, 2]);
    const swings = (p: PickaxeType, hits: number): number => Math.ceil(hits / p.hitsPerSwing);
    for (const b of MINE_BLOCKS) for (let i = 1; i < picks.length; i++) expect(swings(picks[i]!, b.hits), b.id).toBeLessThanOrEqual(swings(picks[i - 1]!, b.hits));
  });
  it('names the next one, what it gives and what is missing', () => {
    expect(nextPickLine(nextPick(['basic_pickaxe'], stock({ copper_bar: 1 }))!)).toBe('Next: Copper pickaxe (iron ore in 4 swings instead of 5). Still needs 2 copper bars.');
    expect(nextPick([], stock({}))!.id).toBe('copper_pickaxe');
    expect(nextPickLine(nextPick(['iron_pickaxe'], stock({ iron_bar: 4, copper_bar: 2 }))!)).toBe('Next: Steel pickaxe (iron ore in 2 swings instead of 3, and it breaks mithril). Still needs 1 iron bar.');
    expect(nextPickLine(nextPick(['copper_pickaxe'], stock({ iron_bar: 3 }))!)).toContain('forge it in the Workshop');
    expect(nextPick(['steel_pickaxe'], stock({}))).toBeNull();
  });
});
