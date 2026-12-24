import { createRoom, FURNITURE_TYPES, fitsRoomKind } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { placesAtOnce, whereFor } from './homeRoom.ts';

const cellar = createRoom(3, 'cellar', 1, 1);
const tavern = createRoom(2, 'shop', 1, 1, 'square_shop');

it('P24-6: a first purchase never starts placing by itself in the cellar; in the tavern it does when it fits', () => {
  for (const t of FURNITURE_TYPES) {
    expect(placesAtOnce(t, cellar)).toBe(false);
    expect(placesAtOnce(t, tavern)).toBe(fitsRoomKind(t, tavern));
  }
});

it('P24-6: the buy card names the cellar exactly when a room or tavern piece may stand in it', () => {
  for (const t of FURNITURE_TYPES) {
    expect(whereFor(t, tavern)).not.toContain('cellar');
    if (t.casks !== true) expect(whereFor(t, cellar).includes('cellar')).toBe(fitsRoomKind(t, cellar));
  }
});
