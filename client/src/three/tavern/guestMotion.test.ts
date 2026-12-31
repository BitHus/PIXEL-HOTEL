import { Scene, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { guestLook, type Guest } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { GuestViews3d } from './guests3d.ts';

const guest: Guest = {
  id: -3, groupId: -3, kind: 'chatty', look: guestLook(3), x: 0, y: 0, facing: 'down', speed: 72,
  path: [], seat: null, seated: false, phase: 'to_seat', waitMs: 0, order: null,
  tolerance: 1, patienceMs: 90000, warned: false, talkInMs: 0, sipInMs: 0, reaction: null,
};

describe('guest motion', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('follows a new bend even with the same destination and point count', () => {
    const views = new GuestViews3d(new Scene());
    const end = { x: 72, y: 72 };
    views.sync([{ ...guest, path: [{ x: 72, y: 0 }, end] }]);
    views.sync([{ ...guest, path: [{ x: 0, y: 72 }, end] }]);
    views.update(0.1, 0.1);
    expect(views.spots()[0]!.x).toBe(0);
    expect(views.spots()[0]!.z).toBeGreaterThan(0);
  });

  it('finishes the detour before sitting even after repeated seat updates', () => {
    const views = new GuestViews3d(new Scene());
    const end = { x: 72, y: 72 };
    const walk = vi.spyOn(Character.prototype, 'walk');
    const sit = vi.spyOn(Character.prototype, 'sit');
    views.sync([{ ...guest, path: [{ x: 72, y: 0 }, end] }]);
    const seated = { ...guest, ...end, seated: true, phase: 'settle' as const };
    views.sync([seated]);
    views.sync([seated]);
    expect(walk.mock.calls.at(-1)![0]).toEqual([{ x: 0, y: 0 }, { x: 72, y: 0 }, end]);
    views.update(1, 1);
    views.update(1, 2);
    expect(sit).toHaveBeenCalledOnce();
  });

  it('clears the avatar offset on the first seated frame', () => {
    const views = new GuestViews3d(new Scene());
    views.sync([guest]);
    views.update(0.1, 0.1, guest);
    expect(views.markSpot(guest.id, new Vector3())!.x).toBeGreaterThan(0);
    views.sync([{ ...guest, seated: true, phase: 'settle' }]);
    views.update(0.01, 0.11, guest);
    expect(views.markSpot(guest.id, new Vector3())!.x).toBe(0);
  });

  it.each([['root_ale', 'drink'], ['potato_stew', 'eat']] as const)('animates %s only on a sip or bite', (item, action) => {
    const views = new GuestViews3d(new Scene());
    const gesture = vi.spyOn(Character.prototype, 'gesture');
    views.sync([{ ...guest, seated: true, phase: 'eat', order: { item, price: 9, coins: 9 } }]);
    views.update(0.01, 0);
    expect(gesture).not.toHaveBeenCalledWith(action);
    views.sip(guest.id);
    views.update(0.01, 0.01);
    expect(gesture).toHaveBeenLastCalledWith(action);
    views.update(0.01, 2);
    expect(gesture).toHaveBeenLastCalledWith(null);
    views.served(guest.id, false);
    views.sip(guest.id);
    views.update(0.01, 2.01);
    expect(gesture).toHaveBeenLastCalledWith('cheer');
  });
});
