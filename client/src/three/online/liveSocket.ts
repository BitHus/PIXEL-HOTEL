// THE LIVE SOCKET (S1 client hook, behind onlineTestConfig): connect, `auth` as the first message, ping every LIVE_PING_MS, reconnect
// with backoff (1, 2, 5, 10, 30 s) after a drop, re-join the last space after a reconnect. A refusal that will not change by trying
// again (not_tester, guest_not_allowed, no_public_name, too_old, unauthorized, replaced) stops the reconnects. WATCH (owner L20): watch(space)
// opens a READ-ONLY socket without a token ({t:'watch'} instead of auth); a refusal or a drop of a watch socket stops it (no retry loop:
// the wiring watches again on the next place change). NEWCOMERS (owner 17 Dec): watch(space, look) sends the look too; when the server's
// hello says newcomer, walk and sit go out on the watch socket (nothing else ever does). The WebSocket class and the
// timers are passed in, so it runs in tests without a network. It only sends requests and hands server messages on; it draws nothing.
import {
  backoffJitterMs, backoffMs, LIVE_PING_MS, LIVE_PROTOCOL_VERSION, type AvatarLook, type ChatReportKind, type EmoteId, type LiveErrorCode, type LiveServerMessage, type LiveSpaceId, type LiveWatchSpace,
} from '@pixel-hotel/shared';

/** The part of the browser WebSocket this uses. */
export interface SocketLike {
  readyState: number;
  send(text: string): void;
  close(code?: number): void;
  onopen: (() => void) | null;
  onclose: ((e: { code: number }) => void) | null;
  onmessage: ((e: { data: unknown }) => void) | null;
  onerror: (() => void) | null;
}

export interface LiveSocketDeps {
  url: string;
  /** The session token (cloud save login); null = signed out (no connect). */
  token: () => string | null;
  makeSocket: (url: string) => SocketLike;
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (id: unknown) => void;
  /** O3 FULL JITTER: a number in [0, 1) per reconnect wait (backoffJitterMs); absent = the plain step waits (tests). */
  random?: () => number;
}

export type LiveStatus = 'off' | 'connecting' | 'open' | 'waiting' | 'stopped';

/** Refusals that stop the reconnects (trying again would give the same answer; 'idle' = the caller reconnects on the next own action). */
export const FINAL_ERRORS: readonly LiveErrorCode[] = ['unauthorized', 'guest_not_allowed', 'not_tester', 'no_public_name', 'too_old', 'replaced', 'idle'];

const OPEN = 1;

/** Server 41dd9640 and older profile readers reject a whole look for one unknown item.
 * Only adapt the join message until both know the MI-10 and Last Table pieces. */
function joinLook(look: AvatarLook): AvatarLook {
  const out = { ...look };
  if (!out.top || ['check_overshirt', 'motley_doublet', 'patch_coat', 'leaf_jerkin', 'last_table_waistcoat'].includes(out.top)) out.top = 't_shirt';
  if (!out.bottoms || out.bottoms === 'vine_wrap') out.bottoms = 'trousers';
  if (out.hat && ['sailor_cap', 'last_table_cap', 'woodsman_cap', 'plumed_beret', 'peddler_hat'].includes(out.hat)) delete out.hat;
  if (out.outer === 'rope_sash' || out.outer === 'coin_purse') delete out.outer;
  if (out.hand === 'lute') delete out.hand;
  if (out.back === 'peddler_pack') delete out.back;
  return out;
}

export class LiveSocket {
  status: LiveStatus = 'off';
  /** The last refusal (for the tile: 'Not in the test', 'Claim a public name first', ...). */
  lastError: LiveErrorCode | null = null;
  private sock: SocketLike | null = null;
  private tries = 0;
  private retry: unknown = null;
  private ping: unknown = null;
  private hello = false;
  private wanted: { space: LiveSpaceId; look: AvatarLook } | null = null;
  /** WATCH: the space watched read-only (no token sent); null = a member socket. */
  private watching: LiveWatchSpace | null = null;
  /** NEWCOMERS: the look sent with watch (null = a plain watcher) and whether the server's hello granted newcomer. */
  private watchLook: AvatarLook | null = null;
  private granted = false;
  private readonly listeners = new Set<(m: LiveServerMessage) => void>();

  constructor(private readonly deps: LiveSocketDeps) {}

  onMessage(fn: (m: LiveServerMessage) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Opens the socket (no-op while open or connecting). */
  start(): void {
    if (this.status === 'open' || this.status === 'connecting') return;
    const watching = this.watching;
    const token = watching ? null : this.deps.token();
    if (!token && !watching) {
      this.status = 'off';
      return;
    }
    this.status = 'connecting';
    this.hello = false;
    const s = this.deps.makeSocket(this.deps.url);
    this.sock = s;
    s.onopen = () => s.send(JSON.stringify(watching ? this.watchMsg(watching) : { t: 'auth', token, v: LIVE_PROTOCOL_VERSION }));
    s.onmessage = (e) => this.receive(e.data);
    s.onerror = () => {};
    s.onclose = () => this.dropped(s);
  }

  /** Closes for good (Leave, sign out); no reconnect. */
  stop(): void {
    this.wanted = null;
    this.watching = null;
    this.watchLook = null;
    this.granted = false;
    this.hello = false; // the next join / watch opens a fresh socket (the old one's close is ignored)
    this.status = 'stopped';
    this.clearTimers();
    const s = this.sock;
    this.sock = null;
    if (s) s.close(1000);
  }

  /** Joins a space now (after hello) and again after every reconnect. */
  join(space: LiveSpaceId, look: AvatarLook): void {
    if (this.watching) this.stop(); // a watch socket never becomes a member: a fresh socket with auth
    this.wanted = { space, look: joinLook(look) };
    if (this.hello) this.raw({ t: 'join', ...this.wanted });
    else this.start();
  }

  /** WATCH (owner L20): see a space read-only, without an account (a new socket, or a space change on the open watch socket). */
  watch(space: LiveWatchSpace, look: AvatarLook | null = null): void {
    if (this.watching === null && this.status !== 'off' && this.status !== 'stopped') this.stop(); // a member socket is closed first
    this.watching = space;
    this.watchLook = look ? joinLook(look) : null;
    if (this.hello) this.raw(this.watchMsg(space));
    else this.start();
  }

  private watchMsg(space: LiveWatchSpace): object {
    return this.watchLook ? { t: 'watch', space, v: LIVE_PROTOCOL_VERSION, look: this.watchLook } : { t: 'watch', space, v: LIVE_PROTOCOL_VERSION };
  }

  /** True while this is a read-only watch socket. */
  get watchOnly(): boolean {
    return this.watching !== null;
  }

  /** NEWCOMERS: the server granted this watch socket to be seen (hello newcomer: true); walk and sit may go out. */
  get newcomer(): boolean {
    return this.watching !== null && this.granted && this.hello;
  }

  /** May a request go out now: a member socket after hello; on a watch socket only walk / sit of a granted newcomer. */
  private canAct(move = false): boolean {
    return this.hello && (!this.watching || (move && this.granted));
  }

  leave(): void {
    this.wanted = null;
    if (this.hello) this.raw({ t: 'leave' });
  }

  walk(x: number, y: number): void {
    if (this.canAct(true)) this.raw({ t: 'walk', x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  }

  sit(uid: number, index: number): void {
    if (this.canAct(true)) this.raw({ t: 'sit', uid, index });
  }

  emote(id: EmoteId): void {
    if (this.canAct()) this.raw({ t: 'emote', id });
  }

  /** S3: one public line to the space (the server filters, rate-limits and may refuse with chat_refused). */
  chat(text: string): void {
    if (this.canAct()) this.raw({ t: 'chat', text });
  }

  /** S3: mute (on) or unmute a member for me (kept on the server). */
  mute(sid: number, on: boolean): void {
    if (this.canAct()) this.raw({ t: 'mute', sid, on });
  }

  /** S3: report a member (and one of its lines). */
  report(sid: number, kind: ChatReportKind, lineId?: number): void {
    if (this.canAct()) this.raw(lineId === undefined ? { t: 'report', sid, kind } : { t: 'report', sid, kind, lineId });
  }

  /** F8 player card: ask the public profile of a member in my space (answer: { t: 'profile' } or error no_member / busy). */
  profile(sid: number): void {
    if (this.canAct()) this.raw({ t: 'profile', sid });
  }

  /** OPEN DOORS: ask the listed rooms open now (answer: { t: 'doors' }; the server drops one asked within LIVE_DOORS_GAP_MS). */
  doors(): void {
    if (this.hello && !this.watching) this.raw({ t: 'doors' });
  }

  /**
   * O3: the page came back on screen or the browser went online: a socket waiting out a reconnect wait tries NOW (the wait back to the
   * first step). An open socket gets a ping (a socket that died while asleep then closes and reconnects). Nothing for a stopped or
   * watch socket (a final refusal stays final; the wiring watches again on the next place change).
   */
  nudge(): void {
    if (this.watching) return;
    if (this.status === 'waiting') {
      if (this.retry !== null) this.deps.clearTimer(this.retry);
      this.retry = null;
      this.tries = 0;
      this.status = 'off';
      this.start();
    } else if (this.status === 'open' && this.hello) this.raw({ t: 'ping' });
  }

  /** True after the server's hello (requests are sent). */
  get ready(): boolean {
    return this.hello;
  }

  private raw(m: object): void {
    if (this.sock && this.sock.readyState === OPEN) this.sock.send(JSON.stringify(m));
  }

  private receive(data: unknown): void {
    if (typeof data !== 'string') return;
    let m: LiveServerMessage;
    try {
      m = JSON.parse(data) as LiveServerMessage;
    } catch {
      return;
    }
    if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    if (m.t === 'hello') {
      this.hello = true;
      this.status = 'open';
      this.tries = 0;
      this.lastError = null;
      this.granted = this.watching !== null && this.watchLook !== null && m.newcomer === true;
      this.schedulePing();
      if (this.wanted) this.raw({ t: 'join', ...this.wanted });
    } else if (m.t === 'error') {
      this.lastError = m.code;
      if (FINAL_ERRORS.includes(m.code) || this.watching) this.status = 'stopped';
    }
    for (const fn of this.listeners) fn(m);
  }

  private schedulePing(): void {
    if (this.ping !== null) this.deps.clearTimer(this.ping);
    this.ping = this.deps.setTimer(() => {
      this.ping = null;
      if (!this.hello) return;
      this.raw({ t: 'ping' });
      this.schedulePing();
    }, LIVE_PING_MS);
  }

  private clearTimers(): void {
    if (this.retry !== null) this.deps.clearTimer(this.retry);
    if (this.ping !== null) this.deps.clearTimer(this.ping);
    this.retry = null;
    this.ping = null;
  }

  private dropped(s: SocketLike): void {
    if (s !== this.sock) return;
    this.sock = null;
    this.hello = false;
    this.clearTimers();
    if (this.status === 'stopped') return;
    if (this.watching) {
      // A dropped watch socket is not retried (it is only a view): the wiring watches again on the next place change.
      this.status = 'stopped';
      return;
    }
    this.status = 'waiting';
    const tries = this.tries++;
    const wait = this.deps.random ? backoffJitterMs(tries, this.deps.random()) : backoffMs(tries);
    this.retry = this.deps.setTimer(() => {
      this.retry = null;
      this.status = 'off';
      this.start();
    }, wait);
  }
}
