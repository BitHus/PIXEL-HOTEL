// TW0 through the GameAPI: the suite's world type is stored and survives a reload; the market decor set places in the suite.
import { describe, expect, it } from 'vitest';
import { applyChange, createNewPlayer, saveKey, seededRng, toSaveText, worldTypeOf, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const clock = (): number => 1000;
const MARKET = ['market_stall', 'market_price_easel', 'market_crate_stack', 'market_banner_pole', 'market_trade_sign', 'market_barrel_seat'];

function fresh(): GameState {
  const s = createNewPlayer(undefined, 0);
  return { ...applyChange(s, { reason: 'debug', addFurniture: [...MARKET, 'market_lantern_sign', 'market_scales'] }, 0)!, playerCreated: true };
}

describe('world type through the GameAPI (TW0)', () => {
  it('tags the suite, keeps it after a reload, clears it; the tavern is refused', async () => {
    const s = fresh();
    const storage = memoryStorage({ [saveKey()]: toSaveText(s, 0) });
    const api = LocalGameAPI.open(storage, clock, seededRng(1)).api;
    const hotel = s.player.hotelRoomId;
    expect((await api.setWorldType(hotel, 'trade'))?.worldType).toBe('trade');
    expect(await api.setWorldType(s.player.shopRoomId, 'trade')).toBeNull();
    api.flushSave();
    const again = LocalGameAPI.open(storage, clock, seededRng(2)).api;
    expect(worldTypeOf((await again.getRoom(hotel))!)).toBe('trade');
    expect('worldType' in (await again.setWorldType(hotel, null))!).toBe(false);
  });

  it('every floor piece of the market set places in a fresh suite', async () => {
    const s = fresh();
    const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(s, 0) }), clock, seededRng(1)).api;
    await api.enterRoom(s.player.hotelRoomId);
    const room = (await api.getRoom(s.player.hotelRoomId))!;
    const spots: [number, number][] = [];
    for (let y = 64; y < room.h - 64; y += 32) for (let x = 48; x < room.w - 48; x += 32) spots.push([x, y]);
    for (const typeId of MARKET) {
      const item = api.state.items.find((i) => i.typeId === typeId && i.roomId === null)!;
      let placed = false;
      for (const [x, y] of spots) {
        if ((await api.placeItem(item.uid, { center: { x, y }, facing: 'down', snap: true })) !== null) { placed = true; break; }
      }
      expect(placed, typeId).toBe(true);
    }
  });
});
