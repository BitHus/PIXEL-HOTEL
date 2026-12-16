import { afterEach, expect, it, vi } from 'vitest';
import { createNewPlayer, START_LOOK, STARTER_WARDROBE, type FurnitureItem } from '@pixel-hotel/shared';
import { captureOutfit } from './wardrobeModel3d.ts';
import { rackLook, rackOutfit, rackOutfits, savedRackOutfit, setRackOutfit } from './dummyStore.ts';

function fixture() {
  const data = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  const player = createNewPlayer().player;
  player.wardrobe = { ...Object.fromEntries(STARTER_WARDROBE.map(id => [id, 1])), apron: 2, straw_hat: 1 };
  const rack: FurnitureItem = { typeId: 'coat_rack', ownerId: player.id, uid: 42, roomId: player.shopRoomId, x: 80, y: 64, facing: 'down', onItemUid: null };
  return { player, rack, data, outfit: captureOutfit({ ...START_LOOK, top: 'apron', hat: 'straw_hat' }) };
}

afterEach(() => { vi.unstubAllGlobals(); });

it('keeps an independent snapshot per rack and never changes stock or the saved look', () => {
  const { player, rack, outfit } = fixture();
  const other = { ...rack, uid: 43 };
  const before = JSON.stringify(player);
  expect(setRackOutfit(player, rack, outfit)).toBe(true);
  outfit.pieces.top = 'tunic';
  expect(setRackOutfit(player, other, outfit)).toBe(true);
  const looks = rackOutfits(player, [rack, other]);
  expect(looks.get(42)).toMatchObject({ top: 'apron', hat: 'straw_hat' });
  expect(looks.get(43)?.top).toBe('tunic');
  expect(setRackOutfit(player, rack, null)).toBe(true);
  expect(rackOutfit(player, rack)).toBeNull();
  expect(rackOutfit(player, other)).toEqual(outfit);
  expect(JSON.stringify(player)).toBe(before);
});

it('tolerates a lost spare but hides an incomplete look and still allows removal', () => {
  const { player, rack, outfit } = fixture();
  expect(setRackOutfit(player, rack, outfit)).toBe(true);
  player.wardrobe.apron = 1;
  expect(rackOutfit(player, rack)).toEqual(outfit);
  player.wardrobe.apron = 0;
  expect(rackOutfits(player, [rack]).size).toBe(0);
  expect(rackOutfit(player, rack)).toBeNull();
  expect(savedRackOutfit(player, rack)?.pieces.top).toBe('apron');
  expect(setRackOutfit(player, rack, outfit)).toBe(false);
  expect(setRackOutfit(player, rack, null)).toBe(true);
  expect(savedRackOutfit(player, rack)).toBeNull();
});

it('rejects foreign, bagged and non-rack pieces and isolates keepers sharing numeric IDs', () => {
  const { player, rack, outfit } = fixture();
  expect(setRackOutfit(player, rack, outfit)).toBe(true);
  for (const item of [{ ...rack, ownerId: player.id + 1 }, { ...rack, roomId: null }, { ...rack, typeId: 'chair' }]) {
    expect(setRackOutfit(player, item, null)).toBe(false);
    expect(rackOutfit(player, item)).toBeNull();
  }
  expect(rackOutfit({ ...player, name: player.name + '2' }, rack)).toBeNull();
  expect(rackOutfit(player, rack)).toEqual(outfit);
});

it('ignores malformed data, unavailable storage, invalid colours and pieces in the wrong slot', () => {
  const { player, rack, outfit, data } = fixture();
  expect(rackLook(player, { ...outfit, pieces: {} })).toBeNull();
  expect(setRackOutfit(player, rack, { ...outfit, shirt: -1 })).toBe(false);
  expect(setRackOutfit(player, rack, { ...outfit, pieces: { hat: 'apron' } })).toBe(false);
  expect(setRackOutfit(player, rack, outfit)).toBe(true);
  for (const key of data.keys()) data.set(key, '{');
  expect(rackOutfits(player, [rack]).size).toBe(0);
  vi.stubGlobal('localStorage', undefined);
  expect(rackOutfit(player, rack)).toBeNull();
  expect(setRackOutfit(player, rack, outfit)).toBe(false);
});
