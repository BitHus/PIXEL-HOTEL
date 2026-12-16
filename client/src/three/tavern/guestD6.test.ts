import { describe, expect, it } from 'vitest';
import { createNewPlayer, GUEST_PATIENCE_MS, GUEST_PATIENCE_WARN_MS, guestLook, ODD_WARM_MS, type Guest } from '@pixel-hotel/shared';
import { memoryStorage } from '../../api/saveStorage.ts';
import { goodbyeGesture, idleGesture, postureNow } from './guests3d.ts';
import { NOTICE_KEY, setupGuestNotice3d } from './guestNotice3d.ts';
import { guestLook3dOf } from './regularLook3d.ts';

const waiting = (patienceMs: number): Guest => ({ phase: 'order', order: { item: 'root_ale' }, patienceMs }) as unknown as Guest;

describe('D6 tavern guests (3D side)', () => {
  it('unhappy guests shrug on exit unless motion is reduced, other guests keep their wave', () => {
    const leaving: Guest = { ...waiting(0), phase: 'leave' };
    expect(goodbyeGesture(leaving, 'eat', false)).toBe('wave');
    expect(goodbyeGesture(leaving, 'bar_drink', true)).toBe('wave');
    for (const previous of ['no_seat', 'no_menu'] as const) {
      expect(goodbyeGesture(leaving, previous, false)).toBe('shrug');
      expect(goodbyeGesture(leaving, previous, true)).toBeNull();
    }
    for (const guest of [{ ...leaving, warned: true }, { ...leaving, reaction: 'frown' as const }, { ...leaving, reaction: 'shrug' as const }]) {
      expect(goodbyeGesture(guest, 'eat', false)).toBe('shrug');
      expect(goodbyeGesture(guest, 'eat', true)).toBeNull();
    }
  });

  it('the posture counts patience down between game updates only while the game does', () => {
    const g = waiting(GUEST_PATIENCE_MS);
    expect(postureNow(g, 0, true)).toBe('calm');
    expect(postureNow(g, (GUEST_PATIENCE_MS - GUEST_PATIENCE_WARN_MS) / 1000, true)).toBe('call');
    expect(postureNow(g, (GUEST_PATIENCE_MS - GUEST_PATIENCE_WARN_MS) / 1000, false)).toBe('calm');
  });

  it('the call wins, then the gag, then the finger drum', () => {
    expect(idleGesture('call', 'knit', true, 5, 'order')).toBe('call');
    expect(idleGesture('fidget', 'knit', true, 5, 'order')).toBe('knit');
    expect(idleGesture('fidget', null, true, 5, 'order')).toBe('drum');
    expect(idleGesture('calm', null, true, 5, 'order')).toBeNull();
    // The wet fisher warms up at the door and for a while after sitting down, then waits like anyone.
    expect(idleGesture(null, 'warm', false, null, 'enter')).toBe('warm');
    expect(idleGesture('calm', 'warm', true, ODD_WARM_MS / 1000 - 1, 'order')).toBe('warm');
    expect(idleGesture('fidget', 'warm', true, ODD_WARM_MS / 1000 + 1, 'order')).toBe('drum');
    // The knight's gag is the helmet on the table (a prop), not a pose.
    expect(idleGesture('calm', 'helmet', true, 5, 'order')).toBeNull();
  });

  it('odd guests wear their own pieces; the knight no hat (the helmet is carried)', () => {
    const base = { look: guestLook(9), regular: undefined };
    expect(guestLook3dOf({ ...base, odd: 'wet_fisher' }).hat).toBe('fisher_hat');
    expect(guestLook3dOf({ ...base, odd: 'helmed_knight' }).hat).toBeFalsy();
    expect(guestLook3dOf({ ...base, odd: 'knitting_gran' }).hat).toBe('hood_coif');
    expect(guestLook3dOf({ ...base, odd: 'tipsy_bard' })).toEqual(guestLook3dOf(base));
  });

  it('first run: what stands now is seen (no flood); a new piece is said once', () => {
    const s = createNewPlayer();
    const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
    const storage = memoryStorage();
    let items = s.items;
    const said: string[] = [];
    const table = items.find((i) => i.roomId === room.id && i.typeId.includes('table'))!;
    const guests = [{ id: -1, x: table.x, y: table.y, phase: 'eat', path: [] } as unknown as Guest];
    const n = setupGuestNotice3d({ storage, room: () => room, items: () => items, guests: () => guests, here: () => true, turn: () => {}, said: (t) => said.push(t) });
    n.tick(0);
    n.tick(60_000);
    expect(said).toEqual([]);
    const top = Number(storage.get(NOTICE_KEY));
    items = [...items, { ...table, uid: top + 1 }];
    n.tick(120_000);
    n.tick(240_000);
    expect(said).toHaveLength(1);
    expect(Number(storage.get(NOTICE_KEY))).toBe(top + 1);
  });
});
