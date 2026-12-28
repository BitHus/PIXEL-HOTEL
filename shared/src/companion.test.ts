// L2c the carnival pet that follows you: out / away, only a pet you own, nothing in the wallet, bag or ledger moves.
import { describe, expect, it } from 'vitest';
import { companionOut, isCompanionPet, setCompanion } from './companion.ts';
import { CARNIVAL_PET_IDS, COMPANION_PET_IDS } from './config.ts';
import type { GameState } from './gameState.ts';
import { createNewPlayer } from './newPlayer.ts';
import type { MaterialId } from './types.ts';

const withPet = (id: string, n = 1): GameState => {
  const s = createNewPlayer(undefined, 0);
  return { ...s, player: { ...s.player, materials: { ...s.player.materials, [id as MaterialId]: n } } };
};

describe('carnival pet companion', () => {
  it('only the three carnival pets and the earned ones follow', () => {
    for (const id of COMPANION_PET_IDS) expect(isCompanionPet(id)).toBe(true);
    expect(COMPANION_PET_IDS).toEqual([...CARNIVAL_PET_IDS, 'pet_kiwi', 'pet_fox', 'pet_star_ray', 'pet_sky_serpent']);
    expect(isCompanionPet('wood')).toBe(false);
  });
  it('a new save has nobody out', () => {
    expect(companionOut(createNewPlayer(undefined, 0))).toBeNull();
  });
  it('lets an owned pet out and puts it away; wallet, bag and ledger stay', () => {
    const s = withPet('pet_lantern_moth');
    const out = setCompanion(s, 'pet_lantern_moth')!;
    expect(companionOut(out)).toBe('pet_lantern_moth');
    expect(out.player.materials).toEqual(s.player.materials);
    expect(out.player.wallet).toEqual(s.player.wallet);
    expect(out.ledger).toBe(s.ledger);
    expect(setCompanion(out, 'pet_lantern_moth')).toBeNull(); // already out
    const away = setCompanion(out, null)!;
    expect(companionOut(away)).toBeNull();
    expect('companion' in away.player).toBe(false);
    expect(setCompanion(away, null)).toBeNull(); // nothing to put away
  });
  it('refuses a pet you do not own or a thing that is no pet', () => {
    const s = withPet('pet_ember_mouse');
    expect(setCompanion(s, 'pet_pocket_dragon')).toBeNull();
    expect(setCompanion(s, 'wood')).toBeNull();
    expect(setCompanion(withPet('pet_ember_mouse', 0), 'pet_ember_mouse')).toBeNull();
  });
  it('a pet that left the bag (traded later) is never shown', () => {
    const out = setCompanion(withPet('pet_pocket_dragon'), 'pet_pocket_dragon')!;
    const gone = { ...out, player: { ...out.player, materials: { ...out.player.materials, pet_pocket_dragon: 0 } } };
    expect(companionOut(gone)).toBeNull();
  });
});
