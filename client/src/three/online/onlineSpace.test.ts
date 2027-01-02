import * as THREE from 'three';
import { BUILD_CELL, createRoom, HOTEL_LOBBY_ID, liveRoomSpace, liveSpaceDef, seatSpots, SQUARE_ROOM_ID, START_LOOK, VISIT_ROOM_ID, type LiveSpaceDef } from '@pixel-hotel/shared';
import { BLOCK_H } from '../blocks/blockLayout.ts';
import { describe, expect, it } from 'vitest';
import {
  emoteIdFromLabel, liveSpaceForRoom, onlineErrorText, onlineGate, onlineStatusText, onlineTileLabel, pickDrawn, refusalAction, REMOTE_SNAP_PX, remoteMove, seatUidAt, WALK_SEND_GAP_MS, WalkThrottle,
} from './onlineSpace.ts';
import type { RemoteAvatar } from './presence.ts';
import { RemoteAvatars3d } from './remoteAvatars3d.ts';

const look = { ...START_LOOK };
it('ends only a denied visit, leaving own rooms and temporary retries alone', () => {
  expect(refusalAction('room:bee', 'bee', { code: 'no_space' })).toBe('leave');
  expect(refusalAction('room:bee', 'bee', { code: 'no_space', joinThrottled: true })).toBeNull();
  expect(refusalAction('room:bee', 'bee', { code: 'space_full' })).toBeNull();
  expect(refusalAction('room:bee', null, { code: 'no_space' })).toBeNull();
  expect(refusalAction('room:bee', 'cat', { code: 'no_space' })).toBeNull();
  expect(refusalAction('room:bee', 'cat', { code: 'door_closed' })).toBeNull();
  expect(refusalAction('room:cat', 'cat', { code: 'door_closed' })).toBe('leave');
});
it('stands up for refused live seats without undoing a newer local layout or a different visit', () => {
  expect(refusalAction('park', null, { code: 'seat_taken' })).toBe('stand');
  expect(refusalAction('park', null, { code: 'no_seat' })).toBe('stand');
  expect(refusalAction('park', null, { code: 'bad_path' })).toBeNull();
  expect(refusalAction('hotel', null, { code: 'seat_taken' })).toBe('stand');
  expect(refusalAction('room:bee', 'bee', { code: 'seat_taken' })).toBe('stand');
  expect(refusalAction('room:bee', 'cat', { code: 'seat_taken' })).toBeNull();
  expect(refusalAction('room:bee', null, { code: 'no_seat' })).toBeNull();
  expect(refusalAction(null, null, { code: 'no_seat' })).toBeNull();
});
const av = (sid: number, x: number, y: number, more: Partial<RemoteAvatar> = {}): RemoteAvatar => ({
  sid, name: `P${sid}`, look, x, y, facing: 'down', walking: false, seated: false, seat: null, emote: null, self: false, ...more,
});

describe('online space of the room shown', () => {
  it('square and hotel lobby only; never away (realm, runs) or in own rooms', () => {
    expect(liveSpaceForRoom(SQUARE_ROOM_ID, false)).toBe('square');
    expect(liveSpaceForRoom(HOTEL_LOBBY_ID, false)).toBe('hotel');
    expect(liveSpaceForRoom(SQUARE_ROOM_ID, true)).toBeNull();
    expect(liveSpaceForRoom(1, false)).toBeNull();
    expect(liveSpaceForRoom(-2, false)).toBeNull(); // a landing
  });
});

describe('emote from the wheel line', () => {
  it('maps every label back to its id, other text to null', () => {
    expect(emoteIdFromLabel('Hip sway')).toBe('dance');
    expect(emoteIdFromLabel('Blow kiss')).toBe('kiss');
    expect(emoteIdFromLabel('hello there')).toBeNull();
  });
});

describe('walk throttle', () => {
  it('latest wins, at most one per gap, the same target is not sent twice', () => {
    const w = new WalkThrottle();
    w.push({ x: 10, y: 10 });
    w.push({ x: 20, y: 20 });
    expect(w.tick(0)).toEqual({ x: 20, y: 20 });
    w.push({ x: 40, y: 40 });
    expect(w.tick(WALK_SEND_GAP_MS - 1)).toBeNull();
    expect(w.tick(WALK_SEND_GAP_MS)).toEqual({ x: 40, y: 40 });
    w.push({ x: 41, y: 40 });
    expect(w.tick(10_000)).toBeNull();
    expect(w.tick(20_000)).toBeNull();
  });
  it('never more than 5 a second under a stream of targets (server cap 10)', () => {
    const w = new WalkThrottle();
    let sent = 0;
    for (let t = 0; t < 1000; t += 16) {
      w.push({ x: t, y: 0 });
      if (w.tick(t)) sent++;
    }
    expect(sent).toBeLessThanOrEqual(5);
  });
  it('reset forgets the last target', () => {
    const w = new WalkThrottle();
    w.push({ x: 5, y: 5 });
    w.tick(0);
    w.reset();
    w.push({ x: 5, y: 5 });
    expect(w.tick(1)).toEqual({ x: 5, y: 5 });
  });
});

describe('who is drawn', () => {
  it('skips self, nearest first, capped', () => {
    const list = [av(1, 100, 0), av(2, 10, 0), av(3, 0, 0, { self: true }), av(4, 50, 0)];
    expect(pickDrawn(list, { x: 0, y: 0 }, 2).map((a) => a.sid)).toEqual([2, 4]);
    expect(pickDrawn(list, { x: 0, y: 0 }, 0)).toEqual([]);
  });
  it('remote figure walks after its server position, snaps on a big jump', () => {
    expect(remoteMove({ x: 0, y: 0 }, { x: 0, y: 0.2 })).toBe('stay');
    expect(remoteMove({ x: 0, y: 0 }, { x: 30, y: 0 })).toBe('walk');
    expect(remoteMove({ x: 0, y: 0 }, { x: REMOTE_SNAP_PX + 1, y: 0 })).toBe('snap');
  });
});

describe('seat uid of a sit spot', () => {
  it('finds the piece of a seat spot in a live space, null for a spot on nothing', () => {
    const def = liveSpaceDef('square') as LiveSpaceDef;
    let found = false;
    for (const item of def.items) {
      const spots = seatSpots(item, def.lookup(item.typeId));
      if (spots.length === 0) continue;
      expect(seatUidAt(def, spots[0]!)).toBe(item.uid);
      found = true;
      break;
    }
    expect(found).toBe(true);
    expect(seatUidAt(def, { x: -50, y: -50, index: 0 })).toBeNull();
    expect(seatUidAt(def, { x: 0, y: 0 })).toBeNull();
  });
});

describe('tile texts', () => {
  it('refusals say what to do, no test words', () => {
    expect(onlineErrorText('no_public_name')).toMatch(/public name/);
    expect(onlineErrorText('replaced')).toMatch(/another tab/);
    for (const c of ['not_tester', 'no_public_name', 'space_closed', 'guest_not_allowed'] as const) expect(onlineErrorText(c)).not.toMatch(/test/i);
    expect(onlineTileLabel('signed_out')).toBe('Go online');
    expect(onlineTileLabel('guest')).toBe('Go online');
    expect(onlineTileLabel('ready')).toBe('Online');
  });
  it('the gate: no session = solo, a final refusal holds only that session', () => {
    expect(onlineGate({ token: null, guest: false, heldFor: null })).toBe('signed_out');
    expect(onlineGate({ token: 't', guest: true, heldFor: null })).toBe('guest');
    expect(onlineGate({ token: 't', guest: false, heldFor: 't' })).toBe('held');
    expect(onlineGate({ token: 't2', guest: false, heldFor: 't' })).toBe('ready');
    expect(onlineGate({ token: 't', guest: false, heldFor: null })).toBe('ready');
  });
  it('the card status line', () => {
    expect(onlineStatusText('signed_out', 'off', null, null, false)).toMatch(/on your own/);
    expect(onlineStatusText('ready', 'off', null, null, false)).toMatch(/public name/);
    expect(onlineStatusText('ready', 'off', 'Ann', null, false)).toMatch(/castle square/);
    expect(onlineStatusText('ready', 'off', 'Ann', null, false)).not.toMatch(/park/);
    expect(onlineStatusText('ready', 'off', 'Ann', null, false, true)).toMatch(/town park/);
    expect(onlineStatusText('ready', 'open', 'Ann', null, true)).toMatch(/can see you/);
    expect(onlineStatusText('held', 'stopped', 'Ann', 'replaced', true)).toMatch(/another tab/);
  });
});

describe('remote avatars (three.js scene, no renderer)', () => {
  it('places other players on suite stairs and resets pooled figures on the floor', () => {
    const scene = new THREE.Scene();
    const r = new RemoteAvatars3d(scene);
    const room = createRoom(VISIT_ROOM_ID, 'hotel', 1, 1);
    room.blocks['2,2'] = [{ id: 'plank_stairs', facing: 1, hits: 0, hitAt: 0 }];
    const own = { x: BUILD_CELL, y: BUILD_CELL };
    const def = liveRoomSpace('room:ann', room, [], own);
    const x = 2.75 * BUILD_CELL, y = 2.5 * BUILD_CELL;
    r.update([av(1, x, y)], own, 1, def, 0);
    expect(scene.children[0]!.position.y).toBeCloseTo(0.75 * BLOCK_H);
    const head = r.headOf(1)!.y;
    r.update([av(2, own.x, own.y)], own, 1, def, 16);
    expect(scene.children[0]!.position.y).toBe(0);
    expect(r.headOf(2)!.y).toBeLessThan(head);
  });

  it('draws others only, pools figures, follows positions and seats', () => {
    const scene = new THREE.Scene();
    const r = new RemoteAvatars3d(scene);
    r.update([av(1, 64, 64), av(2, 96, 64), av(9, 0, 0, { self: true })], { x: 0, y: 0 }, 25, null, 0);
    expect(r.drawn).toBe(2);
    const before = scene.children.length;
    // P2 leaves, P3 comes: the figure is reused (no growth of the scene).
    r.update([av(1, 64, 64), av(3, 128, 64)], { x: 0, y: 0 }, 25, null, 16);
    expect(r.drawn).toBe(2);
    expect(scene.children.length).toBe(before);
    // A walk target: the figure moves toward it over frames, never past it.
    for (let t = 32; t < 2000; t += 16) r.update([av(1, 128, 64), av(3, 128, 64)], { x: 0, y: 0 }, 25, null, t);
    const plates: { id: string; head: { x: number; z: number } }[] = [];
    r.plateSource(0, plates as never);
    const p1 = plates.find((p) => p.id === 'player:1')!;
    expect(p1.head.x).toBeCloseTo(4, 1);
    // Cap 1: only the nearest stays.
    r.update([av(1, 128, 64), av(3, 500, 500)], { x: 128, y: 64 }, 1, null, 2100);
    expect(r.drawn).toBe(1);
    r.clear();
    expect(r.drawn).toBe(0);
  });
});
