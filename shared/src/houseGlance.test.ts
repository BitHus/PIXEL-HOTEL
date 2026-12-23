import { describe, expect, it } from 'vitest';
import { RIPEN_AFTER_MIN } from './config.ts';
import { houseGlance, type GlanceView } from './houseGlance.ts';
import type { Guest } from './tavern.ts';

const MIN = 60_000;
const NOW = 10_000 * MIN;
const base: GlanceView = { casks: [], caskCaps: {}, taps: [], stash: [], lastLoaded: {}, guests: [], tray: [] };
const guest = (item: string, riddle?: object) => ({ id: 1, phase: 'order', patienceMs: 1, order: { item, price: 1, coins: 1, ...(riddle ? { riddle } : {}) } }) as unknown as Guest;

describe('the house at a glance', () => {
  it('a quiet house says nothing', () => expect(houseGlance(base, NOW)).toEqual({ ripe: [], low: [], wanted: [] }));

  it('ripe: fresh casks stay out, a cask at the top of its rack comes first, equal casks add up', () => {
    const after = RIPEN_AFTER_MIN.common;
    const cask = (slot: number, min: number, mugs: number) => ({ rackUid: 5, slot, drink: 'root_ale' as const, mugs, startedAt: NOW - min * MIN });
    const casks = [cask(0, 1, 6), cask(1, after.aged, 6), cask(2, after.vintage, 2), cask(3, after.reserve, 3)];
    expect(houseGlance({ ...base, casks, caskCaps: { 5: 'vintage' } }, NOW).ripe).toEqual([
      { item: 'root_ale_vintage', count: 5, best: true }, { item: 'root_ale_aged', count: 6, best: false }]);
    // A level 2 cellar still has something better to wait for.
    expect(houseGlance({ ...base, casks: [casks[2]!], caskCaps: { 5: 'reserve' } }, NOW).ripe).toEqual([{ item: 'root_ale_vintage', count: 2, best: false }]);
  });

  it('low: counts an item over all its slots, a slot that ran dry counts as 0', () => {
    const g = houseGlance({ ...base, taps: [{ standUid: 1, slot: 0, drink: 'root_ale', mugs: 1 }, { standUid: 1, slot: 1, drink: 'root_ale', mugs: 6 }],
      stash: [{ pieceUid: 2, slot: 0, dish: 'potato_stew', plates: 2 }], lastLoaded: { 'stash:2:0': 'potato_stew', 'stash:2:1': 'carrot_soup', 'tap:1:0': 'root_ale' } }, NOW);
    expect(g.low).toEqual([{ item: 'carrot_soup', count: 0 }, { item: 'potato_stew', count: 2 }]);
  });

  it('wanted: guests nobody can serve now (drinks too), then cravings that are not out; never also under low; a riddle stays secret', () => {
    const g = houseGlance({ ...base, guests: [guest('carrot_soup'), guest('root_ale'), guest('root_ale'), guest('pumpkin_pie', { text: '?', solved: false })],
      taps: [{ standUid: 1, slot: 0, drink: 'root_ale', mugs: 1 }], lastLoaded: { 'stash:2:1': 'carrot_soup' }, craved: ['potato_stew', 'root_ale'] }, NOW);
    expect(g.wanted.slice(0, 2)).toEqual([{ item: 'carrot_soup', count: 1 }, { item: 'root_ale', count: 1 }]);
    expect(g.wanted.at(-1)).toEqual({ item: 'potato_stew', count: 0 });
    expect(g.wanted.map((w) => w.item)).not.toContain('pumpkin_pie');
    expect(g.low).toEqual([]);
  });
});
