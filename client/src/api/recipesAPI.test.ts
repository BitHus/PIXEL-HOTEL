import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createNewPlayer, saveKey, seededRng, setRecipesOn, START_RECIPES, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { readRecipesFlag } from './recipesFlag.ts';
import { memoryStorage } from './saveStorage.ts';

const T = Date.UTC(2026, 11, 24, 12);
function start(patch: (s: GameState) => GameState): LocalGameAPI {
  const s = { ...createNewPlayer(undefined, T), playerCreated: true };
  const state = patch({ ...s, player: { ...s.player, recipes: [...START_RECIPES] } });
  return LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(state, T) }), () => T, seededRng(4)).api;
}

beforeEach(() => readRecipesFlag('?recipes=1'));
afterEach(() => setRecipesOn());

describe('learning recipes through GameAPI', () => {
  it('lets the cook solve a trial pot riddle without spending the ingredients', async () => {
    const materials = { royal_jelly: 1, wild_honey: 2 };
    const api = start((s) => ({ ...s, player: { ...s.player, materials }, tavern: { ...s.tavern, renown: 600 } }));
    expect((await api.getRecipes()).pot).toBe(true);
    const items = ['wild_honey', 'royal_jelly', 'wild_honey'];
    expect(await api.tryPot(items)).toMatchObject({ kind: 'learned', recipes: ['kings_mead'] });
    expect((await api.getRecipes()).known).toContain('kings_mead');
    expect(await api.tryPot(items)).toMatchObject({ kind: 'known' });
    expect((await api.getPlayer()).materials).toEqual(materials);
  });

  it('collects the steps, takes a page, buys one and shows the news once', async () => {
    const api = start((s) => ({ ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 400 }, seen: { ...s.player.seen, carrot: { count: 1, firstSeenAt: T } } }, tavern: { ...s.tavern, renown: 150 } }));
    const r = (await api.claimRenownSteps())!;
    expect(r).not.toHaveProperty('state');
    expect(r.claimed.map((c) => c.recipe)).toEqual(['root_pot', 'barley_bitter']);
    // The commit also learned what the first carrot teaches.
    expect((await api.getRecipes()).news).toEqual(['carrot_soup']);
    await api.seeRecipeNews();
    expect(await api.chooseRecipe('nope')).toBe(false);
    expect(await api.chooseRecipe(r.offer!.pages[0]!)).toBe(true);
    expect(await api.buyRecipe('bramble_hop')).toBe(true);
    expect(await api.buyRecipe('bramble_hop')).toBe(false);
    expect(await api.tryPot(['carrot', 'carrot'])).toBeNull();
    const book = await api.getRecipes();
    expect(book).toMatchObject({ on: true, news: [], offer: null, stepsReady: 0, pot: false });
    expect(book.known).toEqual(expect.arrayContaining(['root_pot', r.offer!.pages[0], 'bramble_hop', 'carrot_soup']));
  });

  it('off: the book is open and nothing asks for anything', async () => {
    readRecipesFlag('?recipes=0');
    const api = start((s) => ({ ...s, tavern: { ...s.tavern, renown: 5000 } }));
    expect(await api.claimRenownSteps()).toBeNull();
    expect(await api.getRecipes()).toMatchObject({ on: false, news: [], offer: null, stepsReady: 0, next: null, toFind: [], stall: [], pot: false });
  });
});
