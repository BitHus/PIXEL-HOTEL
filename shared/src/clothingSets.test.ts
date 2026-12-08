import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { CLOTHING, getClothing, SLOT_FIELD } from './clothing.ts';
import { CLOTHING_SETS, setProgress, validateSets, wornSet } from './clothingSets.ts';
import { START_LOOK } from './config.ts';
import type { AvatarLook } from './avatar.ts';

const wear = (ids: readonly string[], base: AvatarLook = START_LOOK): AvatarLook => {
  const look: AvatarLook = { ...base };
  for (const id of ids) {
    const c = getClothing(id)!;
    (look as unknown as Record<string, string>)[SLOT_FIELD[c.slot]] = id;
  }
  return look;
};

describe('EI-R2 outfit sets', () => {
  it('the data is valid: known pieces, one per slot, 3 to 5 pieces, no hair, a palette colour', () => {
    expect(validateSets(CLOTHING_SETS)).toEqual([]);
    expect(CLOTHING_SETS.length).toBeGreaterThanOrEqual(6);
  });

  it('refuses bad set data', () => {
    expect(validateSets([{ id: 'x', name: 'X', color: 'gold', loop: 'tavern', pieces: ['apron', 'smock', 'tankard'] }])).not.toEqual([]);
    expect(validateSets([{ id: 'x', name: 'X', color: 'gold', loop: 'tavern', pieces: ['apron', 'no_such', 'tankard'] }])).not.toEqual([]);
    expect(validateSets([{ id: 'x', name: 'X', color: 'nope', loop: 'tavern', pieces: ['apron', 'tankard', 'clogs'] }])).not.toEqual([]);
    expect(validateSets([{ id: 'x', name: 'X', color: 'gold', loop: 'tavern', pieces: ['apron', 'short'] }])).not.toEqual([]);
  });

  it('wearing every piece of a set gives that set; one piece missing gives none', () => {
    for (const s of CLOTHING_SETS) {
      expect(wornSet(wear(s.pieces))?.id, s.id).toBe(s.id);
      for (const skip of s.pieces) expect(wornSet(wear(s.pieces.filter((p) => p !== skip)))?.id, `${s.id} without ${skip}`).not.toBe(s.id);
    }
    expect(wornSet(START_LOOK)).toBeNull();
  });

  it('set progress counts owned and worn pieces of each set', () => {
    const s = CLOTHING_SETS[0]!;
    const p = setProgress(s, { [s.pieces[0]!]: 2, [s.pieces[1]!]: 0 }, wear([s.pieces[0]!]));
    expect(p).toEqual({ id: s.id, owned: 1, worn: 1, total: s.pieces.length, complete: false });
  });

  it('wornSet never throws and only names a set whose every piece is worn (property)', () => {
    const ids = CLOTHING.map((c) => c.id);
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...ids), { maxLength: 8 }), (pick) => {
        const look = wear(pick.filter((id) => getClothing(id)!.slot !== 'hair'));
        const s = wornSet(look);
        if (s) for (const id of s.pieces) expect(Object.values(look)).toContain(id);
      }),
    );
  });
});
