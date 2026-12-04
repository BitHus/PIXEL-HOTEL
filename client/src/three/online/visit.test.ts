// ONLINE S2 CLIENT, the pure parts: which live space a visited / own suite is, the quiet errors, the refusal texts.
import { VISIT_ROOM_ID } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { liveSpaceForRoom, onlineErrorText, quietInRoom, visitErrorText } from './onlineSpace.ts';
import { doorErrorText } from './visitPanel3d.ts';

describe('S2 live space of a suite', () => {
  it('a visited suite is room:<host key>, never while away or without a key', () => {
    expect(liveSpaceForRoom(VISIT_ROOM_ID, false, { visitKey: 'bee pub', ownKey: 'ann', ownSuite: false })).toBe('room:bee pub');
    expect(liveSpaceForRoom(VISIT_ROOM_ID, true, { visitKey: 'bee pub', ownKey: null, ownSuite: false })).toBeNull();
    expect(liveSpaceForRoom(VISIT_ROOM_ID, false, { visitKey: null, ownKey: 'ann', ownSuite: false })).toBeNull();
    expect(liveSpaceForRoom(VISIT_ROOM_ID, false)).toBeNull();
  });
  it('the host in the own suite joins the own room; the tavern, farm and other own rooms never', () => {
    expect(liveSpaceForRoom(3, false, { visitKey: null, ownKey: 'ann pub', ownSuite: true })).toBe('room:ann pub');
    expect(liveSpaceForRoom(3, false, { visitKey: null, ownKey: 'ann pub', ownSuite: false })).toBeNull();
    expect(liveSpaceForRoom(3, false, { visitKey: null, ownKey: null, ownSuite: true })).toBeNull();
    expect(liveSpaceForRoom(-2, false, { visitKey: null, ownKey: 'ann pub', ownSuite: true })).toBeNull(); // a hotel landing is not the suite
  });
  it('a key that is not a room key gives nothing', () => {
    expect(liveSpaceForRoom(VISIT_ROOM_ID, false, { visitKey: 'Bad!', ownKey: null, ownSuite: false })).toBeNull();
  });
});

describe('S2 texts', () => {
  it('unknown, closed and blocked read the same', () => {
    expect(visitErrorText('no_room')).toBe('No room by that name');
    expect(visitErrorText('not_found')).toBe('No room by that name');
    expect(visitErrorText('network')).not.toBe('No room by that name');
  });
  it('door closed while inside has its own line; path refusals are quiet in a room', () => {
    expect(onlineErrorText('door_closed')).toMatch(/door/);
    expect(quietInRoom('bad_path')).toBe(true);
    expect(quietInRoom('space_full')).toBe(false);
  });
  it('a door change without a cloud save asks for one', () => expect(doorErrorText('no_save')).toMatch(/cloud/));
});
