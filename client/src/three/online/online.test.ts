import { parseClientMessage, START_LOOK, type LiveServerMessage } from '@pixel-hotel/shared';
import { describe, expect, it, vi } from 'vitest';
import { LiveSocket, type SocketLike } from './liveSocket.ts';
import { onlineConfig } from './onlineConfig.ts';
import { PresenceStore } from './presence.ts';

const look = { ...START_LOOK };

describe('online config (part of every cloud build, owner 7 Dec late)', () => {
  it('on with the cloud flags, off without them or with VITE_ONLINE=0; wss for https', () => {
    expect(onlineConfig({})).toBeNull();
    expect(onlineConfig({ VITE_CLOUD_SAVE: '1' })).toBeNull();
    expect(onlineConfig({ VITE_CLOUD_SAVE: '1', VITE_SERVER_URL: 'https://server.pocketbarrel.com/' })).toEqual({
      baseUrl: 'https://server.pocketbarrel.com',
      wsUrl: 'wss://server.pocketbarrel.com/ws',
    });
    expect(onlineConfig({ VITE_ONLINE: '0', VITE_CLOUD_SAVE: '1', VITE_SERVER_URL: 'https://server.pocketbarrel.com' })).toBeNull();
    expect(onlineConfig({ VITE_CLOUD_SAVE: '1', VITE_SERVER_URL: 'http://localhost:8080' })?.wsUrl).toBe('ws://localhost:8080/ws');
  });
});

class FakeSocket implements SocketLike {
  readyState = 0;
  sent: unknown[] = [];
  onopen: (() => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  send(text: string): void {
    this.sent.push(JSON.parse(text));
  }
  close(): void {
    this.readyState = 3;
    this.onclose?.({ code: 1000 });
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.();
  }
  server(m: LiveServerMessage): void {
    this.onmessage?.({ data: JSON.stringify(m) });
  }
  drop(): void {
    this.readyState = 3;
    this.onclose?.({ code: 1006 });
  }
}

function rig(token: string | null = 'tok') {
  const sockets: FakeSocket[] = [];
  const timers: { fn: () => void; ms: number; id: number }[] = [];
  let id = 0;
  const muteUnconfirmed = vi.fn();
  const live = new LiveSocket({
    muteUnconfirmed,
    url: 'wss://x/ws',
    token: () => token,
    makeSocket: () => {
      const s = new FakeSocket();
      sockets.push(s);
      return s;
    },
    setTimer: (fn, ms) => {
      timers.push({ fn, ms, id: ++id });
      return id;
    },
    clearTimer: (i) => {
      const k = timers.findIndex((t) => t.id === i);
      if (k >= 0) timers.splice(k, 1);
    },
  });
  const fire = (ms: number): void => {
    const t = timers.find((x) => x.ms === ms);
    if (!t) throw new Error(`no timer ${ms}: ${timers.map((x) => x.ms)}`);
    timers.splice(timers.indexOf(t), 1);
    t.fn();
  };
  return { live, sockets, timers, fire, muteUnconfirmed };
}

describe('LiveSocket', () => {
  it('signed out: never connects', () => {
    const r = rig(null);
    r.live.start();
    expect(r.sockets).toHaveLength(0);
    expect(r.live.status).toBe('off');
  });
  it('auth first, join after hello, ping every 25 s, nothing before hello', () => {
    const r = rig();
    r.live.join('hotel', look);
    const s = r.sockets[0]!;
    r.live.walk(1, 2);
    s.open();
    expect(s.sent).toEqual([{ t: 'auth', token: 'tok', v: 1 }]);
    s.server({ t: 'hello', you: 7, v: 1 });
    expect(r.live.status).toBe('open');
    expect(s.sent[1]).toEqual({ t: 'join', space: 'hotel', look });
    r.live.walk(10.04, 20);
    expect(s.sent[2]).toEqual({ t: 'walk', x: 10, y: 20 });
    r.fire(25_000);
    expect(s.sent[3]).toEqual({ t: 'ping' });
  });
  it('sends the real outfit, now and after a reconnect; only bare linen goes as the start clothes (the server takes no empty slot)', () => {
    const r = rig();
    const worn = { ...look, hat: 'last_table_cap', top: 'last_table_waistcoat', bottoms: '', hand: 'lute', back: 'peddler_pack' };
    const joined = { t: 'join', space: 'square', look: { ...worn, bottoms: 'trousers' } };
    r.live.join('square', worn);
    for (const i of [0, 1]) {
      const sock = r.sockets[i]!;
      sock.open();
      sock.server({ t: 'hello', you: i + 1, v: 1 });
      expect(sock.sent[1]).toEqual(joined);
      expect(parseClientMessage(JSON.stringify(sock.sent[1]))).toEqual(joined);
      if (i === 0) {
        sock.drop();
        r.fire(1_000);
      }
    }
  });

  it('a drop reconnects after 1, 2, 5 s and joins the same space again', () => {
    const r = rig();
    r.live.join('square', look);
    r.sockets[0]!.open();
    r.sockets[0]!.server({ t: 'hello', you: 1, v: 1 });
    r.sockets[0]!.drop();
    expect(r.live.status).toBe('waiting');
    r.fire(1_000);
    r.sockets[1]!.drop();
    r.fire(2_000);
    const s = r.sockets[2]!;
    s.open();
    s.server({ t: 'hello', you: 9, v: 1 });
    expect(s.sent).toEqual([{ t: 'auth', token: 'tok', v: 1 }, { t: 'join', space: 'square', look }]);
    s.drop();
    expect(r.timers.some((t) => t.ms === 1_000)).toBe(true); // a good hello resets the backoff
  });
  it('a final refusal (not_tester) stops the reconnects; stop() closes for good', () => {
    const r = rig();
    r.live.start();
    r.sockets[0]!.open();
    r.sockets[0]!.server({ t: 'error', code: 'not_tester' });
    r.sockets[0]!.drop();
    expect(r.live.status).toBe('stopped');
    expect(r.live.lastError).toBe('not_tester');
    expect(r.timers).toHaveLength(0);
    const r2 = rig();
    r2.live.start();
    r2.live.stop();
    expect(r2.timers).toHaveLength(0);
    expect(r2.live.status).toBe('stopped');
  });
  it('O3 nudge (back on screen / browser online): a waiting socket reconnects NOW and its wait goes back to the first step', () => {
    const r = rig();
    r.live.join('square', look);
    r.sockets[0]!.open();
    r.sockets[0]!.server({ t: 'hello', you: 1, v: 1 });
    r.sockets[0]!.drop();
    r.fire(1_000);
    r.sockets[1]!.drop(); // second wait = 2 s
    expect(r.timers.some((t) => t.ms === 2_000)).toBe(true);
    r.live.nudge();
    expect(r.sockets).toHaveLength(3); // a new socket at once
    expect(r.timers.some((t) => t.ms === 2_000)).toBe(false); // the old wait is gone
    r.sockets[2]!.drop();
    expect(r.timers.some((t) => t.ms === 1_000)).toBe(true); // back to the first step
  });
  it('O3 nudge leaves an open socket open (one ping) and a stopped one stopped', () => {
    const r = rig();
    r.live.join('square', look);
    const s = r.sockets[0]!;
    s.open();
    s.server({ t: 'hello', you: 1, v: 1 });
    r.live.nudge();
    expect(r.sockets).toHaveLength(1);
    expect(s.sent.at(-1)).toEqual({ t: 'ping' });
    r.live.stop();
    r.live.nudge();
    expect(r.sockets).toHaveLength(1);
    expect(r.live.status).toBe('stopped');
  });
  it('O3 full jitter: with a random source the waits spread under the step wait', () => {
    const waits: number[] = [];
    let k = 0;
    const rolls = [0.5, 0.1];
    const live = new LiveSocket({
      url: 'wss://x/ws',
      token: () => 'tok',
      makeSocket: () => sock,
      setTimer: (_fn, ms) => (waits.push(ms), 1),
      clearTimer: () => {},
      random: () => rolls[k++]!,
    });
    const sock = new FakeSocket();
    live.start();
    sock.drop();
    expect(waits.at(-1)).toBe(500); // 0.5 x 1 s
  });
});

describe('27 DEC bug hunt: the connection', () => {
  const online = (r: ReturnType<typeof rig>, extra: { look?: true } = {}) => {
    r.live.join('square', look);
    const s = r.sockets.at(-1)!;
    s.open();
    s.server({ t: 'hello', you: 1, v: 1, ...extra });
    return s;
  };
  it('walking to another place while a reconnect waits opens ONE new socket (it used to open two and lock itself out as "replaced")', () => {
    const r = rig();
    online(r).drop();
    const wait = r.timers.find((t) => t.ms === 1_000)!;
    r.live.leave();
    r.live.join('hotel', look);
    expect(r.sockets).toHaveLength(2);
    expect(r.timers).not.toContain(wait);
    r.sockets[1]!.open();
    r.sockets[1]!.server({ t: 'hello', you: 2, v: 1 });
    expect(r.live.status).toBe('open');
  });
  it('a message of a socket that was let go changes nothing', () => {
    const r = rig();
    const s = online(r);
    r.live.stop();
    r.live.join('hotel', look);
    s.server({ t: 'error', code: 'replaced' });
    expect(r.live.status).toBe('connecting');
    expect(r.live.lastError).toBeNull();
  });
  it('no answer to a ping = the connection is dead: it closes and reconnects; any message counts as an answer', () => {
    const r = rig();
    const s = online(r);
    r.fire(25_000);
    s.server({ t: 'pong', at: 1 });
    expect(r.timers.some((t) => t.ms === 10_000)).toBe(false);
    r.fire(25_000);
    r.fire(10_000);
    expect(s.readyState).toBe(3);
    expect(r.live.status).toBe('waiting');
    r.fire(1_000);
    expect(r.sockets).toHaveLength(2);
  });
  it('back on screen a dead connection is noticed sooner; a socket that never gets through is given up', () => {
    const r = rig();
    online(r);
    r.live.nudge();
    r.fire(5_000);
    expect(r.live.status).toBe('waiting');
    r.fire(1_000);
    r.fire(15_000); // never said hello
    expect(r.live.status).toBe('waiting');
    expect(r.timers).toHaveLength(1);
  });
  it('too slow with the sign in (close 4003) tries again; a session the server does not know stays final', () => {
    const r = rig();
    const heard: string[] = [];
    r.live.onMessage((m) => void (m.t === 'error' && heard.push(m.code)));
    r.live.join('square', look);
    r.sockets[0]!.open();
    r.sockets[0]!.server({ t: 'error', code: 'unauthorized' });
    r.sockets[0]!.onclose?.({ code: 4003 });
    expect([r.live.status, heard]).toEqual(['waiting', []]);
    r.fire(1_000);
    r.sockets[1]!.open();
    r.sockets[1]!.server({ t: 'error', code: 'unauthorized' });
    r.sockets[1]!.onclose?.({ code: 4001 });
    expect([r.live.status, r.live.lastError, heard]).toEqual(['stopped', 'unauthorized', ['unauthorized']]);
    expect(r.timers).toHaveLength(0);
  });
  it('only a refusal for the latest outstanding seat can stand the player up', () => {
    const r = rig();
    const s = online(r);
    const errors: string[] = [];
    r.live.onMessage((m) => { if (m.t === 'error') errors.push(m.code); });
    r.live.sit(1, 0);
    r.live.sit(1, 1);
    s.server({ t: 'error', code: 'seat_taken' });
    expect(errors).toEqual([]);
    s.server({ t: 'error', code: 'no_seat' });
    expect(errors).toEqual(['no_seat']);
    r.live.sit(1, 0);
    s.server({ t: 'sat', sid: 1, uid: 1, index: 0, x: 0, y: 0, facing: 'down' });
    r.live.sit(1, 1);
    s.server({ t: 'error', code: 'seat_taken' });
    r.live.sit(1, 0);
    r.live.leave();
    s.server({ t: 'error', code: 'no_seat' });
    expect(errors).toEqual(['no_seat', 'seat_taken']);
  });
  it('reports whether a mute or unmute could actually be sent', () => {
    const r = rig();
    expect(r.live.mute(2, true)).toBe(false);
    const s = online(r);
    expect(r.live.mute(2, true)).toBe(true);
    expect(s.sent.at(-1)).toEqual({ t: 'mute', sid: 2, on: true });
    s.send = () => { throw new Error('connection lost'); };
    expect(r.live.mute(3, false)).toBe(false);
    s.readyState = 2;
    expect(r.live.mute(2, false)).toBe(false);
    s.drop();
    expect(r.live.mute(2, true)).toBe(false);
  });
  it('warns only if the connection drops before the matching mute confirmation', () => {
    for (const confirmed of [false, true]) {
      const r = rig();
      const s = online(r);
      r.live.mute(2, false);
      s.server({ t: 'mute_state', sid: 3, on: false });
      s.server({ t: 'mute_state', sid: 2, on: true });
      if (confirmed) s.server({ t: 'mute_state', sid: 2, on: false });
      s.drop();
      expect(r.muteUnconfirmed).toHaveBeenCalledTimes(confirmed ? 0 : 1);
    }
  });
  it('warns once if a mute is never confirmed, and cancels pending warnings on logout', () => {
    const r = rig();
    const s = online(r);
    r.live.mute(2, true);
    r.fire(10_000);
    expect(r.muteUnconfirmed).toHaveBeenCalledOnce();
    r.live.mute(3, true);
    r.live.stop();
    s.drop();
    expect(r.timers).toHaveLength(0);
    expect(r.muteUnconfirmed).toHaveBeenCalledOnce();
  });
  it('ignores a late refusal from the previous room but delivers the current refusal', () => {
    const r = rig();
    r.live.join('room:bee', look);
    const s = r.sockets[0]!;
    s.open();
    s.server({ t: 'hello', you: 1, v: 1 });
    r.live.leave();
    r.live.join('room:cat', look);
    const heard: LiveServerMessage[] = [];
    r.live.onMessage((m) => heard.push(m));
    s.server({ t: 'error', code: 'no_space' });
    expect(heard).toEqual([]);
    expect(r.live.joinRefused).toBeNull();
    expect(r.timers.some((t) => t.ms === 20_000)).toBe(false);
    s.server({ t: 'error', code: 'no_space' });
    expect(heard).toEqual([{ t: 'error', code: 'no_space' }]);
  });
  it('rechecks the current room on a fresh socket if a missing join reply hid its refusal', () => {
    const r = rig();
    const s = online(r); // square join silently dropped
    r.live.leave();
    r.live.join('room:cat', look);
    const heard: string[] = [];
    r.live.onMessage((m) => { if (m.t === 'error') heard.push(m.code); });
    s.server({ t: 'error', code: 'no_space' });
    s.server({ t: 'pong', at: 1 });
    expect(heard).toEqual([]);
    r.fire(10_000);
    r.fire(1_000);
    const next = r.sockets[1]!;
    next.open();
    next.server({ t: 'hello', you: 2, v: 1 });
    expect(next.sent.at(-1)).toMatchObject({ t: 'join', space: 'room:cat' });
    next.server({ t: 'error', code: 'no_space' });
    expect(heard).toEqual(['no_space']);
    expect(r.timers.some((t) => t.ms === 10_000)).toBe(false);
  });
  it('only the confirmed new room can close the door on its visitor', () => {
    const r = rig();
    r.live.join('room:bee', look);
    const s = r.sockets[0]!;
    s.open();
    s.server({ t: 'hello', you: 1, v: 1 });
    r.live.leave();
    r.live.join('room:cat', look);
    const heard: LiveServerMessage[] = [];
    r.live.onMessage((m) => heard.push(m));
    s.server({ t: 'space_state', space: 'room:bee', members: [], at: 1 });
    s.server({ t: 'error', code: 'door_closed' });
    expect(heard).toEqual([]);
    s.server({ t: 'space_state', space: 'room:cat', members: [], at: 2 });
    expect(r.timers.some((t) => t.ms === 10_000)).toBe(false);
    s.server({ t: 'error', code: 'door_closed' });
    expect(heard.map((m) => m.t)).toEqual(['space_state', 'error']);
  });
  it('only a throttled join retries after 3 seconds', () => {
    const r = rig();
    const s = online(r);
    const heard: boolean[] = [];
    r.live.onMessage((m) => { if (m.t === 'error') heard.push(!!m.joinThrottled); });
    s.server({ t: 'error', code: 'no_space', joinThrottled: true });
    r.fire(3_000);
    expect(s.sent.at(-1)).toMatchObject({ t: 'join', space: 'square' });
    s.server({ t: 'error', code: 'no_space' });
    expect(heard).toEqual([true, false]);
    expect(r.timers.some((t) => t.ms === 3_000)).toBe(false);
    r.fire(20_000);
    expect(s.sent.filter((m) => (m as { t: string }).t === 'join')).toHaveLength(3);
  });
  it('a full place is asked again every 20 s while you stand there, and said once', () => {
    const r = rig();
    const s = online(r);
    const heard: string[] = [];
    r.live.onMessage((m) => void (m.t === 'error' && heard.push(m.code)));
    const joins = () => s.sent.filter((m) => (m as { t: string }).t === 'join').length;
    s.server({ t: 'error', code: 'space_full' });
    expect(r.live.joinRefused).toBe('space_full');
    r.fire(20_000);
    expect(joins()).toBe(2);
    s.server({ t: 'error', code: 'space_full' });
    expect(heard).toEqual(['space_full']);
    r.fire(20_000);
    s.server({ t: 'space_state', space: 'square', members: [], at: 0 });
    expect(r.live.joinRefused).toBeNull();
    expect(r.timers.some((t) => t.ms === 20_000)).toBe(false);
    s.server({ t: 'error', code: 'space_full' });
    r.live.leave();
    expect(r.timers.some((t) => t.ms === 20_000)).toBe(false);
  });
  it('other clothes: a server that knows the message hears it at once, an older one never gets it; a reconnect has the new look', () => {
    for (const knows of [true, false]) {
      const r = rig();
      const s = online(r, knows ? { look: true } : {});
      const hat = { ...look, hat: 'wool_cap' };
      r.live.setLook(hat);
      expect(s.sent.at(-1)).toEqual(knows ? { t: 'look', look: hat } : { t: 'join', space: 'square', look });
      s.drop();
      r.fire(1_000);
      r.sockets[1]!.open();
      r.sockets[1]!.server({ t: 'hello', you: 2, v: 1 });
      expect(r.sockets[1]!.sent.at(-1)).toEqual({ t: 'join', space: 'square', look: hat });
    }
  });
});

describe('PresenceStore', () => {
  const member = (sid: number, x: number) => ({ sid, name: `P${sid}`, look, path: [{ x, y: 100 }], at: 5_000, facing: 'up' as const, seat: null });
  it('plays paths on the server clock through the offset; joined / left / emote / sat', () => {
    const p = new PresenceStore();
    p.apply({ t: 'hello', you: 1, v: 1 }, 0);
    p.apply({ t: 'space_state', space: 'hotel', members: [member(1, 50), member(2, 200)], at: 5_000 }, 100); // offset 4900
    expect(p.avatars(100).map((a) => [a.sid, a.x, a.self])).toEqual([[1, 50, true], [2, 200, false]]);
    p.apply({ t: 'avatar_path', sid: 2, path: [{ x: 200, y: 100 }, { x: 328, y: 100 }], at: 6_000 }, 1_100);
    const mid = p.avatars(1_600).find((a) => a.sid === 2)!;
    expect(mid).toMatchObject({ x: 264, y: 100, walking: true, facing: 'right' });
    expect(p.avatars(5_000).find((a) => a.sid === 2)).toMatchObject({ x: 328, walking: false });
    p.apply({ t: 'sat', sid: 2, uid: -1001, index: 0, x: 328, y: 100, facing: 'down' }, 5_000);
    expect(p.avatars(5_000).find((a) => a.sid === 2)).toMatchObject({ seated: true, facing: 'down' });
    p.apply({ t: 'emote', sid: 2, id: 'wave' }, 5_100);
    expect(p.avatars(5_100).find((a) => a.sid === 2)?.emote).toEqual({ id: 'wave', at: 5_100 });
    p.apply({ t: 'joined', member: member(3, 10) }, 5_200);
    expect(p.size).toBe(3);
    p.apply({ t: 'left', sid: 3 }, 5_300);
    expect(p.size).toBe(2);
    p.apply({ t: 'error', code: 'space_closed' }, 5_400);
    expect(p.size).toBe(0);
    expect(p.space).toBeNull();
  });
  it('back after a drop and the place is full now: nobody of before stays standing there', () => {
    for (const code of ['space_full', 'no_space'] as const) {
      const p = new PresenceStore();
      p.apply({ t: 'space_state', space: 'square', members: [member(1, 50), member(2, 200)], at: 5_000 }, 100);
      p.apply({ t: 'hello', you: 9, v: 1 }, 2_000);
      expect(p.size).toBe(2); // until the answer: no flicker on a normal reconnect
      p.apply({ t: 'error', code }, 2_100);
      expect([p.size, p.space]).toEqual([0, null]);
    }
  });
});
