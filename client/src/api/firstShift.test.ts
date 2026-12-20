import { expect, it } from 'vitest';
import {
  bonusGuideV2, GEMS_GAIN_ID, GUIDE_V2_NEW, seededRng, SHOP_TICK_MS, tickGuideV2, type TavernClientEvent,
} from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

it('banks guide gifts at handover and the first table bill only after dining, while the next order remains playable', async () => {
  let now = 1_000_000;
  const { api } = LocalGameAPI.open(memoryStorage(), () => now, seededRng(7));
  api.barGuests = false;
  await api.enterRoom((await api.getPlayer()).shopRoomId);
  const events: TavernClientEvent[] = [];
  api.onTavern(e => events.push(e));
  const until = (ready: () => boolean) => {
    const deadline = now + 120_000;
    while (!ready() && now < deadline) {
      now += SHOP_TICK_MS;
      api.update();
    }
    expect(ready()).toBe(true);
  };
  const waiting = () => api.state.tavern.guests.find(g => g.phase === 'order');
  until(() => !!waiting());
  const first = waiting()!.id;
  const before = (await api.getPlayer()).wallet.gems;
  expect(await api.serveGuest(first)).toBe(true);
  until(() => events.some(e => e.t === 'pour_ready' && e.guestId === first));
  expect(await api.pourHeld(800)).toBe(true);
  expect(await api.carryHeld(first)).toBe(true);
  until(() => events.some(e => e.t === 'served' && e.guestId === first));
  const deliveredAt = now;
  expect(api.state.tavern.guests.find(g => g.id === first)?.phase).toBe('eat');
  expect((await api.getPlayer()).wallet.gems).toBe(before);
  expect(events.some(e => e.t === 'collected')).toBe(false);

  // The guide lives in the 3D client. Apply its two distinct events in progress3d's order.
  const guide = tickGuideV2(tickGuideV2(GUIDE_V2_NEW, 'walk').state, 'view_turned').state;
  const traveller = bonusGuideV2(guide, 'traveller_served');
  const pour = tickGuideV2(traveller.state, 'guest_served');
  expect([traveller.gems, pour.gems]).toEqual([10, 10]);
  await api.grantGuide(traveller.gems);
  await api.grantGuide(pour.gems);
  const afterGuide = (await api.getPlayer()).wallet.gems;
  expect(afterGuide).toBe(before + traveller.gems + pour.gems);

  until(() => events.some(e => e.t === 'collected'));
  expect(now).toBeGreaterThan(deliveredAt);
  const bill = events.find(e => e.t === 'collected')!;
  const finished = events.find(e => e.t === 'coins')!;
  expect(finished.guestId).toBe(first);
  expect(finished.mess.id).toBe(bill.messId);
  expect(bill.spot).toEqual({ x: finished.mess.x, y: finished.mess.y });
  expect(events.indexOf(finished)).toBeLessThan(events.indexOf(bill));
  const paid = bill.gains.find(g => g.itemId === GEMS_GAIN_ID)!.count;
  expect(paid).toBe(bill.coins + finished.mess.gems);
  expect(paid).toBeGreaterThan(0);
  expect((await api.getPlayer()).wallet.gems).toBe(afterGuide + paid);
  expect(events.some(e => e.t === 'cleared' && e.messId === bill.messId)).toBe(true);
  until(() => !!waiting());
  const next = waiting()!.id;
  expect(next).not.toBe(first);
  expect(events.some(e => e.t === 'order' && e.guestId === next)).toBe(true);
  expect(await api.serveGuest(next)).toBe(true);
  until(() => events.some(e => e.t === 'pour_ready' && e.guestId === next));
  expect(events.filter(e => e.t === 'collected')).toHaveLength(1);
  expect(bonusGuideV2(pour.state, 'traveller_served').gems).toBe(0);
  expect(tickGuideV2(pour.state, 'guest_served').gems).toBe(0);
});
