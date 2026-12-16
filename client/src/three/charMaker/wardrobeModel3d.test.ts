import { describe, expect, it } from 'vitest';
import { CLOTHING_SETS, lookAllowed, ownedClothing, START_LOOK, STARTER_WARDROBE, type AvatarLook } from '@pixel-hotel/shared';
import { applyOutfit, captureOutfit, OUTFIT_SLOTS, outfitPieceCount, parseOutfits, setLines, storeOutfits, takeOff, togglePiece, wardrobeGroups, wearOwnedSet, wearPiece } from './wardrobeModel3d.ts';

const starter = (): Record<string, number> => Object.fromEntries(STARTER_WARDROBE.map((id) => [id, 1]));

describe('EI-U1 wardrobe model', () => {
  it('groups owned pieces by slot with counts, spares (count - 1) and the worn mark; hair has no row', () => {
    const w = { ...starter(), tunic: 3, apron: 1 };
    const look: AvatarLook = { ...START_LOOK, top: 'tunic' };
    const groups = wardrobeGroups(w, look);
    expect(groups.some((g) => (g.slot as string) === 'hair')).toBe(false);
    const tops = groups.find((g) => g.slot === 'top')!;
    const tunic = tops.pieces.find((p) => p.id === 'tunic')!;
    expect(tunic).toMatchObject({ count: 3, spares: 2, worn: true, rank: 'rare' });
    expect(tops.pieces.find((p) => p.id === 'apron')).toMatchObject({ count: 1, spares: 0, worn: false });
    expect(groups.find((g) => g.slot === 'hat')).toBeUndefined();
  });

  it('a piece with 0 copies is not listed', () => {
    const groups = wardrobeGroups({ ...starter(), apron: 0 }, START_LOOK);
    expect(groups.flatMap((g) => g.pieces).some((p) => p.id === 'apron')).toBe(false);
  });

  it('wear puts the piece in its own slot; take off leaves underclothes, so the look stays allowed', () => {
    const w = { ...starter(), apron: 1 };
    const worn = wearPiece(START_LOOK, 'apron')!;
    expect(worn.top).toBe('apron');
    expect(lookAllowed(worn, ownedClothing({ wardrobe: w }))).toBe(true);
    const off = takeOff(worn, 'top');
    expect(off.top).toBe('');
    expect(lookAllowed(off, ownedClothing({ wardrobe: w }))).toBe(true);
    expect(togglePiece(worn, 'apron')!.top).toBe('');
    expect(togglePiece(START_LOOK, 'apron')!.top).toBe('apron');
    expect(wearPiece(START_LOOK, 'nope')).toBeNull();
  });

  it('set lines follow the data sets', () => {
    const lines = setLines(starter(), START_LOOK);
    expect(lines.map((l) => l.set.id)).toEqual(CLOTHING_SETS.map((s) => s.id));
    for (const l of lines) expect(l.progress.total).toBe(l.set.pieces.length);
  });
});

describe('wear owned set pieces', () => {
  it('fills only owned slots and keeps the current colours, hair and unrelated layers', () => {
    const set = CLOTHING_SETS.find(s => s.id === 'brewmaster')!;
    const look = Object.freeze({ ...START_LOOK, hairStyle: 'ponytail', hat: 'straw_hat', hand: 'lute', back: 'bedroll_pack', shoesStyle: 'leather_boots' });
    const wardrobe = Object.freeze({ apron: 2, clogs: 1, tankard: 0 });
    const next = wearOwnedSet(look, set, wardrobe);
    expect(next).toEqual({ ...look, top: 'apron', shoesStyle: 'clogs' });
    expect(wearOwnedSet(next, set, wardrobe)).toEqual(next);
  });

  it('skips unknown pieces, hair and unowned pieces', () => {
    const set = { ...CLOTHING_SETS[0]!, pieces: ['unknown', 'long', 'apron'] };
    const look = { ...START_LOOK, hairStyle: 'short' };
    expect(wearOwnedSet(look, set, { unknown: 1, long: 1, apron: -1 })).toEqual(look);
  });

  it('can wear every complete set without taking off other clothing', () => {
    for (const set of CLOTHING_SETS) {
      const wardrobe = { ...starter(), ...Object.fromEntries(set.pieces.map(id => [id, 1])) };
      const next = wearOwnedSet(START_LOOK, set, wardrobe);
      expect(setLines(wardrobe, next).find(line => line.set.id === set.id)?.progress.complete, set.id).toBe(true);
      expect(lookAllowed(next, ownedClothing({ wardrobe })), set.id).toBe(true);
    }
  });
});

describe('FH1 saved outfits', () => {
  it('capture then apply gives the same pieces and colours back', () => {
    const w = { ...starter(), apron: 1 };
    const look: AvatarLook = { ...START_LOOK, top: 'apron', shirt: START_LOOK.shirt };
    const o = captureOutfit(look);
    const { look: back, missing } = applyOutfit({ ...START_LOOK }, o, w);
    expect(missing).toEqual([]);
    expect(back.top).toBe('apron');
    expect(outfitPieceCount(o)).toBe([look.top, look.bottoms].filter((x) => x !== '').length);
  });

  it('a piece no longer owned is skipped: top keeps the current one, an optional slot goes empty', () => {
    const o = captureOutfit({ ...START_LOOK, top: 'apron', hat: 'straw_hat' });
    const now: AvatarLook = { ...START_LOOK };
    const { look, missing } = applyOutfit(now, o, starter());
    expect(missing.sort()).toEqual(['apron', 'straw_hat']);
    expect(look.top).toBe(now.top);
    expect(look.hat).toBe('');
    expect(lookAllowed(look, ownedClothing({ wardrobe: starter() }))).toBe(true);
  });

  it('stored text round-trips; broken text or entries give empty slots; always OUTFIT_SLOTS long', () => {
    const o = captureOutfit(START_LOOK);
    const list = parseOutfits(storeOutfits([o, null, null, null]));
    expect(list).toHaveLength(OUTFIT_SLOTS);
    expect(list[0]).toEqual(o);
    expect(list[1]).toBeNull();
    expect(parseOutfits('not json')).toEqual([null, null, null, null]);
    expect(parseOutfits(null)).toHaveLength(OUTFIT_SLOTS);
    expect(parseOutfits(JSON.stringify([{ pieces: { wings: 'x' }, shirt: 1, legs: 1, shoes: 1 }]))[0]).toBeNull();
  });
});
