// D22 THE PITCHER through the GameAPI: one hold pours the whole table's mugs, one carry serves all three; the view reports the tray size.

import { describe, expect, it } from 'vitest';
import {
  BIG_TRAY_MAX,
  POUR_FULL_MS,
  RENOWN_RANKS,
  TRAY_MAX,
  createNewPlayer, OPENING_BEFORE_22DEC,
  guestLook,
  saveKey,
  tavernSeats,
  toSaveText,
  type GameState,
  type Guest,
  type Rng,
  type TavernClientEvent,
} from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

function seeded(seed: number): Rng {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A new game whose start table (3 stools) holds one group of 3 who all ordered root ale, at this renown. */
function withTable(renown: number): GameState {
  const s = createNewPlayer(OPENING_BEFORE_22DEC, 1_000_000);
  const seats = tavernSeats(s.items, s.tavern.roomId).slice(0, 3);
  const mk = (id: number, k: number): Guest => ({
    id, kind: 'chatty', look: guestLook(-id), x: seats[k]!.x, y: seats[k]!.y, facing: seats[k]!.facing, path: [], speed: 72, phase: 'order', groupId: 40, seat: { uid: seats[k]!.uid, index: seats[k]!.index }, seated: true,
    tolerance: 1, waitMs: 0, order: { item: 'root_ale', price: 9, coins: 9 }, patienceMs: 80_000, warned: false, talkInMs: 99_000, sipInMs: 0, reaction: null, kind2: 'table',
  });
  return { ...s, playerCreated: true, tavern: { ...s.tavern, guests: [mk(-1, 0), mk(-2, 1), mk(-3, 2)], nextGuestInMs: 10_000_000, renown } };
}

async function open(renown: number) {
  const storage = memoryStorage();
  storage.set(saveKey(), toSaveText(withTable(renown), 1_000_000));
  let now = 1_000_000;
  const { api } = LocalGameAPI.open(storage, () => now, seeded(3));
  const p = await api.getPlayer();
  await api.enterRoom(p.shopRoomId);
  const events: TavernClientEvent[] = [];
  api.onTavern((e) => events.push(e));
  const until = async (done: () => boolean, maxMs = 120_000): Promise<boolean> => {
    for (let ms = 0; ms < maxMs; ms += 100) {
      if (done()) return true;
      now += 100;
      api.update();
    }
    return false;
  };
  return { api, events, until };
}
const rank = (n: number): number => RENOWN_RANKS.find((k) => k.rank === n)!.renown;

describe('D22 the pitcher through the GameAPI', () => {
  it('from rank 2: one perfect hold puts the table pitcher on the tray, one carry serves all three with the perfect tip each', async () => {
    const { api, events, until } = await open(rank(2));
    expect(await api.serveGuest(-1)).toBe(true);
    expect(await until(() => events.some((e) => e.t === 'pour_ready'))).toBe(true);
    expect(await api.pourHeld(POUR_FULL_MS)).toBe(true);
    const t = await api.getTavern();
    expect(t.tray).toEqual([1, 2, 3].map(() => ({ item: 'root_ale', pitcher: 40, perfect: true })));
    expect(t.trayMax).toBe(TRAY_MAX);
    expect(await api.carryHeld(-2)).toBe(true);
    expect(await until(() => [-1, -2, -3].every((id) => events.some((e) => e.t === 'served' && e.guestId === id)))).toBe(true);
    const after = await api.getTavern();
    expect(after.tray).toEqual([]);
    expect(after.guests.every((g) => g.phase === 'eat' && g.order!.coins === 10)).toBe(true); // 9 + the 1 perfect tip, per mug
    expect(events.some((e) => e.t === 'whole_round')).toBe(true);
  });

  it('before rank 2 the same table gets one mug per hold, and from rank 3 the view says the big tray', async () => {
    const a = await open(rank(2) - 1);
    expect(await a.api.serveGuest(-1)).toBe(true);
    expect(await a.until(() => a.events.some((e) => e.t === 'pour_ready'))).toBe(true);
    expect(await a.api.pourHeld(POUR_FULL_MS)).toBe(true);
    expect((await a.api.getTavern()).tray).toHaveLength(1);
    const b = await open(rank(3));
    expect((await b.api.getTavern()).trayMax).toBe(BIG_TRAY_MAX);
  });
});
