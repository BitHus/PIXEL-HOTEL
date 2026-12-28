// THE LIVE HUB (S1, docs/PLAN-ONLINE-TEST-2ACC.md): the WebSocket at /ws on the same http server. Gates in order: flag PB_WS (else the
// upgrade is refused), origin in PB_ORIGINS, at most LIVE_SOCKETS_MAX sockets; then the FIRST message must be `auth` within LIVE_AUTH_MS:
// a session token (never a guest), the tester flag and a claimed public name. Joining a space needs PB_PRESENCE. Per socket a token
// bucket of LIVE_MSG_PER_S; a dropped or malformed message is a breach and LIVE_BREACHES_CLOSE breaches close the socket. One socket per
// account (a newer one replaces the older). The sweep (every 5 s) closes silent and unauthenticated sockets and empties every space at
// once when PB_PRESENCE goes off (kill switch, no restart). Members are known by a socket-scoped `sid`, never by account id or IP.
// OPEN PUBLIC USE (7 Dec): at most config.wsPerIp sockets (LIVE_SOCKETS_PER_IP) and config.wsUpgradesPerIpMin new ones a minute per client IP (the real IP
// behind nginx, clientIp.ts); the sweep re-checks every socket's session (logout, ban, delete close it; a reset public name = no_public_name),
// closes a socket idle (pings only) for LIVE_IDLE_MS, prunes the chat log, and live_online tells the admin CLI who is on. S3 chat: ws/chat.ts.
// WATCH (owner L20, flag PB_WATCH + PB_PRESENCE): the first message may be `watch` instead of `auth` (no token): a READ-ONLY watcher of the
// square or the Grand Hotel. Never a member (nobody sees it, no DB row), only watch / leave / ping allowed (anything else closes it), gets
// the space's messages through watcherView (names blanked, no chat / profiles). Own caps: config.watchMax on the server, config.watchPerIp
// per client IP, one space change per LIVE_WATCH_GAP_MS, closed LIVE_WATCH_IDLE_MS after its last watch message.
// OPEN DOORS (PB_DOORS + PB_PRESENCE, PLAN-NEXT-8DEC job 6): a member asks { t: 'doors' } (one per LIVE_DOORS_GAP_MS, faster = dropped,
// and it does not count as an action for the idle drop); the answer lists online hosts whose suite door is LISTED and that the asker may
// visit (roomOpen: not blocked), never one either side muted; rows = public name + people inside (shared net/doors.ts pickOpenDoors).
// TOWN PARK (L2e S2, PB_PARK + PB_PRESENCE): 'park' is a data space like the square (the lakeside walk grid, ten bench seats); joining
// or watching it while PB_PARK is off = space_closed, and the sweep empties it when the flag goes off. Chat, cards, mutes, reports as in
// the square (they follow c.space).
// NEWCOMERS VISIBLE (owner 17 Dec, PB_NEWCOMERS + PB_WATCH + PB_PRESENCE): a watcher whose `watch` carries a valid look is granted
// newcomer (hello newcomer: true) and ALSO stands in the watched space as a nameless member (LiveSpace.joinNewcomer: name '', newcomer
// true, its own per-space cap LIVE_NEWCOMER_SPACE_MAX; account players keep all LIVE_SPACE_MAX places). It may then walk and sit there,
// nothing else: chat, emote, profile, mute, report, doors and join stay a breach like for any watcher. A walk or sit it cannot do now
// (not in a space, the space full, a bad path, the flag off) is dropped QUIETLY (a watcher client stops on any error). Caps apart from
// the watch caps: config.newcomerMax on the server, config.newcomerPerIp per client IP. No DB row, no name, nothing kept after it goes.
// AD6 SERVER-CHECKED LOOK (ws/lookCheck.ts): a member is SEEN only in worn pieces its stored cloud save wardrobe holds (a newcomer: the
// start set only); the asked look is kept, and saveStored (the save route, after every stored upload) re-checks it and re-sends the
// member as 'joined' when the shown look changed (a save that lagged the client by a sync interval heals within seconds).

import {
  LIVE_AUTH_MS, LIVE_CLOSE, LIVE_LOOK_GAP_MS, LIVE_BREACHES_CLOSE, LIVE_IDLE_MS, LIVE_MSG_MAX_BYTES, LIVE_MSG_PER_S, LIVE_PROTOCOL_VERSION, LIVE_ROOM_MAX, LIVE_SILENCE_MS, LIVE_SOCKETS_MAX,
  LIVE_SPACE_MAX, LIVE_WATCH_GAP_MS, LIVE_WATCH_IDLE_MS, LIVE_WS_PATH, liveSpaceDef, parseClientMessage, watcherView,
  LIVE_DOORS_GAP_MS, liveRoomId, pickOpenDoors, type DoorHost,
  takeToken, LIVE_NEWCOMER_SPACE_MAX, type AvatarLook, type LiveBucket, type LiveClientMessage, type LiveErrorCode, type LiveServerMessage, type LiveSpaceDef, type LiveSpaceId,
} from '@pixel-hotel/shared';
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { authenticate, hashIp } from '../accounts.ts';
import { clientIp } from '../clientIp.ts';
import type { ServerConfig } from '../config.ts';
import type { Db } from '../db.ts';
import { isOn } from '../flags.ts';
import { clearOnline, liveSessionCheck, loadMutes, markOffline, markOnline, markSpace, pruneChat, pruneReports, tokenHashOf } from '../moderation.ts';
import { RateLimiter } from '../rateLimit.ts';
import { getPublicName } from '../rooms.ts';
import { safely } from '../safely.ts';
import { isTester } from '../testers.ts';
import { createLiveChat } from './chat.ts';
import { createLookCheck } from './lookCheck.ts';
import { createLiveProfiles } from './profile.ts';
import { LiveSpace } from './space.ts';

export const LIVE_SWEEP_MS = 5_000;
/** The chat log prune runs this often (inside the sweep). */
export const LIVE_PRUNE_MS = 3_600_000;

/** S12: a refused socket gets this long to read why and close back; then it is cut (ws itself waits 30 s). It can do nothing meanwhile. */
export const LIVE_CLOSE_WAIT_MS = 5_000;

/** D2: joins per account (not per socket): 10 in 10 s. Walking through doors is one every few seconds at most. */
export const LIVE_JOINS_MAX = 10;
export const LIVE_JOINS_MS = 10_000;

/** D3: text that may wait for one slow client. A full place is some 15 kB, so only a client that does not read at all gets here. */
export const LIVE_WAITING_MAX = 1_000_000;

/** Sends, or cuts off a client that does not read (else the server's memory holds everything it never took). */
export function sendOrCut(ws: Pick<WebSocket, 'readyState' | 'OPEN' | 'bufferedAmount' | 'send' | 'terminate'>, text: string): void {
  if (ws.readyState !== ws.OPEN) return;
  if (ws.bufferedAmount > LIVE_WAITING_MAX) ws.terminate();
  else ws.send(text);
}

export interface LiveHubDeps {
  config: ServerConfig;
  db: Db;
  now: () => number;
  /** S2 hook: the live space of a visited room (`room:<key>`) for this visitor, or null (unknown, closed door, blocked). Not set = no rooms. */
  roomSpace?: (id: LiveSpaceId, accountId: number) => LiveSpaceDef | null;
  /** S2: may this account (still) be in that room space? Checked on every join of a room that is already live and by the sweep (a closed door or a block ejects). Not set = roomSpace decides. */
  roomOpen?: (id: LiveSpaceId, accountId: number) => boolean;
  /** OPEN DOORS: of these online accounts, the ones whose suite door is on the list (roomSpace.ts listedHostsFor). Not set = no list. */
  listedHosts?: (online: readonly number[]) => Set<number>;
}

interface Conn {
  ws: WebSocket;
  sid: number;
  accountId: number | null;
  name: string;
  bucket: LiveBucket;
  breaches: number;
  heard: number;
  opened: number;
  space: LiveSpace | null;
  /** 7 Dec open use: keyed hash of the client IP (per-IP socket cap), the session's token hash (re-checked by the sweep), last non-ping message. */
  ip: string;
  tokenHash: string;
  acted: number;
  /** S3: account ids this member muted. */
  mutes: Set<number>;
  /** S12: refused; whatever it still sends is ignored until the socket is really gone. */
  closed: boolean;
  /** WATCH: a read-only watcher (accountId stays null) and the space it watches; watchedAt = when it last did something (idle). */
  watcher: boolean;
  watch: LiveSpace | null;
  watchedAt: number;
  /** WATCH: its last space change (the gap between two). A newcomer's steps never count, or a walk through a door shut them out. */
  switchedAt: number;
  /** OPEN DOORS: when this socket last asked for the list. */
  doorsAt: number;
  /** NEWCOMERS: the look this watcher sent (null = a plain watcher, never seen); member = it stands in c.watch as a newcomer now. */
  newcomerLook: AvatarLook | null;
  newcomerIn: boolean;
  /** AD6: the look this member asked to wear at its last join (null = not a member); others see lookCheck's version of it. */
  askedLook: AvatarLook | null;
  lookAt: number;
}

export interface LiveHub {
  /** Runs the timers' work (tests call it with their own clock). */
  sweep: () => void;
  /** Ends every socket (server shutdown). */
  closeAll: () => void;
  readonly sockets: number;
  spaceSize: (id: LiveSpaceId) => number;
  /** WATCH: read-only watchers of a space now. */
  watchers: (id: LiveSpaceId) => number;
  /** NEWCOMERS: newcomer members of a space now. */
  newcomers: (id: LiveSpaceId) => number;
  /** AD6: a cloud save of this account was stored: re-check the look its member is seen in (a change is re-sent as 'joined'). */
  saveStored: (accountId: number) => void;
  /** SEND OUT: puts everyone out of a visited room who may not be there now (the sweep does the same every LIVE_SWEEP_MS). */
  checkRooms: () => void;
}

export function attachLiveHub(server: Server, deps: LiveHubDeps): LiveHub {
  const { config, db, now } = deps;
  const wss = new WebSocketServer({ noServer: true, maxPayload: LIVE_MSG_MAX_BYTES });
  const conns = new Set<Conn>();
  const spaces = new Map<LiveSpaceId, LiveSpace>();
  let nextSid = 1;
  let lastPrune = 0;
  const upgradesPerIp = new RateLimiter(config.wsUpgradesPerIpMin, 60_000);
  const joinsPerAccount = new RateLimiter(LIVE_JOINS_MAX, LIVE_JOINS_MS);
  clearOnline(db); // nobody is online at start
  const chat = createLiveChat({ db, chatOn: () => on('PB_CHAT'), conns: () => conns, send: (c, m) => send(c as Conn, m) });

  // F8 player card: the public profile of a member in the same space (ws/profile.ts).
  const profiles = createLiveProfiles({ db, conns: () => conns, send: (c, m) => send(c as Conn, m), roomOpen: deps.roomOpen });
  // AD6: the look others see (stored wardrobe only).
  const looks = createLookCheck(db);

  const on = (f: 'PB_WS' | 'PB_PRESENCE' | 'PB_CHAT' | 'PB_WATCH' | 'PB_DOORS' | 'PB_PARK' | 'PB_NEWCOMERS'): boolean => isOn(db, config.flagEnv, f);
  const send = (c: Conn, m: LiveServerMessage): void => {
    sendOrCut(c.ws, JSON.stringify(m));
  };
  const broadcast = (space: LiveSpace, m: LiveServerMessage, except: number | null = null): void => {
    let forWatch: LiveServerMessage | null | undefined;
    for (const c of conns) {
      if (c.space === space && c.sid !== except) send(c, m);
      else if (c.watch === space && c.sid !== except) {
        if (forWatch === undefined) forWatch = watcherView(m);
        if (forWatch) send(c, forWatch);
      }
    }
  };
  /** WATCH: start watching (first message) or move to another watched space. */
  const watch = (c: Conn, m: Extract<LiveClientMessage, { t: 'watch' }>, t: number): void => {
    if (!on('PB_WATCH') || !on('PB_PRESENCE') || (m.space === 'park' && !on('PB_PARK'))) return refuse(c, 'space_closed', LIVE_CLOSE.off);
    if (!c.watcher) {
      if (m.v < LIVE_PROTOCOL_VERSION) return refuse(c, 'too_old');
      let all = 0;
      let fromIp = 0;
      for (const o of conns) {
        if (o === c || !o.watcher) continue;
        all++;
        if (o.ip === c.ip) fromIp++;
      }
      if (all >= config.watchMax || fromIp >= config.watchPerIp) return refuse(c, 'server_full');
      c.watcher = true;
      // NEWCOMERS: a look with the first watch (and the switch on) = this socket may be seen; the look is kept for space changes.
      if (m.look && on('PB_NEWCOMERS')) c.newcomerLook = m.look;
      send(c, c.newcomerLook ? { t: 'hello', you: c.sid, v: LIVE_PROTOCOL_VERSION, watch: true, newcomer: true } : { t: 'hello', you: c.sid, v: LIVE_PROTOCOL_VERSION, watch: true });
    } else if (t - c.switchedAt < LIVE_WATCH_GAP_MS) return; // a fast switcher is dropped quietly
    else if (c.newcomerLook && m.look) c.newcomerLook = m.look; // a changed outfit comes with the next place
    c.watchedAt = t;
    c.switchedAt = t;
    const s = spaceFor(m.space, 0);
    if (!s) return send(c, { t: 'error', code: 'no_space' });
    leaveNewcomer(c);
    c.watch = s;
    joinNewcomer(c, s, t);
    const state = watcherView({ t: 'space_state', space: s.def.id, members: s.views(), at: t });
    if (state) send(c, state);
  };
  /** NEWCOMERS: stand in the watched space when the switch is on and the caps allow (else it simply stays a watcher there). */
  const joinNewcomer = (c: Conn, s: LiveSpace, t: number): void => {
    if (!c.newcomerLook || !on('PB_NEWCOMERS')) return;
    let all = 0;
    let fromIp = 0;
    for (const o of conns) {
      if (o === c || !o.newcomerIn) continue;
      all++;
      if (o.ip === c.ip) fromIp++;
    }
    if (all >= config.newcomerMax || fromIp >= config.newcomerPerIp) return;
    const r = s.joinNewcomer({ sid: c.sid, look: looks.forNewcomer(c.newcomerLook) }, t, LIVE_NEWCOMER_SPACE_MAX);
    if (!r.ok) return;
    c.newcomerIn = true;
    broadcast(s, { t: 'joined', member: r.member }, c.sid);
  };
  /** NEWCOMERS: out of the watched space as a member (the socket stays a watcher). */
  const leaveNewcomer = (c: Conn): void => {
    const s = c.watch;
    if (!c.newcomerIn || !s) return;
    c.newcomerIn = false;
    s.leave(c.sid);
    broadcast(s, { t: 'left', sid: c.sid }, c.sid);
  };
  /** NEWCOMERS: a walk or sit of a newcomer member; anything it cannot do now is dropped quietly (no error: a watcher stops on one). */
  const newcomerMove = (c: Conn, m: Extract<LiveClientMessage, { t: 'walk' } | { t: 'sit' }>, t: number): void => {
    const s = c.watch;
    if (!c.newcomerIn || !s || !on('PB_NEWCOMERS')) return;
    c.watchedAt = t; // a newcomer walking about is not idle
    if (m.t === 'walk') {
      const r = s.walk(c.sid, { x: m.x, y: m.y }, t);
      if (r.ok) broadcast(s, { t: 'avatar_path', sid: c.sid, path: r.path, at: r.at });
      return;
    }
    const r = s.sit(c.sid, m.uid, m.index, t);
    if (!r.ok) return;
    broadcast(s, { t: 'avatar_path', sid: c.sid, path: r.path, at: r.at });
    broadcast(s, { t: 'sat', sid: c.sid, uid: m.uid, index: m.index, x: r.spot.x, y: r.spot.y, facing: r.spot.facing });
  };
  const refuse = (c: Conn, code: LiveErrorCode, closeCode: number = LIVE_CLOSE.policy): void => {
    if (c.closed) return;
    c.closed = true;
    send(c, { t: 'error', code });
    leaveNewcomer(c);
    leaveSpace(c);
    c.ws.close(closeCode, code);
    setTimeout(() => c.ws.terminate(), LIVE_CLOSE_WAIT_MS).unref(); // a client that does not close back
  };
  /** The admin's list of who is where. D5: never in the way of the players when the database cannot be written. */
  const mark = (c: Conn, space: LiveSpaceId | null): void => {
    const id = c.accountId;
    if (id !== null) safely('mark space', () => markSpace(db, id, c.sid, space));
  };
  const leaveSpace = (c: Conn): void => {
    const s = c.space;
    if (!s) return;
    c.space = null;
    s.leave(c.sid);
    mark(c, null);
    broadcast(s, { t: 'left', sid: c.sid });
    chat.left(c, s.def.id, now()); // AU-3: still reportable / mutable for a few minutes
    if (s.size === 0 && s.def.id.startsWith('room:')) {
      spaces.delete(s.def.id); // the data spaces (square, hotel) stay
      chat.dropSpace(s.def.id);
    }
  };

  const isRoom = (id: LiveSpaceId): boolean => id.startsWith('room:');
  /** S2: may this account be in that room space now (door open or the host, not blocked)? */
  const roomOk = (id: LiveSpaceId, accountId: number): boolean =>
    deps.roomOpen ? deps.roomOpen(id, accountId) : (deps.roomSpace?.(id, accountId) ?? null) !== null;

  const spaceFor = (id: LiveSpaceId, accountId: number): LiveSpace | null => {
    const hit = spaces.get(id);
    // A room that is live already is still checked for THIS account (a blocked visitor or a closed door never gets in).
    if (hit) return !isRoom(id) || roomOk(id, accountId) ? hit : null;
    const def = isRoom(id) ? (deps.roomSpace?.(id, accountId) ?? null) : liveSpaceDef(id);
    if (!def) return null;
    const s = new LiveSpace(def, isRoom(id) ? LIVE_ROOM_MAX : LIVE_SPACE_MAX);
    spaces.set(id, s);
    return s;
  };

  /** OPEN DOORS: the listed rooms open now for this member (public name + inside only). */
  const doors = (c: Conn, accountId: number, t: number): void => {
    if (t - c.doorsAt < LIVE_DOORS_GAP_MS) return; // a fast asker is dropped quietly
    c.doorsAt = t;
    if (!on('PB_DOORS') || !on('PB_PRESENCE') || !deps.listedHosts) return send(c, { t: 'doors', on: false, rows: [] });
    const online = new Map<number, Conn>();
    for (const o of conns) if (!o.closed && o.accountId !== null && !o.watcher && o.accountId !== accountId && o.name !== '') online.set(o.accountId, o);
    const hosts: DoorHost[] = [];
    for (const id of deps.listedHosts([...online.keys()])) {
      const h = online.get(id);
      if (!h) continue;
      const space = liveRoomId(h.name);
      const hidden = !space || c.mutes.has(id) || h.mutes.has(accountId) || !roomOk(space, accountId);
      hosts.push({ accountId: id, name: h.name, inside: space ? (spaces.get(space)?.size ?? 0) : 0, hidden });
    }
    send(c, { t: 'doors', on: true, rows: pickOpenDoors(hosts, accountId) });
  };

  /** Shows a member in the look it asked for (as far as its stored wardrobe goes); the others hear of a real change only. */
  const showLook = (c: Conn): void => {
    const member = c.space?.members.get(c.sid);
    if (!c.space || !member || !c.askedLook || c.accountId === null) return;
    const look = looks.forAccount(c.accountId, c.askedLook);
    if (JSON.stringify(look) === JSON.stringify(member.look)) return;
    member.look = look;
    broadcast(c.space, { t: 'joined', member: c.space.view(member) }, c.sid);
  };

  const handle = (c: Conn, m: LiveClientMessage, t: number): void => {
    if (c.accountId === null) {
      if (c.watcher) {
        // WATCH: read-only. Anything but watch / leave / ping is a breach and closes the socket.
        if (m.t === 'ping') return send(c, { t: 'pong', at: t });
        if (m.t === 'watch') return watch(c, m, t);
        if (m.t === 'leave') {
          leaveNewcomer(c);
          c.watch = null;
          return;
        }
        // NEWCOMERS: a granted newcomer may walk and sit (quietly dropped when it cannot now); for a plain watcher it stays a breach.
        if ((m.t === 'walk' || m.t === 'sit') && c.newcomerLook) return newcomerMove(c, m, t);
        return refuse(c, 'bad_message', LIVE_CLOSE.breach);
      }
      if (m.t === 'watch') return watch(c, m, t);
      if (m.t !== 'auth') return refuse(c, 'unauthorized');
      if (m.v < LIVE_PROTOCOL_VERSION) return refuse(c, 'too_old');
      const who = authenticate(db, m.token, config.sessionDays, t);
      if (!who) return refuse(c, 'unauthorized');
      if (who.guest) return refuse(c, 'guest_not_allowed');
      if (!config.openToAll && !isTester(db, who.accountId)) return refuse(c, 'not_tester');
      const name = getPublicName(db, who.accountId);
      if (!name) return refuse(c, 'no_public_name');
      // One socket per account: the older one goes.
      for (const o of conns) if (o !== c && o.accountId === who.accountId) refuse(o, 'replaced', LIVE_CLOSE.replaced);
      c.accountId = who.accountId;
      c.name = name;
      c.tokenHash = tokenHashOf(m.token);
      c.mutes = loadMutes(db, who.accountId);
      markOnline(db, who.accountId, c.sid, name, t);
      return send(c, { t: 'hello', you: c.sid, v: LIVE_PROTOCOL_VERSION, look: true });
    }
    switch (m.t) {
      case 'auth':
        return refuse(c, 'bad_message');
      case 'ping':
        return send(c, { t: 'pong', at: t });
      case 'join': {
        if (!on('PB_PRESENCE') || (m.space === 'park' && !on('PB_PARK'))) return send(c, { t: 'error', code: 'space_closed' });
        leaveSpace(c);
        // D2: 'no_space' and not 'busy': the client asks again by itself after it (liveSocket.ts JOIN_RETRY).
        if (!joinsPerAccount.take(String(c.accountId), t)) return send(c, { t: 'error', code: 'no_space', joinThrottled: true });
        const s = spaceFor(m.space, c.accountId);
        if (!s) return send(c, { t: 'error', code: 'no_space' });
        const r = s.join({ sid: c.sid, accountId: c.accountId, name: c.name, look: looks.forAccount(c.accountId, m.look) }, t);
        if (!r.ok) return send(c, { t: 'error', code: r.code });
        c.space = s;
        c.askedLook = m.look;
        mark(c, s.def.id);
        send(c, { t: 'space_state', space: s.def.id, members: s.views(), at: t });
        broadcast(s, { t: 'joined', member: r.member }, c.sid);
        return chat.joined(c);
      }
      case 'look':
        if (!c.space || t - c.lookAt < LIVE_LOOK_GAP_MS) return;
        c.lookAt = t;
        c.askedLook = m.look;
        return showLook(c);
      case 'leave':
        return leaveSpace(c);
      case 'walk': {
        if (!c.space) return send(c, { t: 'error', code: 'not_in_space' });
        const r = c.space.walk(c.sid, { x: m.x, y: m.y }, t);
        if (!r.ok) return send(c, { t: 'error', code: r.code });
        return broadcast(c.space, { t: 'avatar_path', sid: c.sid, path: r.path, at: r.at });
      }
      case 'sit': {
        if (!c.space) return send(c, { t: 'error', code: 'not_in_space' });
        const r = c.space.sit(c.sid, m.uid, m.index, t);
        if (!r.ok) return send(c, { t: 'error', code: r.code });
        broadcast(c.space, { t: 'avatar_path', sid: c.sid, path: r.path, at: r.at });
        return broadcast(c.space, { t: 'sat', sid: c.sid, uid: m.uid, index: m.index, x: r.spot.x, y: r.spot.y, facing: r.spot.facing });
      }
      case 'emote':
        if (c.space?.emote(c.sid, m.id, t)) broadcast(c.space, { t: 'emote', sid: c.sid, id: m.id });
        return;
      case 'chat':
        return chat.chat(c, m, t);
      case 'mute':
        return chat.mute(c, m, t);
      case 'report':
        return chat.report(c, m, t);
      case 'profile':
        return profiles.profile(c, m.sid, t);
      case 'doors':
        return doors(c, c.accountId, t);
    }
  };

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const t = now();
    const c: Conn = {
      ws, sid: nextSid++, accountId: null, name: '', bucket: { tokens: LIVE_MSG_PER_S, at: t }, breaches: 0, heard: t, opened: t, space: null,
      ip: ipKeyOf(req), tokenHash: '', acted: t, mutes: new Set(), closed: false, watcher: false, watch: null, watchedAt: t, switchedAt: t, doorsAt: -Infinity,
      newcomerLook: null, newcomerIn: false, askedLook: null, lookAt: -Infinity,
    };
    conns.add(c);
    ws.on('message', (data, isBinary) => {
      if (c.closed) return;
      const at = now();
      c.heard = at;
      const tk = takeToken(c.bucket, at);
      c.bucket = tk.bucket;
      const msg = !isBinary && tk.ok ? parseClientMessage(data.toString()) : null;
      if (!msg) {
        c.breaches++;
        if (c.breaches >= LIVE_BREACHES_CLOSE) return refuse(c, 'bad_message', LIVE_CLOSE.breach);
        if (tk.ok) send(c, { t: 'error', code: 'bad_message' }); // a rate drop is silent
        return;
      }
      if (msg.t !== 'ping' && msg.t !== 'doors') c.acted = at; // asking the doors list is not an action (idle drop)
      try {
        handle(c, msg, at);
      } catch (e) {
        // One bad moment (a DB lock past busy_timeout, a bug) must not take the whole server down; no message text is logged.
        console.error('live error', msg.t, e instanceof Error ? e.message : 'unknown');
        send(c, { t: 'error', code: 'bad_message' });
      }
    });
    ws.on('close', () => {
      conns.delete(c); // first: whatever fails below, this socket counts no more
      safely('close', () => {
        leaveNewcomer(c);
        c.watch = null;
        leaveSpace(c);
        if (c.accountId !== null) markOffline(db, c.accountId, c.sid);
      });
    });
    ws.on('error', () => ws.terminate());
  });

  const ipKeyOf = (req: IncomingMessage): string => hashIp(clientIp(req, config.trustProxy), config.ipKey);

  const reject = (socket: Duplex, status: number, text: string): void => {
    socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    socket.destroy();
  };

  const upgrade = (req: IncomingMessage, socket: Duplex, head: Buffer): void => {
    // S1 (audit 27 Dec): never parsed as a URL (a malformed one throws); anything but the exact path is refused.
    const path = (req.url ?? '').split('?')[0];
    if (path !== LIVE_WS_PATH || !on('PB_WS')) return reject(socket, 404, 'Not Found');
    const origin = req.headers.origin;
    if (typeof origin !== 'string' || !config.allowedOrigins.includes(origin)) return reject(socket, 403, 'Forbidden');
    if (conns.size >= LIVE_SOCKETS_MAX) return reject(socket, 503, 'Service Unavailable');
    // 7 Dec open use: a few sockets per IP and a few new ones a minute (one phone needs one; a family on one router a few).
    const ip = ipKeyOf(req);
    let fromIp = 0;
    for (const c of conns) if (c.ip === ip) fromIp++;
    if (fromIp >= config.wsPerIp || !upgradesPerIp.take(ip, now())) return reject(socket, 429, 'Too Many Requests');
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  };
  // Runs before any login: a throw or a socket error here would end the whole server for everyone.
  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    socket.on('error', () => socket.destroy());
    try {
      upgrade(req, socket, head);
    } catch (e) {
      console.error('upgrade error', e instanceof Error ? e.message : 'unknown');
      socket.destroy();
    }
  });

  /** S2: the host closed the door (or sent this visitor out): out of the room, the socket stays. */
  const checkRoom = (c: Conn): void => {
    if (!c.space || c.accountId === null || !isRoom(c.space.def.id) || roomOk(c.space.def.id, c.accountId)) return;
    send(c, { t: 'error', code: 'door_closed' });
    leaveSpace(c);
  };

  const sweep = (): void => safely('live sweep', () => {
    const t = now();
    const wsOn = on('PB_WS');
    const presenceOn = on('PB_PRESENCE');
    const parkOff = !on('PB_PARK');
    const newcomersOff = !on('PB_NEWCOMERS');
    if (t - lastPrune >= LIVE_PRUNE_MS) {
      lastPrune = t;
      safely('prune chat', () => pruneChat(db, t));
      safely('prune reports', () => pruneReports(db, t));
      upgradesPerIp.sweep(t);
      joinsPerAccount.sweep(t);
      chat.sweep(t); // AU-11: the chat report limiter
    }
    for (const c of [...conns]) safely('sweep socket', () => {
      if (c.closed) return;
      // 7 Dec open use: a logged-out, expired, banned or deleted account is dropped; a reset public name is asked again.
      const check = c.accountId === null ? null : liveSessionCheck(db, c.tokenHash, t);
      if (!wsOn) refuse(c, 'space_closed', LIVE_CLOSE.off);
      else if (c.watcher) {
        // WATCH: off with its switch (or presence), idle after LIVE_WATCH_IDLE_MS without a watch message, silent like any socket.
        if (!presenceOn || !on('PB_WATCH') || (parkOff && c.watch?.def.id === 'park')) refuse(c, 'space_closed', LIVE_CLOSE.off);
        else if (t - c.watchedAt > LIVE_WATCH_IDLE_MS) refuse(c, 'idle', LIVE_CLOSE.idle);
        else if (t - c.heard > LIVE_SILENCE_MS) refuse(c, 'bad_message', LIVE_CLOSE.silent);
        else if (newcomersOff) leaveNewcomer(c); // NEWCOMERS switched off: unseen again at once, still watching
      } else if (c.accountId === null && t - c.opened > LIVE_AUTH_MS) refuse(c, 'unauthorized', LIVE_CLOSE.silent);
      else if (check && !check.ok) refuse(c, 'unauthorized');
      else if (check?.ok && check.name !== c.name) refuse(c, 'no_public_name');
      else if (t - c.heard > LIVE_SILENCE_MS) refuse(c, 'bad_message', LIVE_CLOSE.silent);
      else if (t - c.acted > LIVE_IDLE_MS) refuse(c, 'idle', LIVE_CLOSE.idle);
      else if ((!presenceOn || (parkOff && c.space?.def.id === 'park')) && c.space) {
        send(c, { t: 'error', code: 'space_closed' });
        leaveSpace(c);
      } else checkRoom(c);
    });
  });
  const timer = setInterval(sweep, LIVE_SWEEP_MS);
  timer.unref();

  const closeAll = (): void => {
    clearInterval(timer);
    for (const c of conns) c.ws.terminate();
    conns.clear();
    wss.close();
  };

  return {
    sweep,
    checkRooms: () => {
      for (const c of [...conns]) safely('check room', () => checkRoom(c));
    },
    closeAll,
    get sockets() {
      return conns.size;
    },
    spaceSize: (id) => spaces.get(id)?.size ?? 0,
    watchers: (id) => {
      let n = 0;
      for (const c of conns) if (c.watch && c.watch.def.id === id) n++;
      return n;
    },
    newcomers: (id) => spaces.get(id)?.newcomers ?? 0,
    saveStored: (accountId) => {
      for (const c of conns) if (c.accountId === accountId) showLook(c);
    },
  };
}
