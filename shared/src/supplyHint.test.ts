// A4 OUT OF SUPPLY LINE: supplyHint.ts.
import { describe, expect, it } from 'vitest';
import type { SupplyInput } from './supplyHint.ts';
import type { Guest } from './tavern.ts';
import { cropPlural, lowAleLine, missingCrop, supplyGoal, supplyHint } from './supplyHint.ts';
import { createNewPlayer } from './newPlayer.ts';
import { getDrinkType } from './materials.ts';
import { RENOWN_BASE, START_CROPS, START_FARM_SEEDS, TAVERN_START_DRINK } from './config.ts';
import type { MaterialId } from './types.ts';
import { isUnlocked, unlockedFrom } from './staging.ts';

const empty: SupplyInput['tavern'] = { taps: [], tray: [], stash: [], brews: [], cooks: [] };
const inp = (materials: SupplyInput['materials'], tavern: Partial<SupplyInput['tavern']> = {}, landOpen = true): SupplyInput => ({ materials, tavern: { ...empty, ...tavern }, landOpen });

describe('supplyHint', () => {
  it('warns at two mugs only when the next brew is missing ingredients', () => {
    const bar = (mugs: number) => ({ taps: [{ standUid: 1, slot: 0, drink: 'root_ale' as const, mugs }], brews: [] });
    expect(lowAleLine({ turnip: 2 }, bar(2))).toBe('2 mugs left! Get potatoes for root ale.');
    expect(lowAleLine({ potato: 1 }, bar(1))).toContain('Get turnips');
    expect(lowAleLine({}, bar(0))).toBeNull();
    expect(lowAleLine({}, bar(3))).toBeNull();
    expect(lowAleLine({ root_ale: 1 }, bar(2))).toBeNull();
    expect(lowAleLine({ turnip: 2, potato: 1 }, bar(2))).toBeNull();
    expect(lowAleLine({}, { ...bar(2), brews: [{ barrelUid: 1, drink: 'root_ale', readyAt: 9 }] })).toBeNull();
  });
  it('the cliff: nothing in the bag, nothing on the taps = "Out of turnips: grow more on your land"', () => {
    const h = supplyHint(inp({}));
    expect(h).toEqual({ kind: 'grow', item: 'turnip', line: 'Out of turnips: grow more on your land' });
    expect(h!.line.split(' ').length).toBeLessThanOrEqual(8);
  });
  it('names the real missing thing: with turnips but no potatoes the brew and the roast are both near; the nearest recipe wins', () => {
    // roasted turnip needs 1 turnip: with 1 turnip it can be cooked, so the line says cook.
    expect(supplyHint(inp({ turnip: 1 }))?.kind).toBe('cook');
    // root ale needs 2 turnips + 1 potato: with 2 potatoes and no turnips, turnips are missing.
    expect(missingCrop({ potato: 2 })).toBe('turnip');
    expect(missingCrop({ turnip: 5 })).not.toBe('turnip');
  });
  it('no line while anything can be served or is on its way', () => {
    expect(supplyHint(inp({}, { taps: [{ standUid: 1, slot: 0, drink: 'root_ale', mugs: 3 }] }))).toBeNull();
    const menu = { roasted_turnip: { on: true, price: 1 } };
    expect(supplyHint(inp({}, { menu, stash: [{ pieceUid: 1, slot: 0, dish: 'roasted_turnip', plates: 1 }] }))).toBeNull();
    expect(supplyHint(inp({}, { brews: [{ barrelUid: 1, drink: 'root_ale', readyAt: 9 }] }))).toBeNull();
    expect(supplyHint(inp({}, { menu, cooks: [{ stoveUid: 1, food: 'roasted_turnip', qty: 1, readyAt: 9 }] }))).toBeNull();
  });
  it('only counts stock a new guest can order', () => {
    expect(supplyHint(inp({}, { tray: [{ item: 'root_ale' }] }))?.kind).toBe('grow');
    const guests = [{ phase: 'order', order: { item: 'root_ale' } }] as Guest[];
    const tap = { standUid: 1, slot: 0, drink: 'root_ale' as const, mugs: 1 };
    expect(supplyHint(inp({}, { guests, taps: [tap] }))?.kind).toBe('grow');
    expect(supplyHint(inp({ root_ale: 1 }, { guests, taps: [tap] }))?.kind).toBe('tap');
    expect(supplyHint(inp({}, { guests, taps: [{ ...tap, mugs: 2 }] }))).toBeNull();
    const off = { root_ale: { on: false, price: 1 } };
    expect(supplyHint(inp({}, { menu: off, taps: [tap] }))?.kind).toBe('menu');
    expect(supplyHint(inp({}, { menu: off, brews: [{ barrelUid: 1, drink: 'root_ale', readyAt: 9 }] }))?.kind).toBe('menu');
  });
  it('27 Dec: ale or a dish that is only in the bag serves nobody: the line sends it to the tap or the counter', () => {
    expect(supplyHint(inp({ root_ale: 7 }))?.kind).toBe('tap');
    expect(supplyHint(inp({ roasted_turnip: 2 }))?.kind).toBe('counter');
    expect(supplyHint(inp({ root_ale: 1, roasted_turnip: 2 }))?.kind).toBe('tap');
    expect(supplyHint(inp({ root_ale: 7 }, { taps: [{ standUid: 1, slot: 0, drink: 'root_ale', mugs: 1 }] }))).toBeNull();
    expect(supplyHint(inp({ root_ale: 7 }, { brews: [{ barrelUid: 1, drink: 'root_ale', readyAt: 9 }] }))).toBeNull();
  });
  it('can brew = start a brew; seeds in the bag = plant them; land not open = the seed stall', () => {
    expect(supplyHint(inp({ turnip: 2, potato: 1 }))?.kind).toBe('brew');
    expect(supplyHint(inp({ carrot: 3 }))?.line).toBe('Brew a drink at the barrel.');
    expect(supplyHint(inp({ turnip_seed: 3 }))).toEqual({ kind: 'plant', item: 'turnip', line: 'Out of turnips: plant seeds on your land' });
    expect(supplyHint(inp({}, {}, false))).toEqual({ kind: 'buy', item: 'turnip', line: 'Out of turnips: buy seeds in the square' });
  });
  it('every line is at most 8 words', () => {
    for (const m of [{}, { root_ale: 1 }, { roasted_turnip: 1 }, { turnip: 1 }, { turnip: 2, potato: 1 }, { turnip_seed: 1 }]) for (const land of [true, false]) {
      const h = supplyHint(inp(m, {}, land));
      if (h) expect(h.line.split(' ').length).toBeLessThanOrEqual(8);
    }
  });
  it('a brand-new player has stock: no line', () => {
    const s = createNewPlayer();
    expect(supplyHint({ materials: s.player.materials, tavern: s.tavern, landOpen: false })).toBeNull();
  });
  it('T14-2 supplyGoal: the end of the first hour (1 turnip, 3 turnip seeds, no potato) names the potato and the Seed Barrow', () => {
    const g = supplyGoal({ turnip: 1, turnip_seed: 3 }, true);
    expect(g).toMatchObject({ crop: 'potato', go: 'square', title: 'Get turnips and potatoes for root ale' });
    expect(g!.why).toBe('Root ale needs 2 turnips + 1 potato. Plant turnip seeds on your land. Buy potato seeds at the Seed Barrow in Castle Square.');
  });
  it('T14-2 gate: on a new staged save the place the dry line names is open by the time the starter drinks are served', () => {
    const s = createNewPlayer();
    expect(s.player.staged).toBe(true);
    // The bag after character creation: the start crops (exactly one brew) and the start seeds. Dishes from the cook step's turnips only add
    // renown, so they are left out (the count stays on the safe side).
    const bag: Partial<Record<MaterialId, number>> = { ...s.player.materials, ...START_CROPS, ...START_FARM_SEEDS };
    const ale = getDrinkType(TAVERN_START_DRINK);
    const onTaps = s.tavern.taps.reduce((n, t) => n + t.mugs, 0);
    const inputs = Object.entries(ale.inputs) as [MaterialId, number][];
    const brews = Math.min(...inputs.map(([id, need]) => Math.floor((bag[id] ?? 0) / need)));
    expect(brews).toBeGreaterThan(0);
    // Every served guest gives at least RENOWN_BASE renown (renown.ts); the start taps + the brews the start bag allows run dry together.
    const renown = (onTaps + brews * ale.mugs) * RENOWN_BASE;
    const open = unlockedFrom({ staged: true, renown, level: 1, used: [] }, true);
    expect(open).toContain('land');
    // The bag after those brews: the goal points at the land or the always-open castle square, never at a closed place.
    const left = { ...bag };
    for (const [id, need] of inputs) left[id] = (left[id] ?? 0) - need * brews;
    const g = supplyGoal(left, open.includes('land'));
    expect(g).not.toBeNull();
    expect(g!.go === 'land' ? open.includes('land') : isUnlocked(open, 'square')).toBe(true);
  });
  it('T14-2 supplyGoal: seeds of the missing crop in the bag + land open = plant them; land closed = the stall; can brew = null', () => {
    expect(supplyGoal({ potato: 1, turnip_seed: 3 }, true)).toMatchObject({ crop: 'turnip', go: 'land' });
    expect(supplyGoal({ potato: 1, turnip_seed: 3 }, false)).toMatchObject({ crop: 'turnip', go: 'square' });
    expect(supplyGoal({ turnip: 2, potato: 1 }, true)).toBeNull();
    expect(supplyGoal({ carrot: 3 }, true)).toBeNull(); // carrot cider can be brewed
  });
  it('plurals', () => {
    expect(cropPlural('Turnip')).toBe('turnips');
    expect(cropPlural('Potato')).toBe('potatoes');
    expect(cropPlural('Berry')).toBe('berries');
  });
});
