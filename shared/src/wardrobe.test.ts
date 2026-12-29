// EI-R1 WARDROBE COUNTS (SAVE 55): the migration loses nothing, the ledger counts every copy, packs lose hair and the tunic.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from './config.ts';
import { CLOTHING, STARTER_WARDROBE, lookAllowed, selectableClothing, UNDERCLOTHES } from './clothing.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { getPack, packOdds, packPool } from './packs.ts';
import { MIGRATIONS, readSave, toSaveText } from './save.ts';
import { clothingCount, freeCopies, migrateWardrobe, ownedClothing, wardrobeSpares, wornClothing } from './wardrobe.ts';
import type { GameState } from './gameState.ts';

/** A version 54 save of a fresh player with the old fields (unlockedClothing + clothingSpares) instead of the wardrobe. */
function oldSave(unlocked: string[], spares: Record<string, number>, look?: Partial<GameState['look']>): string {
  const s = createNewPlayer(undefined, 1);
  const { wardrobe: _w, ...rest } = s.player;
  const state = { ...s, look: { ...s.look, ...look }, player: { ...rest, unlockedClothing: unlocked, clothingSpares: spares } };
  return JSON.stringify({ version: 54, savedAt: 1, state });
}

/** What a version 54 player could wear (the old selectableClothing rule: free, starter or unlocked). */
function oldSelectable(unlocked: readonly string[]): string[] {
  return CLOTHING.filter((c) => c.free || c.starter === true || unlocked.includes(c.id)).map((c) => c.id);
}
/** The old copy count (packs.ts copiesOwned before EI-R1). */
function oldCopies(unlocked: readonly string[], spares: Record<string, number>, id: string): number {
  const c = CLOTHING.find((x) => x.id === id)!;
  if (c.free) return 1;
  return unlocked.includes(id) ? 1 + (spares[id] ?? 0) : 0;
}

const nonFree = CLOTHING.filter((c) => !c.free).map((c) => c.id);

describe('EI-R1 the wardrobe', () => {
  it('SAVE_VERSION is 55 and MIGRATIONS[54] exists', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(55);
    expect(MIGRATIONS[54]).toBeTypeOf('function');
  });

  it('the start set is every free top and bottoms plus the tunic, the roadworn jerkin and trousers (15), no hair', () => {
    expect(STARTER_WARDROBE).toHaveLength(15);
    expect(STARTER_WARDROBE).toContain('tunic');
    expect(STARTER_WARDROBE.every((id) => CLOTHING.find((c) => c.id === id)!.slot !== 'hair')).toBe(true);
  });

  it('the Last Table waistcoat is a tavern top wearable only after earning it', () => {
    const id = 'last_table_waistcoat';
    const coat = CLOTHING.find((c) => c.id === id);
    expect(coat).toMatchObject({ slot: 'top', source: 'tavern', rank: 'rare', free: false, pack: false });
    expect(coat?.unlock).toContain('two tables');
    expect(coat?.tailor).not.toBe(true);
    const s = createNewPlayer(undefined, 0);
    const look = { ...s.look, top: id };
    const owned = ownedClothing(s.player);
    expect(lookAllowed(look, owned)).toBe(false);
    expect(lookAllowed(look, [...owned, id])).toBe(true);
  });

  it('helpers: count, owned list, spares, worn ids, free copies', () => {
    const p = { wardrobe: { hoodie: 3, tunic: 1, apron: 0 } };
    expect(clothingCount(p, 'hoodie')).toBe(3);
    expect(clothingCount(p, 'jerkin')).toBe(0);
    expect(ownedClothing(p)).toEqual(['hoodie', 'tunic']); // data order, zero counts out
    expect(wardrobeSpares(p)).toEqual({ hoodie: 2 });
    const look = { top: 'hoodie', bottoms: UNDERCLOTHES, hat: '', outer: undefined };
    expect(wornClothing(look)).toEqual(['hoodie']);
    expect(freeCopies(p, look, 'hoodie')).toBe(2);
    expect(freeCopies(p, look, 'tunic')).toBe(1);
  });

  it('bound underclothes: an empty top or bottoms is always allowed, an empty hair style is not', () => {
    const s = createNewPlayer(undefined, 1);
    expect(lookAllowed({ ...s.look, top: UNDERCLOTHES, bottoms: UNDERCLOTHES }, [])).toBe(true);
    expect(lookAllowed({ ...s.look, hairStyle: '' }, ownedClothing(s.player))).toBe(false);
  });

  it('hair stays look data: free styles always, owned ones too; every other slot needs a copy', () => {
    expect(selectableClothing('hair', []).length).toBeGreaterThan(0);
    expect(selectableClothing('hair', ['mohawk']).map((c) => c.id)).toContain('mohawk');
    expect(selectableClothing('top', [])).toEqual([]);
    expect(selectableClothing('top', ['hoodie']).map((c) => c.id)).toEqual(['hoodie']);
  });

  it('the ledger counts every copy and refuses going below 0', () => {
    const s = createNewPlayer(undefined, 1);
    const two = applyChange(s, { reason: 'debug', addClothing: ['jerkin', 'jerkin'] }, 2)!;
    expect(two.player.wardrobe.jerkin).toBe(2);
    expect(two.ledger.at(-1)?.clothing).toEqual({ jerkin: 2 });
    const one = applyChange(two, { reason: 'debug', removeClothing: { jerkin: 1 } }, 3)!;
    expect(one.player.wardrobe.jerkin).toBe(1);
    expect(one.ledger.at(-1)?.clothing).toEqual({ jerkin: -1 });
    const none = applyChange(one, { reason: 'debug', removeClothing: { jerkin: 1 } }, 4)!;
    expect(none.player.wardrobe.jerkin).toBeUndefined();
    expect(applyChange(none, { reason: 'debug', removeClothing: { jerkin: 1 } }, 5)).toBeNull();
    expect(applyChange(one, { reason: 'debug', removeClothing: { jerkin: 0 } }, 5)).toBeNull();
  });
});

describe('EI-R1 migration 54 -> 55 loses nothing', () => {
  it('a plain old save: every start piece once, the look unchanged and allowed', () => {
    const r = readSave(oldSave([], {}));
    if (!r.ok) throw new Error(r.problem);
    expect(r.state.player.wardrobe).toEqual(Object.fromEntries(STARTER_WARDROBE.map((id) => [id, 1])));
    expect('unlockedClothing' in r.state.player).toBe(false);
    expect('clothingSpares' in r.state.player).toBe(false);
    expect(lookAllowed(r.state.look, ownedClothing(r.state.player))).toBe(true);
  });

  it('unlocked + spares become counts (a tunic owned twice keeps both)', () => {
    const r = readSave(oldSave(['braids', 'jerkin', 'tunic', 'straw_hat'], { braids: 2, tunic: 1 }, { top: 'jerkin', hat: 'straw_hat' }));
    if (!r.ok) throw new Error(r.problem);
    expect(r.state.player.wardrobe).toMatchObject({ braids: 3, jerkin: 1, tunic: 2, straw_hat: 1, t_shirt: 1 });
    expect(r.state.look).toMatchObject({ top: 'jerkin', hat: 'straw_hat' });
    expect(lookAllowed(r.state.look, ownedClothing(r.state.player))).toBe(true);
  });

  it('an odd save that wears a piece it never unlocked keeps wearing it (count 1)', () => {
    const r = readSave(oldSave([], {}, { top: 'ember_robe', outer: 'cloak' }));
    if (!r.ok) throw new Error(r.problem);
    expect(r.state.player.wardrobe).toMatchObject({ ember_robe: 1, cloak: 1 });
  });

  it('property: for any old unlock list and spares, everything selectable stays selectable, copies before == count after, the look is kept, idempotent', () => {
    fc.assert(
      fc.property(fc.subarray(nonFree), fc.dictionary(fc.constantFrom(...nonFree), fc.integer({ min: 1, max: 5 })), (unlocked, sparesRaw) => {
        // The old ledger only ever made spares of unlocked pieces.
        const spares = Object.fromEntries(Object.entries(sparesRaw).filter(([id]) => unlocked.includes(id)));
        const r = readSave(oldSave(unlocked, spares));
        if (!r.ok) return false;
        const p = r.state.player;
        const owned = ownedClothing(p);
        for (const id of oldSelectable(unlocked)) {
          const c = CLOTHING.find((x) => x.id === id)!;
          expect(selectableClothing(c.slot, owned).some((x) => x.id === id)).toBe(true);
        }
        for (const c of CLOTHING) if (c.slot !== 'hair' || !c.free) expect(clothingCount(p, c.id)).toBe(Math.max(oldCopies(unlocked, spares, c.id), STARTER_WARDROBE.includes(c.id) ? 1 : 0));
        expect(lookAllowed(r.state.look, owned)).toBe(true);
        // Idempotent: the 55 save read again and the migration run again change nothing.
        const again = readSave(toSaveText(r.state, 2));
        if (!again.ok) return false;
        expect(again.state.player.wardrobe).toEqual(p.wardrobe);
        expect(migrateWardrobe(p as unknown as Record<string, unknown>, r.state.look)).toEqual(p);
        return true;
      }),
      { numRuns: 60 },
    );
  });

  it('a migrated save that later traded a start piece away does not get it back on a second run', () => {
    // EI-R2: a new player holds only the picked pieces, so give the t-shirt first, then trade it away.
    const s = applyChange(createNewPlayer(undefined, 1), { reason: 'debug', addClothing: ['t_shirt'] }, 1)!;
    const gone = applyChange(s, { reason: 'debug', removeClothing: { t_shirt: 1 } }, 2)!;
    expect(migrateWardrobe(gone.player as unknown as Record<string, unknown>, gone.look)).toEqual(gone.player);
  });
});

describe('EI-R1 pack pools and odds (owner L19 Q6)', () => {
  it('no hair and no tunic in any clothes pack', () => {
    for (const id of ['common_clothes', 'rare_clothes']) {
      const pool = packPool(getPack(id)!.pool);
      expect(pool.some((i) => CLOTHING.find((c) => c.id === i.id)!.slot === 'hair')).toBe(false);
      expect(pool.some((i) => i.id === 'tunic')).toBe(false);
    }
  });

  it('Common Clothes rolls common 80 / rare 20; Rare Clothes rare 70 / ultra rare 25 / legendary 5 (the card shows these)', () => {
    const pct = (id: string) => Object.fromEntries(packOdds(getPack(id)!).map((r) => [r.rank, Math.round(r.percent * 1000) / 1000]));
    expect(pct('common_clothes')).toEqual({ common: 80, rare: 20 });
    expect(pct('rare_clothes')).toEqual({ rare: 70, ultra_rare: 25, legendary: 5 });
  });

  it('what the card lists is exactly what can come', () => {
    const rare = packOdds(getPack('rare_clothes')!);
    // EI-R2: the new pack pieces (moth wings, orb staff; poncho, bell skirt, bedroll pack, scarf; ruff, lantern, cape, pointed hat).
    expect(rare.find((r) => r.rank === 'legendary')!.items.map((i) => i.id).sort()).toEqual(['ember_robe', 'moth_wings']);
    expect(rare.find((r) => r.rank === 'ultra_rare')!.items.map((i) => i.id).sort()).toEqual(['ember_shawl', 'gilded_slippers', 'half_mask', 'moon_mask', 'moonweave', 'orb_staff', 'starstep_boots', 'wayfarer_cloak']); // MI-15: + the ember shawl; MI-16: + moon mask, starstep boots
    const common = packOdds(getPack('common_clothes')!);
    expect(common.find((r) => r.rank === 'common')!.items.map((i) => i.id).sort()).toEqual(['apron', 'baggy', 'bedroll_pack', 'bell_skirt', 'hoodie', 'long_scarf', 'overalls', 'poncho', 'quiver']);
    // MI-10: + the outfit rares (plumed beret, motley doublet, lute, peddler's pack; 18 Dec: the woodsman's cap, leaf jerkin and vine wrap moved to deeds).
    expect(common.find((r) => r.rank === 'rare')!.items.map((i) => i.id).sort()).toEqual(['breeches', 'candle_crown', 'dust_goggles', 'hand_lantern', 'herald_sash', 'jerkin', 'kilt', 'lute', 'monocle', 'motley_doublet', 'peddler_pack', 'pilgrim_cape', 'plumed_beret', 'pointed_hat', 'riding_boots', 'ruff', 'short_cape', 'steel_sabatons']); // MI-15: + the candle crown; MI-16: + goggles, sash, sabatons
  });
});
