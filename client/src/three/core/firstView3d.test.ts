import { describe, expect, it } from 'vitest';
import { createNewPlayer, HOTEL_LOBBY_ID, kitchenZone } from '@pixel-hotel/shared';
import { inKitchen, isOwnRoom, phoneFloorOf, phoneZoomCentre, SUITE_PHONE_ZOOM, TAVERN_FIT_ZOOM_MIN, TAVERN_PHONE_YAW, TAVERN_PHONE_ZOOM, tavernYaw } from './firstView3d.ts';

describe('T15B-5 the tavern frames its whole work line on a phone', () => {
  it('the tavern may sit further out than other rooms (bar, taps, barrel and stove together), never below a readable avatar', () => {
    expect(phoneFloorOf('shop')).toBe(TAVERN_FIT_ZOOM_MIN);
    expect(phoneFloorOf('hotel')).toBeGreaterThan(TAVERN_FIT_ZOOM_MIN);
    expect(TAVERN_FIT_ZOOM_MIN).toBeGreaterThanOrEqual(0.4); // T19-1: door, rug and bar end must fit at 360 wide; below 0.4 the avatar is too small
    expect(TAVERN_PHONE_ZOOM).toBeGreaterThan(TAVERN_FIT_ZOOM_MIN);
  });
});

describe('phone zoom-in centre', () => {
  const avatar = { x: 2, z: 9 };
  const work = (): { x: number; z: number } => ({ x: 6, z: 3 });
  it('TESTER 2 DEC #9: a room switch (back from the realm) centres the own avatar, never the work pieces', () => {
    expect(phoneZoomCentre(true, null, work, avatar)).toEqual(avatar);
    expect(phoneZoomCentre(true, { x: 1, z: 1 }, work, avatar)).toEqual(avatar);
  });
  it('the first view keeps its start focus, else the avatar + work box', () => {
    expect(phoneZoomCentre(false, { x: 1, z: 1 }, work, avatar)).toEqual({ x: 1, z: 1 });
    expect(phoneZoomCentre(false, null, work, avatar)).toEqual({ x: 6, z: 3 });
  });
});

describe('18E-4 an own hotel room frames the room on a phone', () => {
  it('the suite (not the lobby) gets its own lower floor, still above the tavern floor', () => {
    expect(isOwnRoom({ kind: 'hotel', id: 1 })).toBe(true);
    expect(isOwnRoom({ kind: 'hotel', id: HOTEL_LOBBY_ID })).toBe(false);
    expect(isOwnRoom({ kind: 'shop', id: 2 })).toBe(false);
    expect(SUITE_PHONE_ZOOM).toBeLessThan(phoneFloorOf('hotel'));
    expect(SUITE_PHONE_ZOOM).toBeGreaterThanOrEqual(TAVERN_PHONE_ZOOM);
  });
});

describe('SMOOTH 23 DEC: the tavern on a portrait phone stands more upright', () => {
  it('only there, and never against Snap to quarters', () => {
    expect(tavernYaw(360, 780, false)).toBe(TAVERN_PHONE_YAW);
    expect(tavernYaw(360, 780, true)).toBeNull();
    expect(tavernYaw(780, 360, false)).toBeNull();
    expect(tavernYaw(1280, 800, false)).toBeNull();
  });
});

describe('KITCHEN VIEW 1 JAN: what stays in view follows where you stand', () => {
  it('in the kitchen yes, in the hall and behind the bar no', () => {
    const s = createNewPlayer();
    const room = s.rooms.find((r) => r.id === s.tavern.roomId)!;
    const z = kitchenZone(room)!;
    expect(inKitchen(room, { x: z.x + z.w / 2, y: z.y + z.h / 2 })).toBe(true);
    const tap = s.items.find((i) => i.typeId === 'tap_stand')!;
    expect(inKitchen(room, tap)).toBe(false);
    expect(inKitchen(room, { x: room.w / 2, y: room.h - 40 })).toBe(false);
  });
});
