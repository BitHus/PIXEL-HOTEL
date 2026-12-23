import { describe, expect, it } from 'vitest';
import { STASH_SLOTS, TAP_SLOTS } from './config.ts';
import { slateNeeds, slotNeeds, type SlotNeedView } from './slotNeeds.ts';
import type { Guest } from './tavern.ts';

const NOW = 1_000_000;
const base: SlotNeedView = { taps: [], stash: [], lastLoaded: {}, brews: [], cooks: [], guests: [], tray: [] };
const at = { taps: [], stash: [2], stoves: [3], barrels: [4] };
const tapsOnly = { ...at, taps: [1], stash: [] };
const memo = { 'stash:2:0': 'roasted_turnip' } as const;

describe('what an empty slot needs', () => {
  it('has one line per empty slot and none for a slot that holds something', () => {
    expect(slotNeeds(base, { ...at, taps: [1] }, {}, NOW)).toHaveLength(STASH_SLOTS + TAP_SLOTS);
    const stash = Array.from({ length: STASH_SLOTS }, (_, slot) => ({ pieceUid: 2, slot, dish: 'potato_stew' as const, plates: 1 }));
    expect(slotNeeds({ ...base, stash }, at, {}, NOW)).toEqual([]);
  });

  it('a slot that ran dry asks for what it held: missing, make, busy, making, ready, in the bag', () => {
    const first = (view: Partial<SlotNeedView>, bag = {}) => slotNeeds({ ...base, lastLoaded: memo, ...view }, at, bag, NOW)[0];
    const need = first({})!;
    expect(need).toMatchObject({ item: 'roasted_turnip', state: 'missing' });
    expect(need.lacks[0]!.id).toBe('turnip');
    const bag = { turnip: 9 };
    expect(first({}, bag)).toMatchObject({ state: 'make' });
    expect(first({ cooks: [{ stoveUid: 3, food: 'potato_stew', qty: 1, readyAt: NOW + 5000 }] }, bag)).toMatchObject({ state: 'busy', leftMs: 5000, machineUid: 3 });
    expect(first({ cooks: [{ stoveUid: 3, food: 'roasted_turnip', qty: 1, readyAt: NOW + 5000 }] })).toMatchObject({ state: 'making', leftMs: 5000 });
    expect(first({ cooks: [{ stoveUid: 3, food: 'roasted_turnip', qty: 1, readyAt: NOW }] })).toMatchObject({ state: 'ready', machineUid: 3 });
    expect(first({}, { roasted_turnip: 3 })).toMatchObject({ state: 'bag', have: 3 });
  });

  it('never proposes one dish twice, a dish that is out, or the same crops for two dishes', () => {
    const needs = slotNeeds({ ...base, stash: [{ pieceUid: 2, slot: 0, dish: 'roasted_turnip', plates: 2 }] }, at, { turnip: 2, potato: 2 }, NOW);
    const items = needs.map((n) => n.item);
    expect(new Set(items).size).toBe(items.length);
    expect(items).not.toContain('roasted_turnip');
    const alone = slotNeeds({ ...base, lastLoaded: { 'stash:2:0': 'roasted_turnip', 'stash:2:1': 'pepper_roast' } }, at, { turnip: 1, pepper: 1 }, NOW);
    expect(alone.slice(0, 2)).toMatchObject([{ state: 'make' }, { state: 'missing', lacks: [{ id: 'turnip', count: 1 }] }]);
  });

  it('a new slot puts a waiting order first', () => {
    const guest = { id: 1, phase: 'order', patienceMs: 1, order: { item: 'potato_stew', price: 1, coins: 1 } } as unknown as Guest;
    const bag = { turnip: 9, potato: 9, carrot: 9 };
    expect(slotNeeds({ ...base, guests: [guest] }, at, bag, NOW)[0]).toMatchObject({ item: 'potato_stew', state: 'make' });
  });

  it('an aged drink points at the cellar; an event drink is never an idea out of season', () => {
    const needs = slotNeeds({ ...base, lastLoaded: { 'tap:1:0': 'root_ale_aged' } }, tapsOnly, {}, NOW);
    expect(needs[0]).toMatchObject({ item: 'root_ale_aged', state: 'cellar' });
    expect(needs[1]!.item).toBe('root_ale');
  });

  it('the slate keeps what helps now and drops what only waits', () => {
    const cooks = [{ stoveUid: 3, food: 'roasted_turnip' as const, qty: 1, readyAt: NOW + 5000 }];
    const needs = slotNeeds({ ...base, lastLoaded: memo, cooks }, at, { carrot_soup: 1 }, NOW);
    expect(slateNeeds(needs, 1)).toMatchObject([{ item: 'carrot_soup', state: 'bag' }]);
    expect(slateNeeds(needs, 9).at(-1)!.state).toBe('making');
  });
});
