import { describe, expect, it } from 'vitest';
import { phoneFloorOf, phoneZoomCentre, TAVERN_PHONE_ZOOM } from './firstView3d.ts';

describe('T15B-5 the tavern frames its whole work line on a phone', () => {
  it('the tavern may sit further out than other rooms (bar, taps, barrel and stove together), never below a readable avatar', () => {
    expect(phoneFloorOf('shop')).toBe(TAVERN_PHONE_ZOOM);
    expect(phoneFloorOf('hotel')).toBeGreaterThan(TAVERN_PHONE_ZOOM);
    expect(TAVERN_PHONE_ZOOM).toBeGreaterThanOrEqual(0.55); // fix/first-view 18 Dec: 0.7 cut the barrel off at 412 wide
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
