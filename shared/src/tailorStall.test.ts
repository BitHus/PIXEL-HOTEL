import { describe, expect, it } from 'vitest';
import { CLOTHING, getClothing, lookAllowed, NEW_SLOTS, STARTER_WARDROBE, tidyLook } from './clothing.ts';
import { START_LOOK, TAILOR_PRICE_MULT, TAILOR_STARTER_GEMS } from './config.ts';
import { applyChange } from './ledger.ts';
import { configForChoice, createNewPlayer } from './newPlayer.ts';
import { packOdds, packPool, PACK_TYPES } from './packs.ts';
import { stallStock, stallOfItem } from './square.ts';
import { allOpen } from './staging.ts';
import { buyClothes, starterGrant, TAILOR_GOODS, tailorPrice } from './tailorStall.ts';
import { clothingCount, ownedClothing, wornClothing } from './wardrobe.ts';
import { parseLook } from './net/live.ts';
import { wornPieces } from './net/profile.ts';
import type { GameState } from './gameState.ts';

const rich = (s: GameState = allOpen(createNewPlayer(undefined, 0))): GameState => applyChange(s, { reason: 'debug', gems: 1000 }, 0)!;

describe('EI-R2 new slots', () => {
  it('every new slot has at least one piece, and only optional look fields hold them', () => {
    for (const slot of NEW_SLOTS) expect(CLOTHING.some((c) => c.slot === slot), slot).toBe(true);
  });

  it('a new-slot piece is worn only with a copy; empty is always allowed', () => {
    const look = { ...START_LOOK, back: 'short_cape', hand: 'tankard', face: 'spectacles', shoesStyle: 'clogs' };
    expect(lookAllowed(look, [...STARTER_WARDROBE])).toBe(false);
    expect(lookAllowed(look, [...STARTER_WARDROBE, 'short_cape', 'tankard', 'spectacles', 'clogs'])).toBe(true);
    expect(lookAllowed({ ...START_LOOK, back: '', hand: '', face: '', shoesStyle: '' })).toBe(true);
    // A piece in the wrong slot is refused (a cape is not a hand piece).
    expect(lookAllowed({ ...START_LOOK, hand: 'short_cape' }, [...STARTER_WARDROBE, 'short_cape'])).toBe(false);
  });

  it('the worn new-slot pieces count as worn items (a trade must leave the worn copy)', () => {
    expect(wornClothing({ ...START_LOOK, back: 'short_cape', shoesStyle: 'clogs' })).toEqual(['tunic', 'trousers', 'short_cape', 'clogs']);
  });

  it('tidyLook drops empty optional fields only', () => {
    const t = tidyLook({ ...START_LOOK, hat: '', back: '', hand: 'tankard' });
    expect('hat' in t || 'back' in t).toBe(false);
    expect(t.hand).toBe('tankard');
    expect(t.top).toBe(START_LOOK.top);
  });

  it('the live look carries the new slots and refuses a wrong-slot id', () => {
    const look = { ...START_LOOK, back: 'moth_wings', hand: 'orb_staff', face: 'spectacles', shoesStyle: 'pointed_shoes', extra: 1 };
    expect(parseLook(look)).toEqual({ ...START_LOOK, back: 'moth_wings', hand: 'orb_staff', face: 'spectacles', shoesStyle: 'pointed_shoes' });
    expect(parseLook({ ...START_LOOK, face: 'moth_wings' })).toBeNull();
    expect(parseLook({ ...START_LOOK })).toEqual({ ...START_LOOK });
  });

  it('the player card names the new-slot pieces with their rank', () => {
    const w = wornPieces({ ...START_LOOK, back: 'moth_wings' });
    expect(w.find((p) => p.slot === 'back')).toEqual({ slot: 'back', id: 'moth_wings', name: 'Lantern-moth wings', rank: 'legendary' });
  });
});

describe('EI-R2 the maker gives what you pick', () => {
  it('a new player holds exactly the picked top and bottoms (one copy each), through the start ledger entry', () => {
    const cfg = configForChoice({ name: 'Ada', look: { ...START_LOOK, top: 'kirtle', bottoms: 'skirt' }, hotelShape: 'square' })!;
    const s = createNewPlayer(cfg, 0);
    expect(s.player.wardrobe).toEqual({ kirtle: 1, skirt: 1 });
    expect(s.ledger.some((e) => e.reason === 'start' && JSON.stringify(e.clothing ?? {}).includes('kirtle'))).toBe(true);
    expect(lookAllowed(s.look, ownedClothing(s.player))).toBe(true);
  });

  it('starterGrant gives only starter pieces, once each; underclothes give nothing', () => {
    expect(starterGrant({ top: 'tunic', bottoms: 'trousers' })).toEqual(['tunic', 'trousers']);
    expect(starterGrant({ top: '', bottoms: 'shorts' })).toEqual(['shorts']);
    expect(starterGrant({ top: 'ember_robe', bottoms: 'kilt' })).toEqual([]);
  });

  it('the maker still offers every starter piece (configForChoice refuses anything else)', () => {
    for (const id of STARTER_WARDROBE) {
      const slot = getClothing(id)!.slot as 'top' | 'bottoms';
      expect(configForChoice({ name: 'Ada', look: { ...START_LOOK, [slot]: id }, hotelShape: 'square' }), id).not.toBeNull();
    }
    expect(configForChoice({ name: 'Ada', look: { ...START_LOOK, top: 'ember_robe' }, hotelShape: 'square' })).toBeNull();
  });

  it('a loaded save keeps the look it wears (no 2D tunic swap)', async () => {
    const { arrangeState } = await import('./newPlayer.ts');
    const s = createNewPlayer(undefined, 0);
    const worn = { ...s, look: { ...s.look, top: 'ember_robe', bottoms: 'kilt' } };
    expect(arrangeState(worn).look).toEqual(worn.look);
  });
});

describe('EI-R2 the tailor (The Loose Thread)', () => {
  it('sells every starter piece for the starter price and the tailor pieces at baseValue x 3', () => {
    for (const id of STARTER_WARDROBE) expect(tailorPrice(id), id).toBe(TAILOR_STARTER_GEMS);
    for (const c of CLOTHING.filter((x) => x.tailor)) expect(tailorPrice(c.id), c.id).toBe(c.baseValue * TAILOR_PRICE_MULT);
    expect(tailorPrice('ember_robe')).toBeNull();
    expect(tailorPrice('no_such')).toBeNull();
  });

  it('tailor pieces are never pack prizes, and every tailor good is sold at exactly one stall: The Loose Thread', () => {
    for (const id of TAILOR_GOODS) expect(stallOfItem('clothes', id), id).toBe('loose_thread');
    const pool = packPool('clothing').map((i) => i.id);
    for (const c of CLOTHING.filter((x) => x.tailor)) expect(pool).not.toContain(c.id);
  });

  it('a buy is one more copy through the ledger, gems down by the price; too few gems = refused', () => {
    const s = rich();
    const before = s.player.wallet.gems;
    const a = buyClothes(s, 'clogs', 5)!;
    const b = buyClothes(a, 'clogs', 6)!;
    expect(clothingCount(b.player, 'clogs')).toBe(2);
    expect(b.player.wallet.gems).toBe(before - 2 * tailorPrice('clogs')!);
    expect(b.ledger.at(-1)).toMatchObject({ reason: 'catalog', gemsDelta: -tailorPrice('clogs')!, clothing: { clogs: 1 } });
    expect(buyClothes(s, 'ember_robe', 5)).toBeNull();
    const poor = applyChange(s, { reason: 'debug', gems: -s.player.wallet.gems }, 0)!;
    expect(buyClothes(poor, 'clogs', 5)).toBeNull();
  });

  it('the stall lists the clothes only once the tailor step is open (staged discovery)', () => {
    const staged = createNewPlayer(undefined, 0);
    expect(stallStock('loose_thread', staged).some((r) => r.kind === 'clothes')).toBe(false);
    const rows = stallStock('loose_thread', rich());
    const clogs = rows.find((r) => r.kind === 'clothes' && r.id === 'clogs')!;
    expect(clogs).toMatchObject({ price: tailorPrice('clogs'), have: false, owned: 0, canAfford: true, dayLeft: null });
    // AU-6: hats are counted copies too: never 'have', the row shows the copies held and a second copy can be bought.
    expect(rows.find((r) => r.kind === 'hats' && r.id === 'straw_hat')).toMatchObject({ have: false, owned: 0, canAfford: true });
    const withHat = applyChange(rich(), { reason: 'debug', addClothing: ['straw_hat', 'straw_hat'] }, 0)!;
    expect(stallStock('loose_thread', withHat).find((r) => r.kind === 'hats' && r.id === 'straw_hat')).toMatchObject({ have: false, owned: 2, canAfford: true });
  });
});

describe('EI-R2 packs with the new pieces (odds per rank unchanged)', () => {
  it('Common 80 / 20 and Rare 70 / 25 / 5 still hold; the rare pack has 2 visible legendaries and 3 ultra rares', () => {
    const common = packOdds(PACK_TYPES.find((p) => p.id === 'common_clothes')!);
    const rare = packOdds(PACK_TYPES.find((p) => p.id === 'rare_clothes')!);
    expect(common.map((r) => [r.rank, Math.round(r.percent)])).toEqual([['common', 80], ['rare', 20]]);
    expect(rare.map((r) => [r.rank, Math.round(r.percent)])).toEqual([['rare', 70], ['ultra_rare', 25], ['legendary', 5]]);
    expect(rare.find((r) => r.rank === 'legendary')!.items.map((i) => i.id).sort()).toEqual(['ember_robe', 'moth_wings']);
    expect(rare.find((r) => r.rank === 'ultra_rare')!.items.map((i) => i.id).sort()).toEqual(['ember_shawl', 'gilded_slippers', 'half_mask', 'moon_mask', 'moonweave', 'orb_staff', 'starstep_boots', 'wayfarer_cloak']); // MI-15: + the ember shawl; MI-16: + moon mask, starstep boots
    for (const row of [...common, ...rare]) for (const i of row.items) expect(getClothing(i.id)!.slot).not.toBe('hair');
  });
});
