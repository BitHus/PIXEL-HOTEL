// THE LIVE HUB (S1, docs/PLAN-ONLINE-TEST-2ACC.md): the WebSocket at /ws on the same http server. Gates in order: flag PB_WS (else the
// upgrade is refused), origin in PB_ORIGINS, at most LIVE_SOCKETS_MAX sockets; then the FIRST message must be `auth` within LIVE_AUTH_MS:
// a session token (never a guest), the tester flag and a claimed public name. Joining a space needs PB_PRESENCE. Per socket a token
// bucket of LIVE_MSG_PER_S; a dropped or malformed message is a breach and LIVE_BREACHES_CLOSE breaches close the socket. One socket per
// account (a newer one replaces the older). The sweep (every 5 s) closes silent and unauthenticated sockets and empties every space at
// once when PB_PRESENCE goes off (kill switch, no restart). Members are known by a socket-scoped `sid`, never by account id or IP.

import {
  LIVE_AUTH_MS, LIVE_BREACHES_CLOSE, LIVE_MSG_MAX_BYTES, LIVE_MSG_PER_S, LIVE_PROTOCOL_VERSION, LIVE_ROOM_MAX, LIVE_SILENCE_MS, LIVE_SOCKETS_MAX, LIVE_SPACE_MAX, LIVE_WS_PATH,
  liveSpaceDef, parseClientMessage,
  takeToken, type LiveBucket, type LiveClientMessage, type LiveErrorCode, type LiveServerMessage, type LiveSpaceDef, type LiveSpaceId,
} from '@pixel-hotel/shared';
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { authenticate } from '../accounts.ts';
import type { ServerConfig } from '../config.ts';
import type { Db } from '../db.ts';
import { isOn } from '../flags.ts';
import { getPublicName } from '../rooms.ts';
import { isTester } from '../testers.ts';
import { LiveSpace } from './space.ts';

/** Close codes (4000+ = ours); an `error` message with the reason goes first. */
export const LIVE_CLOSE = { policy: 4001, breach: 4002, silent: 4003, replaced: 4004, off: 4005 } as const;
export const LIVE_SWEEP_MS = 5_000;

export interface LiveHubDeps {
  config: ServerConfig;
  db: Db;
  now: () => number;
  /** S2 hook: the live space of a visited room (`room:<key>`) for this visitor, or null (unknown, closed door, blocked). Not set = no rooms. */
  roomSpace?: (id: LiveSpaceId, accountId: number) => LiveSpaceDef | null;
  /** S2: may this account (still) be in that room space? Checked on every join of a room that is already live and by the sweep (a closed door or a block ejects). Not set = roomSpace decides. */
  roomOpen?: (id: LiveSpaceId, accountId: number) => boolean;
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
}

export interface LiveHub {
  /** Runs the timers' work (tests call it with their own clock). */
  sweep: () => void;
  /** Ends every socket (server shutdown). */
  closeAll: () => void;
  readonly sockets: number;
  spaceSize: (id: LiveSpaceId) => number;
}

export function attachLiveHub(server: Server, deps: LiveHubDeps): LiveHub {
  const { config, db, now } = deps;
  const wss = new WebSocketServer({ noServer: true, maxPayload: LIVE_MSG_MAX_BYTES });
  const conns = new Set<Conn>();
  const spaces = new Map<LiveSpaceId, LiveSpace>();
  let nextSid = 1;

  const on = (f: 'PB_WS' | 'PB_PRESENCE'): boolean => isOn(db, config.flagEnv, f);
  const send = (c: Conn, m: LiveServerMessage): void => {
    if (c.ws.readyState === c.ws.OPEN) c.ws.send(JSON.stringify(m));
  };
  const broadcast = (space: LiveSpace, m: LiveServerMessage, except: number | null = null): void => {
    for (const c of conns) if (c.space === space && c.sid !== except) send(c, m);
  };
  const refuse = (c: Conn, code: LiveErrorCode, closeCode: number = LIVE_CLOSE.policy): void => {
    send(c, { t: 'error', code });
    leaveSpace(c);
    c.ws.close(closeCode, code);
  };
  const leaveSpace = (c: Conn): void => {
    const s = c.space;
    if (!s) return;
    c.space = null;
    s.leave(c.sid);
    broadcast(s, { t: 'left', sid: c.sid });
    if (s.size === 0 && s.def.id.startsWith('room:')) spaces.delete(s.def.id); // the data spaces (square, hotel) stay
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

  const handle = (c: Conn, m: LiveClientMessage, t: number): void => {
    if (c.accountId === null) {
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
      return send(c, { t: 'hello', you: c.sid, v: LIVE_PROTOCOL_VERSION });
    }
    switch (m.t) {
      case 'auth':
        return refuse(c, 'bad_message');
      case 'ping':
        return send(c, { t: 'pong', at: t });
      case 'join': {
        if (!on('PB_PRESENCE')) return send(c, { t: 'error', code: 'space_closed' });
        leaveSpace(c);
        const s = spaceFor(m.space, c.accountId);
        if (!s) return send(c, { t: 'error', code: 'no_space' });
        const r = s.join({ sid: c.sid, accountId: c.accountId, name: c.name, look: m.look }, t);
        if (!r.ok) return send(c, { t: 'error', code: r.code });
        c.space = s;
        send(c, { t: 'space_state', space: s.def.id, members: s.views(), at: t });
        return broadcast(s, { t: 'joined', member: r.member }, c.sid);
      }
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
    }
  };

  wss.on('connection', (ws: WebSocket) => {
    const t = now();
    const c: Conn = { ws, sid: nextSid++, accountId: null, name: '', bucket: { tokens: LIVE_MSG_PER_S, at: t }, breaches: 0, heard: t, opened: t, space: null };
    conns.add(c);
    ws.on('message', (data, isBinary) => {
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
      handle(c, msg, at);
    });
    ws.on('close', () => {
      leaveSpace(c);
      conns.delete(c);
    });
    ws.on('error', () => ws.terminate());
  });

  const reject = (socket: Duplex, status: number, text: string): void => {
    socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    socket.destroy();
  };

  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const path = new URL(req.url ?? '/', 'http://x').pathname;
    if (path !== LIVE_WS_PATH || !on('PB_WS')) return reject(socket, 404, 'Not Found');
    const origin = req.headers.origin;
    if (typeof origin !== 'string' || !config.allowedOrigins.includes(origin)) return reject(socket, 403, 'Forbidden');
    if (conns.size >= LIVE_SOCKETS_MAX) return reject(socket, 503, 'Service Unavailable');
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  const sweep = (): void => {
    const t = now();
    const wsOn = on('PB_WS');
    const presenceOn = on('PB_PRESENCE');
    for (const c of [...conns]) {
      if (!wsOn) refuse(c, 'space_closed', LIVE_CLOSE.off);
      else if (c.accountId === null && t - c.opened > LIVE_AUTH_MS) refuse(c, 'unauthorized', LIVE_CLOSE.silent);
      else if (t - c.heard > LIVE_SILENCE_MS) refuse(c, 'bad_message', LIVE_CLOSE.silent);
      else if (!presenceOn && c.space) {
        send(c, { t: 'error', code: 'space_closed' });
        leaveSpace(c);
      } else if (c.space && c.accountId !== null && isRoom(c.space.def.id) && !roomOk(c.space.def.id, c.accountId)) {
        // S2: the host closed the door (or blocked this visitor): out of the room, the socket stays.
        send(c, { t: 'error', code: 'door_closed' });
        leaveSpace(c);
      }
    }
  };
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
    closeAll,
    get sockets() {
      return conns.size;
    },
    spaceSize: (id) => spaces.get(id)?.size ?? 0,
  };
}
