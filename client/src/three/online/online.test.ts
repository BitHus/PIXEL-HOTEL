import { parseClientMessage, START_LOOK, type LiveServerMessage } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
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
  const live = new LiveSocket({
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
  return { live, sockets, timers, fire };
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
  it('queues a compatible outfit and reconnects with it without changing the local outfit', () => {
    const r = rig();
    const local = Object.freeze({ ...look, hat: 'last_table_cap', outer: 'cloak', top: 'last_table_waistcoat', bottoms: 'vine_wrap', hand: 'lute', back: 'peddler_pack' });
    const joined = { t: 'join', space: 'square', look: { ...look, top: 't_shirt', bottoms: 'trousers', outer: 'cloak' } };
    r.live.join('square', local);
    for (const i of [0, 1]) {
      const sock = r.sockets[i]!;
      sock.open();
      expect(sock.sent).toHaveLength(1);
      sock.server({ t: 'hello', you: i + 1, v: 1 });
      expect(sock.sent[1]).toEqual(joined);
      expect(parseClientMessage(JSON.stringify(sock.sent[1]))).toEqual(joined);
      if (i === 0) {
        sock.drop();
        r.fire(1_000);
      }
    }
    expect(local.hat).toBe('last_table_cap');
    expect(local.top).toBe('last_table_waistcoat');
  });

  it('keeps supported pieces on immediate joins and covers the previous clothing release and linen', () => {
    const r = rig();
    r.live.start();
    const sock = r.sockets[0]!;
    sock.open();
    sock.server({ t: 'hello', you: 1, v: 1 });
    const supported = { ...look, hat: 'wool_cap', outer: 'belt', hand: 'landing_net', back: 'fish_basket' };
    r.live.join('hotel', supported);
    expect(sock.sent.at(-1)).toEqual({ t: 'join', space: 'hotel', look: supported });
    for (const [hat, top, outer] of [
      ['woodsman_cap', 'check_overshirt', 'rope_sash'],
      ['plumed_beret', 'motley_doublet', 'coin_purse'],
      ['peddler_hat', 'leaf_jerkin', 'rope_sash'],
      ['last_table_cap', 'patch_coat', 'coin_purse'],
      ['last_table_cap', 'last_table_waistcoat', 'rope_sash'],
      ['last_table_cap', '', 'coin_purse'],
    ] as const) {
      r.live.join('hotel', { ...look, hat, top, outer, bottoms: '' });
      const joined = { t: 'join', space: 'hotel', look: { ...look, top: 't_shirt', bottoms: 'trousers' } };
      expect(sock.sent.at(-1)).toEqual(joined);
      expect(parseClientMessage(JSON.stringify(sock.sent.at(-1)))).toEqual(joined);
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
    expect(waits).toEqual([500]); // 0.5 x 1 s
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
});
