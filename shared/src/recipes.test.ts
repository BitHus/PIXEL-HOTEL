import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { firstHourGold, guestGoldPerHour, knownAfter, LEARNING_MOMENTS } from './balance.ts';
import { startBrew } from './brewing.ts';
import { commissionPool, refreshBoard } from './commissions.ts';
import { BALANCE_TARGETS, CRAVING_TASTE_EVERY, RECIPE_STALL_GEMS, RECIPES_ENABLED, TRIAL_POT_RENOWN } from './config.ts';
import { startCook } from './cooking.ts';
import { activeCravings, CRAVING_DISHES, cravings, weekIndexOf } from './cravings.ts';
import { errandOffer } from './errands.ts';
import { eveningGuest } from './eveningGuest.ts';
import type { GameState } from './gameState.ts';
import { CROP_TYPES, DRINK_TYPES, FOOD_TYPES, getMaterialType, isDrinkId, isMaterialId, MATERIAL_TYPES } from './materials.ts';
import { CATCH_TYPES } from './fish.ts';
import { createNewPlayer } from './newPlayer.ts';
import { itemFitsWish, NOTABLES, notableOf, nextNotable } from './notables.ts';
import { isNewKitchenItem, knowsRecipe, OLD_RECIPES, RECIPE_INGREDIENTS, RECIPE_ITEMS, RECIPE_PAGES, recipeIdOf, setRecipesOn, START_RECIPES } from './recipeKnown.ts';
import {
  buyRecipe, chooseRecipe, claimRenownSteps, learnDue, RENOWN_STEPS, recipeBook, recipeHints, recipeInReach, recipeInputs, recipeOfferAt, renownSights, seeRecipeNews, tryPot,
} from './recipes.ts';
import { REGULARS } from './regulars.ts';
import { friendPoints, regularHearts, requestDue } from './regularsStory.ts';
import { RENOWN_RANKS } from './renown.ts';
import { seededRng } from './rng.ts';
import { readSave, toSaveText } from './save.ts';
import type { MaterialId } from './types.ts';
import { pickVisitor } from './visitors.ts';

const T = Date.UTC(2026, 11, 24, 12);
const DAY = 86_400_000;
type Known = { recipes?: readonly string[]; seen?: Record<string, number>; renown?: number; bag?: Partial<Record<MaterialId, number>>; gems?: number };
function save(k: Known = {}): GameState {
  const s = createNewPlayer(undefined, T);
  const seen = Object.fromEntries(Object.entries(k.seen ?? {}).map(([id, count]) => [id, { count, firstSeenAt: T - DAY }]));
  return {
    ...s,
    player: { ...s.player, recipes: [...(k.recipes ?? START_RECIPES)], seen, wallet: { ...s.player.wallet, gems: k.gems ?? 100 }, materials: { ...(k.bag ?? {}) } },
    tavern: { ...s.tavern, renown: k.renown ?? 0 },
  };
}
const barrelOf = (s: GameState): number => s.items.find((i) => i.typeId === 'brewing_barrel')!.uid;
const stoveOf = (s: GameState): number => s.items.find((i) => i.typeId === 'stove')!.uid;

beforeEach(() => setRecipesOn(true));
afterEach(() => setRecipesOn());

describe('the recipe pages', () => {
  it('every dish and every drink without an event has exactly one page: 69 known to all (66 old, 3 of the kitchen chain) and 20 new ones', () => {
    const ids = RECIPE_PAGES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const all = new Set([...FOOD_TYPES, ...DRINK_TYPES.filter((d) => d.event === undefined)].map((t) => recipeIdOf(t.id)));
    expect(new Set(ids)).toEqual(all);
    expect(OLD_RECIPES).toHaveLength(69);
    expect(RECIPE_PAGES.filter((p) => p.new)).toHaveLength(20);
    for (const p of RECIPE_PAGES) expect(RECIPE_ITEMS.get(p.id)!.length, p.id).toBeGreaterThan(0);
  });

  it('every page can be reached: its thing, person, deed, step or price exists', () => {
    for (const p of RECIPE_PAGES) {
      expect(p.tastes.length, p.id).toBeGreaterThanOrEqual(1);
      expect(p.tastes.length, p.id).toBeLessThanOrEqual(2);
      if (p.way === 'find') {
        expect(isMaterialId(p.from!), p.id).toBe(true);
        // The first find must be something this recipe uses.
        expect(recipeInputs(p.id).every((i) => i[p.from as MaterialId]! > 0), p.id).toBe(true);
      }
      if (p.way === 'regular') expect(REGULARS.some((r) => r.id === p.from), p.id).toBe(true);
      if (p.way === 'step') expect(RENOWN_STEPS.find((s) => s.renown === p.step)?.make, p.id).toBe(p.id);
      if (p.way === 'stall') expect(RECIPE_STALL_GEMS[p.id], p.id).toBeGreaterThan(0);
      if (p.way === 'deed' && !p.deed!.key.includes(':')) expect(isMaterialId(p.deed!.key), p.id).toBe(true);
      if (['regular', 'deed', 'stall', 'pot'].includes(p.way)) expect(p.hint, p.id).toBeTruthy();
      // Everything it takes is an item of the game.
      for (const inputs of recipeInputs(p.id)) for (const id of Object.keys(inputs)) expect(isMaterialId(id), `${p.id} ${id}`).toBe(true);
    }
    expect(Object.keys(RECIPE_STALL_GEMS).sort()).toEqual(RECIPE_PAGES.filter((p) => p.way === 'stall').map((p) => p.id).sort());
  });

  it('25 renown steps climb; 22 choices for the 22 pages to choose; the rank rows are the ranks', () => {
    expect(RENOWN_STEPS).toHaveLength(25);
    for (let i = 1; i < 25; i++) expect(RENOWN_STEPS[i]!.renown).toBeGreaterThan(RENOWN_STEPS[i - 1]!.renown);
    expect(RENOWN_STEPS.filter((s) => s.make === 'choose')).toHaveLength(22);
    expect(RECIPE_PAGES.filter((p) => p.way === 'renown')).toHaveLength(22);
    expect(RENOWN_STEPS.filter((s) => s.rank).map((s) => [s.rank, s.renown])).toEqual(RENOWN_RANKS.filter((r) => r.rank > 0).map((r) => [r.rank, r.renown]));
    const sights = RENOWN_STEPS.flatMap((s) => (s.see ? [s.see[0]] : []));
    expect(new Set(sights).size).toBe(sights.length);
    expect(renownSights(100)).toEqual(['door_wreath', 'herb_bunches']);
  });
});

describe('the switch', () => {
  it('is off until the book and the gathering are built', () => expect(RECIPES_ENABLED).toBe(false));

  it('off: a player makes all 69 open recipes whatever the save says, and none of the 20 new ones', () => {
    setRecipesOn(false);
    const s = save({ recipes: [], bag: { carrot: 9, turnip: 9, potato: 9, barley: 9, hop_cone: 9, cave_salt: 9 }, renown: 9999, seen: { carrot: 1 }, gems: 9999 });
    expect(RECIPE_PAGES.filter((p) => knowsRecipe(s.player, p.id)).map((p) => p.id)).toEqual(OLD_RECIPES);
    expect(startCook(s, stoveOf(s), 'carrot_soup', 1, T)).not.toBeNull();
    expect(startCook(s, stoveOf(s), 'salt_crust_potatoes', 1, T)).toBeNull();
    expect(learnDue(s)).toBe(s);
    expect([claimRenownSteps(s), tryPot(s, ['turnip', 'turnip']), buyRecipe(s, 'bramble_hop', T)]).toEqual([null, null, null]);
    expect([recipeHints(s), renownSights(9999), recipeBook(s).on, recipeBook(s).known.length]).toEqual([[], [], false, 69]);
    // A save made now loses nothing when the switch goes on later.
    expect(createNewPlayer(undefined, T).player.recipes).toEqual(OLD_RECIPES);
    expect(commissionPool(30).some((c) => isNewKitchenItem(c.id))).toBe(false);
  });

  it('on: a new player starts with four and cannot make the rest', () => {
    const s = save({ bag: { carrot: 9, turnip: 9, potato: 9 } });
    expect(createNewPlayer(undefined, T).player.recipes).toEqual(['root_ale', 'roasted_turnip', 'potato_stew', 'root_roast']);
    expect(startCook(s, stoveOf(s), 'roasted_turnip', 1, T)).not.toBeNull();
    expect(startCook(s, stoveOf(s), 'root_roast_carrot', 1, T)).not.toBeNull();
    expect(startCook(s, stoveOf(s), 'carrot_soup', 1, T)).toBeNull();
    const empty = { ...s, tavern: { ...s.tavern, brews: [] } };
    expect(startBrew(empty, barrelOf(s), 'carrot_cider', T)).toBeNull();
    expect(startBrew({ ...empty, player: { ...empty.player, recipes: ['carrot_cider'] } }, barrelOf(s), 'carrot_cider', T)).not.toBeNull();
  });
});

describe('what comes by itself', () => {
  it('a first crop, fish, deed or friend teaches its page once, with a card', () => {
    const s = learnDue(save({ seen: { carrot: 1, pebble_perch: 1, 'felled:tree': 25, 'elder:any_one': 1, 'enemy:bone_king': 0 } }));
    expect(s.player.recipes.slice(4).sort()).toEqual(['carrot_soup', 'golden_hive_ale', 'gravelight_stout', 'grilled_perch']);
    expect(s.player.recipeNews).toHaveLength(4);
    expect(learnDue(s)).toBe(s);
    expect(seeRecipeNews(s).player).not.toHaveProperty('recipeNews');
    expect(learnDue(save({ seen: { 'felled:tree': 24 } })).player.recipes).toHaveLength(4);
  });

  it('a regular who asks for a dish you do not know teaches it', () => {
    let asked = 0;
    for (const r of REGULARS) for (let v = 1; v <= 60; v++) {
      const seen = { [`regular:${r.id}`]: { count: v, firstSeenAt: T } };
      const ask = requestDue(seen, r);
      if (!ask) continue;
      asked++;
      const s = save();
      expect(knowsRecipe(learnDue({ ...s, player: { ...s.player, seen } }).player, ask), `${r.id} ${ask}`).toBe(true);
    }
    expect(asked).toBeGreaterThan(0);
  });

  it('family recipes come at two hearts, not before', () => {
    for (const p of RECIPE_PAGES.filter((x) => x.way === 'regular')) {
      let v = 1;
      const seenAt = (n: number) => ({ [`regular:${p.from}`]: { count: n, firstSeenAt: T } });
      while (regularHearts(seenAt(v), p.from!) < 2 && v < 500) v++;
      expect(regularHearts(seenAt(v), p.from!), `${p.id} ${friendPoints(seenAt(v), p.from!)}`).toBeGreaterThanOrEqual(2);
      const s = save();
      expect(learnDue({ ...s, player: { ...s.player, seen: seenAt(v) } }).player.recipes).toContain(p.id);
      expect(learnDue({ ...s, player: { ...s.player, seen: seenAt(v - 1) } }).player.recipes).not.toContain(p.id);
    }
  });
});

describe('renown steps', () => {
  it('gives the two fixed pages, then lays out three pages and waits', () => {
    const r = claimRenownSteps(save({ renown: 320, seen: { turnip: 1, potato: 1 } }))!;
    expect(r.claimed.map((c) => c.recipe)).toEqual(['root_pot', 'barley_bitter']);
    expect(r.offer!.step).toBe(150);
    expect(new Set(r.offer!.pages).size).toBe(3);
    expect(r.offer!.pages.some(isDrinkId) && r.offer!.pages.some((id) => !isDrinkId(id))).toBe(true);
    // Asking again deals the same pages and collects nothing twice.
    expect(claimRenownSteps(r.state)).toMatchObject({ claimed: [], offer: r.offer });
    expect(chooseRecipe(r.state, 'ember_stout')).toBeNull();
    const next = chooseRecipe(r.state, r.offer!.pages[1]!)!;
    expect(next.player.recipes).toContain(r.offer!.pages[1]);
    expect(next.tavern.renownSteps).toEqual([60, 100, 150]);
    expect(claimRenownSteps(next)!.offer!.step).toBe(240);
  });

  it('a page learned elsewhere meanwhile is dealt again, so an offer can never jam', () => {
    const r = claimRenownSteps(save({ renown: 150 }))!;
    const s = { ...r.state, player: { ...r.state.player, recipes: [...r.state.player.recipes, r.offer!.pages[0]!] } };
    const again = claimRenownSteps(s)!;
    expect(again.offer!.pages.every((id) => !knowsRecipe(s.player, id))).toBe(true);
  });

  it('the top of the ladder teaches every renown page, and always one that can be made', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const base = save({ renown: 12_000, seen: { turnip: 1 } });
      let s: GameState = { ...base, realm: { ...base.realm, seed } };
      let picks = 0;
      for (let c = claimRenownSteps(s); c; c = claimRenownSteps(s)) {
        s = c.state;
        if (!c.offer) break;
        const left = RECIPE_PAGES.filter((p) => p.way === 'renown' && !knowsRecipe(s.player, p.id));
        expect(c.offer.pages.length).toBe(Math.min(3, left.length));
        if (left.some((p) => recipeInReach(p.id, s.player.seen))) expect(c.offer.pages.some((id) => recipeInReach(id, s.player.seen))).toBe(true);
        s = chooseRecipe(s, c.offer.pages[seed % c.offer.pages.length]!)!;
        picks++;
      }
      expect(picks).toBe(22);
      expect(s.tavern.renownSteps).toHaveLength(25);
      expect(RECIPE_PAGES.filter((p) => ['renown', 'step'].includes(p.way)).every((p) => knowsRecipe(s.player, p.id))).toBe(true);
      expect(recipeOfferAt(s, 1)).toBeNull();
    }
  });

  it('an old save has every page: all steps close at once, with a tip, no gems and nothing gone', () => {
    const s = save({ recipes: OLD_RECIPES, renown: 12_000 });
    const r = claimRenownSteps(s)!;
    expect(r.claimed).toHaveLength(25);
    expect([r.offer, r.state.player.wallet, r.state.player.recipes]).toEqual([null, s.player.wallet, s.player.recipes]);
    expect(r.tip).toBeTruthy();
    expect(claimRenownSteps(r.state)).toBeNull();
  });
});

describe('the trial pot and the stall', () => {
  const pot = (bag: Known['bag'], items: string[], k: Known = {}) => tryPot(save({ renown: TRIAL_POT_RENOWN, bag, ...k }), items);
  it('learns a pot page and a guessed renown page, and nothing leaves the bag', () => {
    const r = pot({ royal_jelly: 1, wild_honey: 2 }, ['wild_honey', 'royal_jelly', 'wild_honey'])!;
    expect(r.result).toMatchObject({ kind: 'learned', recipes: ['kings_mead'] });
    expect(r.state.player.materials).toEqual({ royal_jelly: 1, wild_honey: 2 });
    expect(r.state.player.recipes).toContain('kings_mead');
    const two = pot({ carrot: 2 }, ['carrot', 'carrot'])!;
    expect(two.result.kind).toBe('learned');
    expect(two.result.recipes).toContain('root_pot');
  });
  it('points on when somebody else has the page, says what is known, and helps on a miss', () => {
    expect(pot({ potato: 2, cave_salt: 1 }, ['potato', 'potato', 'cave_salt'])!.result).toMatchObject({ kind: 'elsewhere', recipes: [] });
    expect(pot({ potato: 2 }, ['potato', 'potato'], { recipes: OLD_RECIPES })!.result.kind).toBe('known');
    const miss = pot({ wood: 3 }, ['wood', 'wood'])!.result;
    expect(miss.kind).toBe('miss');
    expect(miss.words).toBeTruthy();
  });
  it('refuses too little renown, an empty bag and a wrong number', () => {
    expect(pot({ carrot: 2 }, ['carrot', 'carrot'], { renown: TRIAL_POT_RENOWN - 1 })).toBeNull();
    expect([pot({ carrot: 1 }, ['carrot', 'carrot']), pot({ carrot: 9 }, ['carrot']), pot({ carrot: 9 }, ['carrot', 'carrot', 'carrot', 'carrot']), pot({}, ['nope', 'nope'])]).toEqual([null, null, null, null]);
  });
  it('every renown and pot page fits in the pot', () => {
    for (const p of RECIPE_PAGES.filter((x) => ['renown', 'pot', 'step'].includes(x.way))) {
      const fits = recipeInputs(p.id).some((i) => { const n = Object.values(i).reduce((a, b) => a + (b ?? 0), 0); return n >= 2 && n <= 3; });
      expect(fits, p.id).toBe(true);
    }
  });
  it('sells each page once through the ledger', () => {
    const s = save({ gems: 500 });
    const r = buyRecipe(s, 'bramble_hop', T)!;
    expect(r.player.wallet.gems).toBe(100);
    expect(r.ledger.at(-1)).toMatchObject({ reason: 'recipe', gemsDelta: -400 });
    expect([buyRecipe(r, 'bramble_hop', T), buyRecipe(s, 'lantern_feast', T), buyRecipe(s, 'kings_mead', T), buyRecipe(s, 'constructor', T)]).toEqual([null, null, null, null]);
  });
});

describe('nobody asks the impossible', () => {
  const can = (s: GameState, id: string): boolean => knowsRecipe(s.player, id);
  const open = ['lake', 'mine', 'land', 'cravings'] as never[];
  it('1000 random saves: cravings, commissions, errands, evening guests and visitors', () => {
    const rng = seededRng(74);
    const things = [...CROP_TYPES, ...CATCH_TYPES].map((c) => c.id);
    const kitchen = (id: string): boolean => ['food', 'drink'].includes(getMaterialType(id as MaterialId).group ?? '');
    for (let n = 0; n < 1000; n++) {
      const seen: Record<string, number> = {};
      for (const id of things) if (rng() < 0.15) seen[id] = 1;
      for (const r of REGULARS) if (rng() < 0.4) seen[`regular:${r.id}`] = 1 + Math.floor(rng() * 30);
      const recipes = [...START_RECIPES, ...RECIPE_PAGES.filter((p) => p.way !== 'start' && rng() < n / 1200).map((p) => p.id)];
      const base = save({ recipes, seen, renown: Math.floor(rng() * 9000) });
      const s = learnDue({ ...base, player: { ...base.player, level: 1 + Math.floor(rng() * 20) } });
      const at = T + Math.floor(rng() * 2000) * DAY;
      const week = cravings(weekIndexOf(at), s.player);
      for (const id of [week.drink, week.dish, ...activeCravings(9999, at, s.player)]) expect(can(s, id), id).toBe(true);
      for (const c of refreshBoard(s, '2026-12-24', rng).tavern.commissions) expect(can(s, c.item), c.item).toBe(true);
      const errand = errandOffer(s.player.seen, at, undefined, s.player);
      for (const id of Object.keys(errand?.ask ?? {})) if (kitchen(id)) expect(can(s, id), id).toBe(true);
      const guest = eveningGuest(s, at, open);
      if (guest && kitchen(guest.item)) expect(can(s, guest.item), guest.item).toBe(true);
      const visitor = notableOf(nextNotable({ renown: 9999 }, s.player.seen, at, s.player)?.id);
      if (visitor && (visitor.wish.kind === 'family' || visitor.wish.kind === 'item'))
        expect([...FOOD_TYPES, ...DRINK_TYPES].some((t) => can(s, t.id) && itemFitsWish(visitor.wish, t.id)), visitor.id).toBe(true);
      const pick = pickVisitor({ ...s.tavern, renown: 9999, notable: { id: NOTABLES[0]!.id, week: 0, met: true } }, s.player.seen, at, [], { stockedPond: true, who: s.player });
      if (pick?.kind === 'angler') expect(can(s, pick.want), pick.want).toBe(true);
    }
  });

  it('a taste week craves known dishes with that taste; other weeks and the switch off stay as they were', () => {
    const w = Math.ceil(weekIndexOf(T) / CRAVING_TASTE_EVERY) * CRAVING_TASTE_EVERY;
    const known = { recipes: OLD_RECIPES };
    expect(cravings(w, known).taste).toBeTruthy();
    const plain = cravings(w + 1, known);
    expect(plain.taste).toBeUndefined();
    setRecipesOn(false);
    expect(cravings(w + 1)).toEqual(plain);
    expect(cravings(w).taste).toBeUndefined();
    for (let i = 0; i < CRAVING_DISHES.length; i++) expect(isNewKitchenItem(cravings(w + i).dish)).toBe(false);
  });

  it('what is left to find never holds a known page or a counter', () => {
    const hints = recipeHints(save());
    expect(hints.length).toBeGreaterThan(0);
    expect(hints.length).toBeLessThanOrEqual(6);
    for (const h of hints) expect(START_RECIPES).not.toContain(h.id);
    expect(recipeHints(save({ recipes: RECIPE_PAGES.map((p) => p.id) }))).toEqual([]);
  });

  it('shows a visiting regular’s clue and reachable trial pot riddles ahead of ordinary crop hints', () => {
    const seen = { 'regular:tam_rook': 1, royal_jelly: 1, wild_honey: 2 };
    const waiting = recipeHints(save({ seen, renown: TRIAL_POT_RENOWN - 1 }));
    expect(waiting[0]).toMatchObject({ id: 'smoked_trout', hint: expect.stringContaining('Tam') });
    expect(waiting.map((h) => h.id)).not.toContain('kings_mead');
    const open = recipeBook(save({ seen, renown: TRIAL_POT_RENOWN, recipes: [...START_RECIPES, 'smoked_trout'] }));
    expect(open.toFind[0]).toMatchObject({ id: 'kings_mead', hint: expect.stringContaining('royal') });
    expect(open.toFind.map((h) => h.id)).not.toContain('smoked_trout');
  });
});

describe('SAVE 74', () => {
  it('an older save keeps all its recipes and the rest of the save', () => {
    setRecipesOn(false);
    const s = createNewPlayer(undefined, T);
    const file = JSON.parse(toSaveText(s, T)) as { version: number; state: { player: Record<string, unknown>; tavern: Record<string, unknown> } };
    file.version = 73;
    delete file.state.player.recipes;
    delete file.state.tavern.renownSteps;
    const r = readSave(JSON.stringify(file));
    expect(r.ok && r.dropped).toBe(0);
    if (!r.ok) return;
    expect(r.state).toEqual(s);
    expect(r.state.player.recipes).toEqual(OLD_RECIPES);
    setRecipesOn(true);
    expect(recipeBook(r.state).known).toHaveLength(69);
  });
  it('a damaged list gives every old recipe back; an unknown page stays', () => {
    const s = createNewPlayer(undefined, T);
    const broken = JSON.parse(toSaveText(s, T)) as { state: { player: Record<string, unknown>; tavern: Record<string, unknown> } };
    broken.state.player.recipes = 'x';
    broken.state.tavern.renownSteps = null;
    const r = readSave(JSON.stringify(broken));
    expect(r.ok && [r.state.player.recipes, r.state.tavern.renownSteps]).toEqual([OLD_RECIPES, []]);
    broken.state.player.recipes = ['root_ale', 7, 'from_a_later_build'];
    const later = readSave(JSON.stringify(broken));
    expect(later.ok && later.state.player.recipes).toEqual(['root_ale', 'from_a_later_build']);
  });
  it('the new things are bag items with their own icon: 25 of SAVE 74 and 9 of the kitchen chain', () => {
    expect(MATERIAL_TYPES.filter((m) => isNewKitchenItem(m.id) && !/_(aged|vintage|reserve)$/.test(m.id))).toHaveLength(34);
    for (const id of RECIPE_INGREDIENTS) expect(isMaterialId(id)).toBe(true);
  });
});

describe('balance with a part of the recipes', () => {
  it('the first hour stays in its band, and a partial menu earns about what a full one does', () => {
    expect(firstHourGold(60).gold).toBeGreaterThanOrEqual(BALANCE_TARGETS.firstHourGold.min);
    expect(firstHourGold(60).gold).toBeLessThanOrEqual(BALANCE_TARGETS.firstHourGold.max);
    const full = guestGoldPerHour('level3').gold;
    for (const m of LEARNING_MOMENTS)
      for (const pick of [0, 1, 2]) {
        const recipes = knownAfter(m, pick);
        const gold = guestGoldPerHour('level3', 0, 0, undefined, undefined, 1, 0, { recipes }).gold;
        expect(gold / full, `${m.min} min, pick ${pick}, ${recipes.length} recipes`).toBeGreaterThan(0.6);
        expect(gold / full, `${m.min} min, pick ${pick}, ${recipes.length} recipes`).toBeLessThan(1.1);
      }
  });
});
