import { describe, expect, it } from 'vitest';
import { createNewPlayer, SQUARE_ROOM_ID } from '@pixel-hotel/shared';
import { stylePurchase } from './stylePurchase.ts';

const hotel = createNewPlayer(undefined, 0).rooms.find(r => r.kind === 'hotel')!;
const painted = { ...hotel, floorCells: { '1,1': 'stone_tiles' } };

describe('style purchase', () => {
  it('sends both styles bought on the square to Remodel without applying them', () => {
    for (const kind of ['floor', 'wall'] as const) {
      const offer = stylePurchase({ ...painted, id: SQUARE_ROOM_ID }, kind);
      expect(offer.roomId).toBeNull();
      expect(offer.risky).toBe(false);
      expect(offer.where).toContain('Remodel');
    }
  });

  it('warns before wiping a painted floor and keeps ordinary purchases unchanged', () => {
    const offer = stylePurchase(painted, 'floor');
    expect(offer.roomId).toBe(hotel.id);
    expect(offer.risky).toBe(true);
    expect(offer.where).toContain('erases all painted tiles');
    expect(stylePurchase(painted, 'wall')).toMatchObject({ roomId: hotel.id, risky: false });
    expect(stylePurchase(hotel, 'floor')).toMatchObject({ roomId: hotel.id, risky: false });
  });
});
