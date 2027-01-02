// THE LIVE SOCKET (S1 client hook, behind onlineTestConfig): connect, `auth` as the first message, ping every LIVE_PING_MS, reconnect
// with backoff (1, 2, 5, 10, 30 s) after a drop, re-join the last space after a reconnect. A refusal that will not change by trying
// again (not_tester, guest_not_allowed, no_public_name, too_old, unauthorized, replaced) stops the reconnects. WATCH (owner L20): watch(space)
// opens a READ-ONLY socket without a token ({t:'watch'} instead of auth); a refusal or a drop of a watch socket stops it (no retry loop:
// the wiring watches again on the next place change). NEWCOMERS (owner 17 Dec): watch(space, look) sends the look too; when the server's
// hello says newcomer, walk and sit go out on the watch socket (nothing else ever does). The WebSocket class and the
// timers are passed in, so it runs in tests without a network. It only sends requests and hands server messages on; it draws nothing.
import {
  backoffJitterMs, backoffMs, LIVE_CLOSE, LIVE_PING_MS, LIVE_PROTOCOL_VERSION, type AvatarLook, type ChatReportKind, type EmoteId, type LiveErrorCode, type LiveServerMessage, type LiveSpaceId, type LiveWatchSpace,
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
  muteUnconfirmed?: () => void;
  /** O3 FULL JITTER: a number in [0, 1) per reconnect wait (backoffJitterMs); absent = the plain step waits (tests). */
  random?: () => number;
}

export type LiveStatus = 'off' | 'connecting' | 'open' | 'waiting' | 'stopped';

/** Refusals that stop the reconnects (trying again would give the same answer; 'idle' = the caller reconnects on the next own action). */
export const FINAL_ERRORS: readonly LiveErrorCode[] = ['unauthorized', 'guest_not_allowed', 'not_tester', 'no_public_name', 'too_old', 'replaced', 'idle'];

const OPEN = 1;
/** No message at all this long after a ping = the connection is dead (a phone that changed networks keeps it 'open' for minutes). */
const PONG_MS = 10_000;
/** The same after the page came back on screen: somebody is looking. */
const PONG_NUDGE_MS = 5_000;
/** From the first try to the server's hello. */
const HELLO_MS = 15_000;
/** A place that was full or closed is asked again this often while you stand there. */
export const JOIN_RETRY_MS = 20_000;
const THROTTLED_JOIN_RETRY_MS = 3_000;
const JOIN_RETRY: readonly LiveErrorCode[] = ['space_full', 'space_closed', 'no_space'];

/** The server takes no empty top or bottoms (bare linen): those go as the start clothes. */
function joinLook(look: AvatarLook): AvatarLook {
  return { ...look, top: look.top || 't_shirt', bottoms: look.bottoms || 'trousers' };
}

export class LiveSocket {
  status: LiveStatus = 'off';
  /** The place you stand in did not let you in (full, closed): it is asked again by itself. */
  joinRefused: LiveErrorCode | null = null;
  private throttled = false;
  private readonly pendingMutes = new Map<number, { on: boolean; timer: unknown }>();
  /** The last refusal (for the tile: 'Not in the test', 'Claim a public name first', ...). */
  lastError: LiveErrorCode | null = null;
  private sock: SocketLike | null = null;
  private tries = 0;
  private retry: unknown = null;
  private ping: unknown = null;
  private hello = false;
  /** Runs out when the server says nothing (HELLO_MS while connecting, PONG_MS after a ping). */
  private silence: unknown = null;
  private rejoin: unknown = null;
  /** 'unauthorized' before the hello: the close code says whether the session is bad or the sign in was only too slow. */
  private refusedAuth = false;
  /** The server knows the 'look' message. */
  private lookOk = false;
  private wanted: { space: LiveSpaceId; look: AvatarLook } | null = null;
  // Join replies arrive in send order on one socket. Refusals carry no space id.
  private readonly pendingJoins: LiveSpaceId[] = [];
  private roomConfirmed = false;
  private ownSid: number | null = null;
  private pendingSeats = 0;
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
    this.clearTimers(); // a reconnect that was still waiting would open a second socket, and the server keeps one per account
    this.status = 'connecting';
    this.pendingJoins.length = 0;
    this.roomConfirmed = false;
    this.hello = false;
    this.refusedAuth = false;
    const s = this.deps.makeSocket(this.deps.url);
    this.sock = s;
    s.onopen = () => s.send(JSON.stringify(watching ? this.watchMsg(watching) : { t: 'auth', token, v: LIVE_PROTOCOL_VERSION }));
    s.onmessage = (e) => {
      if (s === this.sock) this.receive(e.data);
    };
    s.onerror = () => {};
    s.onclose = (e) => this.dropped(s, e.code);
    this.expect(HELLO_MS);
  }

  /** The server has to say something within `ms`, else the connection counts as dropped. */
  private expect(ms: number): void {
    if (this.silence !== null) this.deps.clearTimer(this.silence);
    const s = this.sock;
    this.silence = this.deps.setTimer(() => {
      this.silence = null;
      if (!s || s !== this.sock) return;
      s.close();
      this.dropped(s, 0); // a dead socket may take minutes to report its own close
    }, ms);
  }

  /** Closes for good (Leave, sign out); no reconnect. */
  stop(): void {
    this.clearPendingMutes();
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
    this.stopRejoin();
    if (this.hello) this.sendJoin();
    else this.start();
  }

  private sendJoin(): void {
    this.roomConfirmed = false;
    const s = this.sock;
    if (!s || !this.wanted) return;
    if (!this.raw({ t: 'join', ...this.wanted })) {
      s.close();
      this.dropped(s, 0);
      return;
    }
    this.pendingJoins.push(this.wanted.space);
    if (!this.wanted.space.startsWith('room:')) return;
    // A silently dropped join can leave a later no_space attributed to the old place.
    // Only a fresh socket can disambiguate it. Pongs do not confirm room access.
    this.rejoin = this.deps.setTimer(() => {
      this.rejoin = null;
      if (s !== this.sock) return;
      s.close();
      this.dropped(s, 0);
    }, PONG_MS);
  }

  /** Other clothes: the others see them at once (a server that knows 'look'), and every later join takes them along. */
  setLook(look: AvatarLook): void {
    if (!this.wanted) return;
    this.wanted = { ...this.wanted, look: joinLook(look) };
    if (this.lookOk && this.canAct()) this.raw({ t: 'look', look: this.wanted.look });
  }

  private stopRejoin(): void {
    if (this.rejoin !== null) this.deps.clearTimer(this.rejoin);
    this.rejoin = null;
    this.joinRefused = null;
    this.throttled = false;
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
    this.pendingSeats = 0;
    this.roomConfirmed = false;
    this.wanted = null;
    this.stopRejoin();
    if (this.hello) this.raw({ t: 'leave' });
  }

  walk(x: number, y: number): void {
    if (this.canAct(true)) this.raw({ t: 'walk', x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
  }

  sit(uid: number, index: number): void {
    if (this.canAct(true) && this.raw({ t: 'sit', uid, index }) && !this.watching) this.pendingSeats++;
  }

  emote(id: EmoteId): void {
    if (this.canAct()) this.raw({ t: 'emote', id });
  }

  /** S3: one public line to the space (the server filters, rate-limits and may refuse with chat_refused). */
  chat(text: string): void {
    if (this.canAct()) this.raw({ t: 'chat', text });
  }

  /** S3: mute (on) or unmute a member for me (kept on the server). */
  mute(sid: number, on: boolean): boolean {
    if (!this.canAct() || !this.raw({ t: 'mute', sid, on })) return false;
    // A socket can still look open after the phone has lost its network.
    this.finishMute(sid);
    const timer = this.deps.setTimer(() => {
      this.pendingMutes.delete(sid);
      this.deps.muteUnconfirmed?.();
    }, PONG_MS);
    this.pendingMutes.set(sid, { on, timer });
    return true;
  }

  private finishMute(sid: number): void {
    const pending = this.pendingMutes.get(sid);
    if (pending) this.deps.clearTimer(pending.timer);
    this.pendingMutes.delete(sid);
  }

  private clearPendingMutes(): void {
    for (const sid of this.pendingMutes.keys()) this.finishMute(sid);
  }

  /** S3: report a member (and one of its lines). False = it could not go out (no connection). */
  report(sid: number, kind: ChatReportKind, lineId?: number): boolean {
    if (!this.canAct()) return false;
    return this.raw(lineId === undefined ? { t: 'report', sid, kind } : { t: 'report', sid, kind, lineId });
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
    } else if (this.status === 'open' && this.hello) {
      this.raw({ t: 'ping' });
      this.expect(PONG_NUDGE_MS);
    }
  }

  /** True after the server's hello (requests are sent). */
  get ready(): boolean {
    return this.hello;
  }

  private raw(m: object): boolean {
    if (this.sock?.readyState !== OPEN) return false;
    try {
      this.sock.send(JSON.stringify(m));
      return true;
    } catch {
      return false;
    }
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
    if (m.t === 'error' && m.code === 'unauthorized' && !this.hello && !this.watching) {
      this.refusedAuth = true; // dropped() decides, on the close code
      return;
    }
    if (this.silence !== null) this.deps.clearTimer(this.silence);
    this.silence = null;
    if (!this.watching && !this.currentReply(m)) return;
    if (m.t === 'space_state') this.stopRejoin();
    if (m.t === 'mute_state' && this.pendingMutes.get(m.sid)?.on === m.on) this.finishMute(m.sid);
    if (m.t === 'hello') {
      this.ownSid = m.you;
      this.pendingSeats = 0;
      this.hello = true;
      this.status = 'open';
      this.tries = 0;
      this.lastError = null;
      this.granted = this.watching !== null && this.watchLook !== null && m.newcomer === true;
      this.lookOk = m.look === true;
      this.schedulePing();
      if (this.wanted) this.sendJoin();
    } else if (m.t === 'error') {
      this.lastError = m.code;
      if (FINAL_ERRORS.includes(m.code) || this.watching) this.status = 'stopped';
      else if (this.wanted && JOIN_RETRY.includes(m.code)) {
        // A temporary throttle and a refused room both say no_space. Deliver the change to the visitor.
        const said = this.joinRefused === m.code && this.throttled === !!m.joinThrottled;
        this.stopRejoin();
        this.joinRefused = m.code;
        this.throttled = !!m.joinThrottled;
        this.rejoin = this.deps.setTimer(() => {
          this.rejoin = null;
          if (this.hello && this.wanted) this.sendJoin();
        }, m.code === 'no_space' && m.joinThrottled ? THROTTLED_JOIN_RETRY_MS : JOIN_RETRY_MS);
        if (said) return; // the same answer again is no news
      }
    }
    for (const fn of this.listeners) fn(m);
  }

  /** Ignore replies to a superseded action before updating presence or notifying the UI. */
  private currentReply(m: LiveServerMessage): boolean {
    if (m.t === 'space_state') {
      // A named state also catches up after a silently rate-dropped request.
      const index = this.pendingJoins.indexOf(m.space);
      if (index < 0) return false;
      this.pendingJoins.splice(0, index + 1);
      if (this.pendingJoins.length || m.space !== this.wanted?.space) return false;
      this.roomConfirmed = m.space.startsWith('room:');
    }
    if (m.t === 'sat' && m.sid === this.ownSid && this.pendingSeats) this.pendingSeats--;
    if (m.t !== 'error') return true;
    if (m.code === 'door_closed') return this.roomConfirmed;
    // Sit replies are ordered. Only the last request can still be the local pose.
    if (m.code === 'seat_taken' || m.code === 'no_seat') {
      if (!this.pendingSeats) return false;
      this.pendingSeats--;
      return this.pendingSeats === 0;
    }
    if (!JOIN_RETRY.includes(m.code)) return true;
    // A server sweep can close a space even without an outstanding join.
    if (!this.pendingJoins.shift() && m.code !== 'space_closed') return false;
    return this.pendingJoins.length === 0 && this.wanted !== null;
  }

  private schedulePing(): void {
    if (this.ping !== null) this.deps.clearTimer(this.ping);
    this.ping = this.deps.setTimer(() => {
      this.ping = null;
      if (!this.hello) return;
      this.raw({ t: 'ping' });
      this.schedulePing();
      this.expect(PONG_MS);
    }, LIVE_PING_MS);
  }

  private clearTimers(): void {
    if (this.retry !== null) this.deps.clearTimer(this.retry);
    if (this.ping !== null) this.deps.clearTimer(this.ping);
    if (this.silence !== null) this.deps.clearTimer(this.silence);
    this.retry = null;
    this.ping = null;
    this.silence = null;
    this.stopRejoin();
  }

  private dropped(s: SocketLike, code: number): void {
    if (s !== this.sock) return;
    if (this.refusedAuth && code === LIVE_CLOSE.policy) {
      this.status = 'stopped';
      this.lastError = 'unauthorized';
      for (const fn of this.listeners) fn({ t: 'error', code: 'unauthorized' });
      if (s !== this.sock) return; // a listener closed or restarted it
    }
    this.sock = null;
    this.hello = false;
    if (this.pendingMutes.size) {
      this.clearPendingMutes();
      this.deps.muteUnconfirmed?.();
    }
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
