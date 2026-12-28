// WATCH THE SQUARE (owner L20): the pure choice of what to watch, and the LiveSocket's read-only watch socket.
import { START_LOOK, type LiveServerMessage } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { LiveSocket, type SocketLike } from './liveSocket.ts';
import { PresenceStore } from './presence.ts';
import { mayWatch, newcomerSends, newcomersOnByHealth, WATCH_AGAIN_MS, watchAgainDue, watchHealthDue, watchOfferDue, watchOnByHealth, watchWanted } from './watchSquare.ts';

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

function rig(token: string | null = null) {
  const sockets: FakeSocket[] = [];
  const timers: { fn: () => void; ms: number }[] = [];
  const live = new LiveSocket({
    url: 'wss://x/ws',
    token: () => token,
    makeSocket: () => {
      const s = new FakeSocket();
      sockets.push(s);
      return s;
    },
    setTimer: (fn, ms) => {
      const t = { fn, ms };
      timers.push(t);
      return t;
    },
    clearTimer: (t) => void timers.splice(timers.indexOf(t as (typeof timers)[number]) >>> 0, 1),
  });
  return { live, sockets, timers };
}

describe('watchWanted', () => {
  const base = { gate: 'signed_out' as const, nameKnown: 'unknown' as const, space: 'square' as const, serverOn: true, heldUntil: 0, now: 10 };
  it('no account, a guest or no public name: watch the square or the Grand Hotel', () => {
    expect(watchWanted(base)).toBe('square');
    expect(watchWanted({ ...base, gate: 'guest', space: 'hotel' })).toBe('hotel');
    expect(watchWanted({ ...base, gate: 'ready', nameKnown: 'none' })).toBe('square');
  });
  it('never a room, never with a name, never while the server switch is off or held', () => {
    expect(watchWanted({ ...base, space: 'room:anna' })).toBeNull();
    expect(watchWanted({ ...base, space: null })).toBeNull();
    expect(watchWanted({ ...base, gate: 'ready', nameKnown: 'set' })).toBeNull();
    expect(watchWanted({ ...base, gate: 'ready', nameKnown: 'unknown' })).toBeNull();
    expect(watchWanted({ ...base, serverOn: false })).toBeNull();
    expect(watchWanted({ ...base, serverOn: null })).toBeNull();
    expect(watchWanted({ ...base, heldUntil: 11 })).toBeNull();
    expect(mayWatch('held', 'set')).toBe(false);
  });
  it('a dropped space change is asked again, only on an open socket and not every frame', () => {
    const s = { open: true, watching: 'hotel' as const, shown: 'square' as const, askedAt: 0, now: WATCH_AGAIN_MS };
    expect(watchAgainDue(s)).toBe(true);
    expect(watchAgainDue({ ...s, now: WATCH_AGAIN_MS - 1 })).toBe(false);
    expect(watchAgainDue({ ...s, open: false })).toBe(false);
    expect(watchAgainDue({ ...s, shown: 'hotel' })).toBe(false);
  });
  it('health: all three switches needed; asked at most once a minute', () => {
    expect(watchOnByHealth({ flags: ['PB_WS', 'PB_PRESENCE', 'PB_WATCH'] })).toBe(true);
    expect(watchOnByHealth({ flags: ['PB_WS', 'PB_PRESENCE'] })).toBe(false);
    expect(watchOnByHealth(null)).toBe(false);
    expect(watchHealthDue({ wantsSpace: true, asking: false, askedAt: -Infinity, now: 0 })).toBe(true);
    expect(watchHealthDue({ wantsSpace: true, asking: false, askedAt: 0, now: 59_999 })).toBe(false);
    expect(watchHealthDue({ wantsSpace: true, asking: true, askedAt: -Infinity, now: 0 })).toBe(false);
    expect(watchHealthDue({ wantsSpace: false, asking: false, askedAt: -Infinity, now: 0 })).toBe(false);
  });
  it('the name offer: once, only while watching with someone to see', () => {
    expect(watchOfferDue({ watching: true, others: 1, offered: false })).toBe(true);
    expect(watchOfferDue({ watching: true, others: 0, offered: false })).toBe(false);
    expect(watchOfferDue({ watching: true, others: 3, offered: true })).toBe(false);
    expect(watchOfferDue({ watching: false, others: 3, offered: false })).toBe(false);
    expect(watchOfferDue({ watching: true, busy: true, others: 1, offered: false })).toBe(false);
  });
});

describe('LiveSocket watch mode', () => {
  it('opens without a token, sends watch first, never auth; a space change goes on the same socket', () => {
    const r = rig(null);
    r.live.watch('square');
    const s = r.sockets[0]!;
    s.open();
    expect(s.sent).toEqual([{ t: 'watch', space: 'square', v: 1 }]);
    s.server({ t: 'hello', you: 4, v: 1, watch: true });
    expect(r.live.watchOnly).toBe(true);
    r.live.watch('hotel');
    expect(s.sent[1]).toEqual({ t: 'watch', space: 'hotel', v: 1 });
    expect(r.sockets).toHaveLength(1);
  });
  it('a guest token is never sent while watching', () => {
    const r = rig('guest-token');
    r.live.watch('square');
    r.sockets[0]!.open();
    expect(JSON.stringify(r.sockets[0]!.sent)).not.toContain('guest-token');
  });
  it('a refusal or a drop stops it, no reconnect timer', () => {
    const r = rig(null);
    r.live.watch('square');
    r.sockets[0]!.open();
    r.sockets[0]!.server({ t: 'error', code: 'server_full' });
    r.sockets[0]!.drop();
    expect(r.live.status).toBe('stopped');
    expect(r.timers.filter((t) => t.ms < 25_000)).toHaveLength(0);
    const r2 = rig(null);
    r2.live.watch('square');
    r2.sockets[0]!.open();
    r2.sockets[0]!.server({ t: 'hello', you: 1, v: 1, watch: true });
    r2.sockets[0]!.drop();
    expect(r2.live.status).toBe('stopped');
    expect(r2.timers.filter((t) => t.ms < 25_000)).toHaveLength(0);
  });
  it('a join after watching opens a fresh authenticated socket', () => {
    const r = rig('tok');
    r.live.watch('square');
    r.sockets[0]!.open();
    r.sockets[0]!.server({ t: 'hello', you: 1, v: 1, watch: true });
    r.live.join('square', { ...START_LOOK });
    expect(r.sockets).toHaveLength(2);
    expect(r.live.watchOnly).toBe(false);
    r.sockets[1]!.open();
    expect(r.sockets[1]!.sent).toEqual([{ t: 'auth', token: 'tok', v: 1 }]);
  });
});

describe('NEWCOMERS VISIBLE (owner 17 Dec)', () => {
  it('the look goes along only while health lists PB_NEWCOMERS with the watch flags', () => {
    expect(newcomersOnByHealth({ flags: ['PB_WS', 'PB_PRESENCE', 'PB_WATCH', 'PB_NEWCOMERS'] })).toBe(true);
    expect(newcomersOnByHealth({ flags: ['PB_WS', 'PB_PRESENCE', 'PB_WATCH'] })).toBe(false);
    expect(newcomersOnByHealth({ flags: ['PB_WS', 'PB_PRESENCE', 'PB_NEWCOMERS'] })).toBe(false);
    expect(newcomersOnByHealth(null)).toBe(false);
  });
  it('walks go out only when granted AND standing in the watched space', () => {
    const base = { watching: 'square' as const, granted: true, storeSpace: 'square' as const, standing: true };
    expect(newcomerSends(base)).toBe(true);
    expect(newcomerSends({ ...base, granted: false })).toBe(false);
    expect(newcomerSends({ ...base, standing: false })).toBe(false);
    expect(newcomerSends({ ...base, storeSpace: 'hotel' })).toBe(false);
    expect(newcomerSends({ ...base, watching: null })).toBe(false);
  });
  it('LiveSocket: watch with a look sends it; walk / sit only after hello newcomer; chat, emote, profile never', () => {
    const r = rig(null);
    r.live.watch('square', { ...START_LOOK });
    const s = r.sockets[0]!;
    s.open();
    expect(s.sent[0]).toMatchObject({ t: 'watch', space: 'square', v: 1, look: { top: START_LOOK.top } });
    s.server({ t: 'hello', you: 4, v: 1, watch: true, newcomer: true });
    expect(r.live.newcomer).toBe(true);
    r.live.walk(10, 20);
    r.live.sit(0, 1);
    r.live.chat('hi');
    r.live.emote('wave');
    r.live.profile(3);
    r.live.mute(3, true);
    r.live.report(3, 'rude');
    expect(s.sent.slice(1)).toEqual([{ t: 'walk', x: 10, y: 20 }, { t: 'sit', uid: 0, index: 1 }]);
    // A space change keeps the look.
    r.live.watch('hotel', { ...START_LOOK });
    expect(s.sent[3]).toMatchObject({ t: 'watch', space: 'hotel', look: { top: START_LOOK.top } });
  });
  it('LiveSocket: an old server (hello without newcomer) or no look = nothing but watch goes out', () => {
    const r = rig(null);
    r.live.watch('square', { ...START_LOOK });
    r.sockets[0]!.open();
    r.sockets[0]!.server({ t: 'hello', you: 4, v: 1, watch: true });
    expect(r.live.newcomer).toBe(false);
    r.live.walk(10, 20);
    r.live.sit(0, 1);
    expect(r.sockets[0]!.sent).toHaveLength(1);
    const r2 = rig(null);
    r2.live.watch('square');
    r2.sockets[0]!.open();
    expect(r2.sockets[0]!.sent).toEqual([{ t: 'watch', space: 'square', v: 1 }]);
    r2.sockets[0]!.server({ t: 'hello', you: 4, v: 1, watch: true, newcomer: true });
    expect(r2.live.newcomer).toBe(false);
    r2.live.walk(1, 1);
    expect(r2.sockets[0]!.sent).toHaveLength(1);
  });
});

describe('PresenceStore newcomers', () => {
  it('marks newcomer members and knows when the own sid stands in the space', () => {
    const st = new PresenceStore();
    st.apply({ t: 'hello', you: 7, v: 1, watch: true, newcomer: true }, 0);
    const mem = (sid: number, newcomer: boolean) => ({ sid, name: '', look: { ...START_LOOK }, path: [{ x: 1, y: 1 }], at: 0, facing: 'down' as const, seat: null, ...(newcomer ? { newcomer: true as const } : {}) });
    st.apply({ t: 'space_state', space: 'square', members: [mem(3, false)], at: 0 }, 0);
    expect(st.standing).toBe(false);
    st.apply({ t: 'joined', member: mem(7, true) }, 0);
    expect(st.standing).toBe(true);
    const all = st.avatars(0);
    expect(all.find((a) => a.sid === 7)).toMatchObject({ self: true, newcomer: true });
    expect(all.find((a) => a.sid === 3)?.newcomer).toBe(false);
  });
});
