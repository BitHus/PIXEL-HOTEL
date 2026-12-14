import { describe, expect, it } from 'vitest';
import { START_LOOK } from '../config.ts';
import { backoffJitterMs, backoffMs, ghostStage, LIVE_BACKOFF_MIN_MS, LIVE_GHOST_FADE_MS, LIVE_GHOST_GONE_MS, LIVE_MSG_MAX_BYTES, parseClientMessage, parseLook, parseSpaceId, positionOnPath, takeToken } from './live.ts';
import { liveSeat, liveSitWalk, liveSpaceDef, liveWalk } from './liveSpace.ts';

const look = { ...START_LOOK };

describe('live protocol validators', () => {
  it('space ids: square, hotel, room:<public name key>; nothing else', () => {
    expect(parseSpaceId('square')).toBe('square');
    expect(parseSpaceId('hotel')).toBe('hotel');
    expect(parseSpaceId('room:tilda 2')).toBe('room:tilda 2');
    expect(parseSpaceId('room:')).toBeNull();
    expect(parseSpaceId('room:Tilda')).toBeNull();
    expect(parseSpaceId('room:../x')).toBeNull();
    expect(parseSpaceId('tavern')).toBeNull();
    expect(parseSpaceId(3)).toBeNull();
  });
  it('looks: known clothing of the right slot and palette colours only; extra keys dropped', () => {
    expect(parseLook({ ...look, evil: '<script>' })).toEqual(look);
    expect(parseLook({ ...look, top: 'no_such_top' })).toBeNull();
    expect(parseLook({ ...look, top: look.bottoms })).toBeNull();
    expect(parseLook({ ...look, skin: 999 })).toBeNull();
    expect(parseLook({ ...look, skin: 1.5 })).toBeNull();
    expect(parseLook({ ...look, hat: '' })).toEqual(look);
    expect(parseLook({ ...look, hat: 'tunic' })).toBeNull();
    expect(parseLook(null)).toBeNull();
  });
  it('one validator per t', () => {
    expect(parseClientMessage(JSON.stringify({ t: 'auth', token: 'abc', v: 1 }))).toEqual({ t: 'auth', token: 'abc', v: 1 });
    expect(parseClientMessage(JSON.stringify({ t: 'auth', token: '', v: 1 }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'join', space: 'hotel', look }))).toEqual({ t: 'join', space: 'hotel', look });
    expect(parseClientMessage(JSON.stringify({ t: 'join', space: 'mine', look }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'walk', x: 10, y: 20, extra: 1 }))).toEqual({ t: 'walk', x: 10, y: 20 });
    expect(parseClientMessage(JSON.stringify({ t: 'walk', x: -1, y: 20 }))).toBeNull();
    expect(parseClientMessage('{"t":"walk","x":1e400,"y":2}')).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'sit', uid: -1001, index: 0 }))).toEqual({ t: 'sit', uid: -1001, index: 0 });
    expect(parseClientMessage(JSON.stringify({ t: 'sit', uid: 1.5, index: 0 }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'emote', id: 'wave' }))).toEqual({ t: 'emote', id: 'wave' });
    expect(parseClientMessage(JSON.stringify({ t: 'emote', id: 'rude' }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'ping' }))).toEqual({ t: 'ping' });
    expect(parseClientMessage(JSON.stringify({ t: 'chat', text: 'hi' }))).toEqual({ t: 'chat', text: 'hi' }); // S3 (liveChat.test.ts)
    expect(parseClientMessage(JSON.stringify({ t: 'shout', text: 'hi' }))).toBeNull();
    expect(parseClientMessage('not json')).toBeNull();
    expect(parseClientMessage('[1,2]')).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'ping', pad: 'x'.repeat(LIVE_MSG_MAX_BYTES) }))).toBeNull();
  });
});

describe('token bucket and backoff', () => {
  it('10 per second: the 11th in the same instant is refused, a tenth of a second later one more passes', () => {
    let b = { tokens: 10, at: 0 };
    let passed = 0;
    for (let i = 0; i < 11; i++) {
      const r = takeToken(b, 0);
      b = r.bucket;
      if (r.ok) passed++;
    }
    expect(passed).toBe(10);
    expect(takeToken(b, 100).ok).toBe(true);
  });
  it('reconnect waits 1, 2, 5, 10, 30 s, then 30 s', () => {
    expect([0, 1, 2, 3, 4, 9].map(backoffMs)).toEqual([1000, 2000, 5000, 10000, 30000, 30000]);
  });
  it('O3 full jitter: always between the floor and the step wait, spread by r', () => {
    expect(backoffJitterMs(0, 0)).toBe(LIVE_BACKOFF_MIN_MS);
    expect(backoffJitterMs(0, 0.5)).toBe(500);
    expect(backoffJitterMs(4, 0.5)).toBe(15_000);
    expect(backoffJitterMs(2, Number.NaN)).toBe(5_000);
    for (let tries = 0; tries < 8; tries++) {
      for (const r of [0, 0.01, 0.3, 0.77, 0.9999, 1, -1, 2]) {
        const w = backoffJitterMs(tries, r);
        expect(w).toBeGreaterThanOrEqual(LIVE_BACKOFF_MIN_MS);
        expect(w).toBeLessThanOrEqual(backoffMs(tries));
      }
    }
  });
  it('O3 ghosts: live, see-through after 5 s, gone after 20 s; connected = live', () => {
    expect(ghostStage(null, 99_999)).toBe('live');
    expect(ghostStage(1000, 1000 + LIVE_GHOST_FADE_MS - 1)).toBe('live');
    expect(ghostStage(1000, 1000 + LIVE_GHOST_FADE_MS)).toBe('faded');
    expect(ghostStage(1000, 1000 + LIVE_GHOST_GONE_MS - 1)).toBe('faded');
    expect(ghostStage(1000, 1000 + LIVE_GHOST_GONE_MS)).toBe('gone');
  });
});

describe('path playback', () => {
  const path = [{ x: 0, y: 0 }, { x: 128, y: 0 }, { x: 128, y: 64 }];
  it('128 px/s along the segments; before the start = start, after the end = end', () => {
    expect(positionOnPath(path, 1000, 500)).toEqual({ x: 0, y: 0 });
    expect(positionOnPath(path, 1000, 1500)).toEqual({ x: 64, y: 0 });
    expect(positionOnPath(path, 1000, 2250)).toEqual({ x: 128, y: 32 });
    expect(positionOnPath(path, 1000, 9000)).toEqual({ x: 128, y: 64 });
    expect(positionOnPath([{ x: 5, y: 6 }], 0, 100)).toEqual({ x: 5, y: 6 });
  });
});

describe('live spaces (one generic core for the square and the hotel)', () => {
  for (const id of ['square', 'hotel'] as const) {
    it(`${id}: a walk from the arrival starts there and stays on the map; off the map is refused`, () => {
      const def = liveSpaceDef(id)!;
      expect(def).not.toBeNull();
      expect(liveSpaceDef(id)).toBe(def);
      const to = { x: def.arrival.x, y: def.arrival.y - 64 };
      const p = liveWalk(def, def.arrival, to)!;
      expect(p[0]).toEqual(def.arrival);
      expect(p.length).toBeGreaterThanOrEqual(2);
      expect(liveWalk(def, def.arrival, { x: def.room.w + 10, y: 10 })).toBeNull();
    });
  }
  it('rooms are made by the caller (S2): liveSpaceDef answers null', () => {
    expect(liveSpaceDef('room:tilda')).toBeNull();
  });
  it('hotel: a seat is reachable from the door and the walk ends on the seat spot', () => {
    const def = liveSpaceDef('hotel')!;
    const seated = def.items.find((i) => def.lookup(i.typeId).seats.length > 0)!;
    expect(seated).toBeDefined();
    const w = liveSitWalk(def, def.arrival, seated.uid, 0)!;
    expect(w).not.toBeNull();
    const spot = liveSeat(def, seated.uid, 0)!;
    expect(w.path[w.path.length - 1]).toEqual({ x: spot.x, y: spot.y });
    expect(liveSeat(def, seated.uid, 99)).toBeNull();
    expect(liveSeat(def, 123456, 0)).toBeNull();
  });
});
