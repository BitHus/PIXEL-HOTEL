import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { CLOTHING, getClothing, SLOT_FIELD } from './clothing.ts';
import { CLOTHING_SETS, setNotice, setNoticeText, setProgress, validateSets, wornSet } from './clothingSets.ts';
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

describe('R21-CLOTH set notice', () => {
  const set = CLOTHING_SETS[0]!;
  const [last, ...rest] = [...set.pieces].reverse();
  it('says full set when the last piece goes on, with the set name and colour', () => {
    const before = wear(rest);
    const n = setNotice(before, wear(set.pieces), {});
    expect(n?.kind).toBe('complete');
    expect(setNoticeText(n!)).toContain(set.name);
    expect(setNoticeText(n!)).toContain(set.color);
    expect(last).toBeTruthy();
  });
  it('says undone when a piece comes off a complete set', () => {
    const n = setNotice(wear(set.pieces), wear(set.pieces.slice(1)), {});
    expect(n?.kind).toBe('broken');
  });
  it('names the one piece left, and whether it is owned', () => {
    const some = set.pieces.slice(0, -1);
    const gone = set.pieces[set.pieces.length - 1]!;
    const n = setNotice(wear(some.slice(0, -1)), wear(some), { [gone]: 1 });
    expect(n).toMatchObject({ kind: 'one_to_go', pieceId: gone, owned: true });
    expect(setNoticeText(n!)).toContain('wear');
  });
  it('stays quiet for a change that moves no set closer', () => {
    expect(setNotice(START_LOOK, START_LOOK, {})).toBeNull();
  });
});
