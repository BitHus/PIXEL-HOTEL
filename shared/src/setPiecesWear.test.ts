// SURPRISE LADDER V6 (22 Dec): the themed set pieces are real clothes. Built so far: Old Mooring (fishing chests), Lodestar (mine
// pouches) and Gravewarden (crypt run chests), the three themes whose containers are in play. The tavern, farm and land themes stay
// wardrobe-only ids until their containers exist (V8, V9): a piece nobody can find would make the old collections unreachable.
// Looks only: no money, no stat, no new GameAPI action, no id that save repair keeps (no SAVE bump).
import { describe, expect, it } from 'vitest';
import { CLOTHING, getClothing, lookAllowed, SLOT_FIELD } from './clothing.ts';
import { getClothingSet, wornSet } from './clothingSets.ts';
import { START_LOOK } from './config.ts';
import type { AvatarLook } from './avatar.ts';
import { createNewPlayer } from './newPlayer.ts';
import { checkedLook } from './net/checkedLook.ts';
import { parseLook } from './net/live.ts';
import { wornPieces } from './net/profile.ts';
import { packPool } from './packs.ts';
import { repairKnownIds } from './saveIds.ts';
import { allSetPieces, SURPRISE_THEMES } from './surprise.ts';
import { grantSurprise } from './surpriseGrant.ts';
import { tailorPrice } from './tailorStall.ts';
import { trophyExcluded } from './trophies.ts';
import { ownedClothing } from './wardrobe.ts';

/** The themes whose pieces can be worn, with where their container is found. */
const BUILT: Record<string, { source: string; loop: string; first: 'fish_chest' | 'mine_pouch' | 'run_chest' }> = {
  old_mooring: { source: 'fish', loop: 'lake', first: 'fish_chest' },
  lodestar: { source: 'mine', loop: 'mine', first: 'mine_pouch' },
  gravewarden: { source: 'loot', loop: 'crypt', first: 'run_chest' },
};
const RANK = { bronze: 'common', silver: 'rare', gold: 'ultra_rare', diamond: 'legendary' } as const;
const VALUE = { common: 20, rare: 60, ultra_rare: 200, legendary: 600 } as const;
const built = Object.keys(BUILT).flatMap((t) => SURPRISE_THEMES[t]!.pieces.map((p) => ({ ...p, theme: t })));

describe('SURPRISE LADDER V6: set pieces as clothes', () => {
  it('15 pieces of the three themes in play: one row each, the theme slot, tier = rank, the rank value, never free, packed or sold', () => {
    expect(built).toHaveLength(15);
    const pool = packPool('clothing').map((i) => i.id);
    for (const p of built) {
      expect(CLOTHING.filter((c) => c.id === p.id), p.id).toHaveLength(1);
      const c = getClothing(p.id)!;
      expect([c.slot, c.rank, c.free, c.pack, c.source], p.id).toEqual([p.slot, RANK[p.tier], false, false, BUILT[p.theme]!.source]);
      expect(c.name, p.id).toBe(p.name);
      expect(c.baseValue, p.id).toBe(VALUE[c.rank]);
      expect(c.unlock && c.unlock.length > 0, p.id).toBe(true);
      expect(c.icon.colors, p.id).toHaveLength(2);
      expect(pool, p.id).not.toContain(p.id);
      expect(tailorPrice(p.id), p.id).toBeNull();
    }
  });

  it('the other themes wait for their containers: not clothing yet, so nothing unreachable is in a collection', () => {
    const waiting = allSetPieces().filter((p) => !built.some((b) => b.id === p.id));
    expect(waiting).toHaveLength(15);
    for (const p of waiting) expect(getClothing(p.id), p.id).toBeUndefined();
  });

  it('each theme is an outfit set of its five pieces (look only): all five worn = the set, four = none', () => {
    for (const [theme, info] of Object.entries(BUILT)) {
      const set = getClothingSet(theme)!;
      expect(set, theme).toMatchObject({ name: SURPRISE_THEMES[theme]!.name, loop: info.loop });
      expect([...set.pieces].sort()).toEqual(SURPRISE_THEMES[theme]!.pieces.map((p) => p.id).sort());
      const look: AvatarLook = { ...START_LOOK };
      for (const id of set.pieces) (look as unknown as Record<string, string>)[SLOT_FIELD[getClothing(id)!.slot]] = id;
      expect(wornSet(look)?.id).toBe(theme);
      const less = { ...look };
      delete less.hat;
      expect(wornSet(less)?.id).not.toBe(theme);
    }
  });

  it('the first container of a mode pays its bronze piece into the wardrobe and it can be worn at once', () => {
    for (const [theme, info] of Object.entries(BUILT)) {
      const s0 = createNewPlayer(undefined, 0);
      const { state } = grantSurprise(s0, { source: info.first, tier: 'bronze', first: true }, () => 0.5, 1000);
      const bronze = SURPRISE_THEMES[theme]!.pieces.find((p) => p.tier === 'bronze')!;
      expect(state.player.wardrobe[bronze.id], bronze.id).toBe(1);
      const look = { ...state.look, [SLOT_FIELD[bronze.slot as 'hand']]: bronze.id };
      expect(lookAllowed(look, ownedClothing(s0.player)), bronze.id).toBe(false);
      expect(lookAllowed(look, ownedClothing(state.player)), bronze.id).toBe(true);
    }
  });

  it('online (AD6): the wire accepts a worn set piece, the server shows it only with a copy in the stored wardrobe, the card names it', () => {
    for (const p of built) {
      const look = { ...START_LOOK, [SLOT_FIELD[p.slot as 'hand']]: p.id } as AvatarLook;
      const wire = parseLook(look);
      expect(wire, p.id).not.toBeNull();
      expect(checkedLook(wire!, { [p.id]: 1 })).toBe(wire);
      const bare = checkedLook(wire!, {}) as unknown as Record<string, string | undefined>;
      expect(bare[SLOT_FIELD[p.slot as 'hand']], p.id).toBeUndefined();
      expect(wornPieces(wire!).map((w) => w.id), p.id).toContain(p.id);
    }
    // A build that does not know the id (an older server or a cached older client) refuses the whole look: see docs/NOTES.md V6.
    expect(parseLook({ ...START_LOOK, hat: 'sod_cap' })).toBeNull();
  });

  it('no SAVE bump: no set piece is an id save repair keeps; the old collections do not grow by them', () => {
    const known = repairKnownIds();
    for (const p of built) {
      expect(known.some((k) => k.endsWith(`:${p.id}`)), p.id).toBe(false);
      expect(trophyExcluded(p.id), p.id).toBe(true);
    }
  });
});
