import { describe, expect, it } from 'vitest';
import { arrangeForInventory, hotbarToBag, toolToHotbar, type SlotLayout } from './bag.ts';
import { emptyBag } from './bag.ts';
import { startRun } from './dungeon/bank.ts';
import { activeGear, handOf, HAND_SLOTS, holdSlot, setArmor, toolBarSlot, workingClothing } from './equipped.ts';
import { forgePiece } from './forge.ts';
import { GEAR_PIECES } from './gear.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { GameState } from './gameState.ts';
import type { GearId } from './types.ts';
import { freeCopies } from './wardrobe.ts';

const withGear = (gear: GearId[]): GameState => {
  const s = createNewPlayer(undefined, 0);
  return { ...s, playerCreated: true, player: { ...s.player, gear } };
};

describe('the hand', () => {
  it('every forge slot but the armor fits in the hand', () => {
    expect([...HAND_SLOTS].sort()).toEqual([...new Set(GEAR_PIECES.map((g) => g.slot as string))].filter((s) => s !== 'armor').sort());
  });
  it('only a tool you own; another tool replaces it; null empties it', () => {
    const s = withGear(['basic_rod', 'basic_axe']);
    expect(holdSlot(s, 'pickaxe')).toBeNull();
    expect(holdSlot(s, 'armor' as never)).toBeNull();
    const rod = holdSlot(s, 'rod')!;
    expect(handOf(rod.player)).toBe('rod');
    expect(holdSlot(rod, 'rod')).toBe(rod);
    const axe = holdSlot(rod, 'axe')!;
    expect(handOf(axe.player)).toBe('axe');
    expect(handOf(holdSlot(axe, null)!.player)).toBeNull();
  });
  it('a forged upgrade stays in the hand; a tool that is gone does not count', () => {
    const s = holdSlot(withGear(['basic_axe']), 'axe')!;
    const rich = { ...s, player: { ...s.player, materials: { ...s.player.materials, copper_bar: 3 } } };
    expect(handOf(forgePiece(rich, 'copper_axe', 1)!.player)).toBe('axe');
    expect(handOf({ ...s.player, gear: [] })).toBeNull();
  });
});

describe('armor', () => {
  it('off = its protection does not count in a run, on = as before; it is never lost', () => {
    const s = withGear(['iron_sword', 'iron_armor']);
    expect(startRun(s, 1, 0).run.player.damageReduction).toBe(2);
    const off = setArmor(s, { on: false })!;
    expect(startRun(off, 1, 0).run.player.damageReduction).toBe(0);
    expect(off.player.gear).toEqual(['iron_sword', 'iron_armor']);
    expect(activeGear(off.player)).toEqual(['iron_sword']);
    expect(startRun(setArmor(off, { on: true })!, 1, 0).run.player.damageReduction).toBe(2);
    expect(setArmor(withGear([]), { on: false })).toBeNull();
    expect(setArmor(s, { show: false })!.player.equipped).toMatchObject({ armor: true, showArmor: false });
  });
});

describe('the starting sword', () => {
  it('hits exactly as hard as no sword at all', () => {
    const a = startRun(withGear([]), 1, 0).run.player;
    expect(startRun(withGear(['basic_sword']), 1, 0).run.player).toEqual(a);
  });
});

describe('Keep my look', () => {
  it('off: what the look wears works; on: the pieces put on since, only while owned, and those are not free to leave', () => {
    const s = createNewPlayer(undefined, 0);
    const look = { ...s.look, hat: 'fisher_hat' };
    const p = { ...s.player, wardrobe: { ...s.player.wardrobe, fisher_hat: 1, knight_helm: 1 } };
    expect(workingClothing(p, look)).toContain('fisher_hat');
    const kept = { ...p, equipped: { ...p.equipped, keepLook: true, power: { hat: 'knight_helm', back: 'keg_pack' } } };
    expect(workingClothing(kept, look)).toEqual(['knight_helm']);
    expect(freeCopies(p, look, 'knight_helm')).toBe(1);
    expect(freeCopies(kept, look, 'knight_helm')).toBe(0);
    expect(freeCopies(kept, look, 'fisher_hat')).toBe(0);
  });
});

describe('tools on the hotbar', () => {
  const layout = (hotbar: (string | null)[]): SlotLayout => ({ hotbar: [...hotbar, ...Array(6 - hotbar.length).fill(null)], bag: emptyBag() });
  it('takes the first free slot, survives arranging while owned and leaves when not', () => {
    const l = toolToHotbar(layout(['dirt']), 'rod')!;
    expect(l.hotbar.slice(0, 2)).toEqual(['dirt', 'tool:rod']);
    expect(arrangeForInventory(l, [], { dirt: 2 }, ['mithril_rod']).hotbar.slice(0, 2)).toEqual(['dirt', 'tool:rod']);
    expect(arrangeForInventory(l, [], { dirt: 2 }, []).hotbar.slice(0, 2)).toEqual(['dirt', null]);
    expect(toolToHotbar(l, 'rod')).toBe(l);
  });
  it('a stack it replaces goes back to the bag, a second tool swaps, and off the hotbar it takes no bag slot', () => {
    const l = toolToHotbar(layout(['dirt', 'tool:axe']), 'rod', 0)!;
    expect(l.hotbar.slice(0, 2)).toEqual(['tool:rod', 'tool:axe']);
    expect(l.bag.materials[0]).toBe('dirt');
    expect(toolToHotbar(l, 'rod', 1)!.hotbar.slice(0, 2)).toEqual(['tool:axe', 'tool:rod']);
    const off = hotbarToBag(l, 0)!;
    expect(off.hotbar[0]).toBeNull();
    expect(off.bag).toEqual(l.bag);
    expect(toolToHotbar(l, 'rod', 9)).toBeNull();
    expect(toolBarSlot('tool:armor')).toBeNull();
  });
});
