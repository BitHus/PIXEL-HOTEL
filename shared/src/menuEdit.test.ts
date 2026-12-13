import { describe, expect, it } from 'vitest';
import { applyChange } from './ledger.ts';
import { EMPTY_MENU_HELP, menuIsEmpty, toggleMenu } from './menuEdit.ts';
import { createNewPlayer } from './newPlayer.ts';
import { menuEntry, menuOffers, menuRows } from './tavern.ts';
import { loadTap, unloadTap } from './taps.ts';
import { addToStash } from './stash.ts';
import type { GameState } from './gameState.ts';

const fresh = (): GameState => createNewPlayer(undefined, 1000);
const give = (s: GameState, m: Record<string, number>): GameState => applyChange(s, { reason: 'debug', materials: m }, 1000)!;

describe('the Menu panel rules (step 9t C)', () => {
  it('NO PRICE SETTING (owner 13 Dec): the menu rules have no price stepper or price hint', async () => {
    const m = await import('./menuEdit.ts');
    for (const gone of ['priceStep', 'stepPrice', 'priceCeiling', 'stepMenuPrice', 'priceHint']) expect(gone in m, gone).toBe(false);
  });

  it('on/off: drinks start on, dishes start off (a new game has the early dish roasted turnip on, S3); the switch flips and is saved in the menu', () => {
    let s = give({ ...fresh(), tavern: { ...fresh().tavern, menu: {} } }, { root_ale: 3, roasted_turnip: 2 });
    const on = (id: string) => menuRows(s).find((r) => r.id === id)!.on;
    expect([on('root_ale'), on('roasted_turnip')]).toEqual([true, false]);
    s = toggleMenu(s, 'roasted_turnip')!;
    s = toggleMenu(s, 'root_ale')!;
    expect([on('root_ale'), on('roasted_turnip')]).toEqual([false, true]);
    expect(menuOffers(s).map((o) => o.id)).toEqual([]); // 3e: on, but no plate in the food stash yet
    s = addToStash(s, 'roasted_turnip', 1000)!.state;
    expect(menuOffers(s).map((o) => o.id)).toEqual(['roasted_turnip']);
    expect(toggleMenu(s, 'turnip')).toBeNull(); // a crop is not servable
  });

  it('a switch keeps the default price', () => {
    let s = give(fresh(), { root_ale: 3 });
    s = toggleMenu(s, 'root_ale')!;
    expect(menuEntry(s.tavern, 'root_ale')).toEqual({ on: false, price: 9 });
  });

  it('out of stock means off the menu (guests cannot order it), though the row stays when it was set', () => {
    // The 7 start mugs are on a tap (step T1): take them off one by one to the last mug.
    let s = fresh();
    const stand = s.items.find((i) => i.typeId === 'tap_stand')!;
    expect(menuOffers(s)).toHaveLength(1);
    s = unloadTap(s, stand.uid, 0, 'all', 1000)!;
    expect(menuOffers(s)).toEqual([]);
    expect(menuIsEmpty(s)).toBe(true);
    expect(EMPTY_MENU_HELP).toMatch(/brew/i);
    expect(EMPTY_MENU_HELP).toMatch(/cook/i);
    // A drink that is not on a tap is not a row at all (step T1); the choice made earlier comes back with the drink.
    expect(menuRows(s).find((r) => r.id === 'root_ale')).toBeUndefined();
    s = toggleMenu(s, 'root_ale')!;
    expect(s.tavern.menu.root_ale?.on).toBe(false);
    s = loadTap(s, stand.uid, 0, 'root_ale', 3, 1000)!;
    expect(menuRows(s).find((r) => r.id === 'root_ale')).toMatchObject({ stock: 3, on: false });
  });

});
