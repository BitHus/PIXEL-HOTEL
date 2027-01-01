// S3 LIVE CHAT on the hub (docs/PLAN-ONLINE-TEST-2ACC.md S3; behind PB_CHAT, default OFF). Public lines in the member's current shared
// space only, no private messages; in a visited room only while its host is there. Per line: PB_CHAT on, in a space, no moderation mute, then the pure gate (filter, slow mode, repeat;
// shared/src/net/liveChat.ts). A refused line goes to NO ONE ('chat_refused' to the sender only). A sent line is logged (chat_log, 7 days,
// no IPs) and broadcast to the space except to members who muted the speaker. Mute = the player's own list (player_mutes, persists).
// Report = a row in reports with the last LIVE_CHAT_CONTEXT lines of the space (S6: a reported line that scrolled by comes from chat_log with
// the lines before it); 3 new reporters auto-mute the target 10 minutes (moderation.ts addChatReport).
// AU-3: a member who just LEFT stays reportable and mutable by its old sid for LIVE_REPORT_LEFT_MS (memory only: sid, account, name, time).

import {
  chatGate, LIVE_CHAT_CONTEXT, LIVE_CHAT_FILTERED_MAX, LIVE_CHAT_FILTERED_MS, LIVE_CHAT_WINDOW_MS, LIVE_LEFT_KEEP_MAX, LIVE_REPORT_LEFT_MS, LIVE_REPORTS_PER_DAY, LIVE_REPORTS_PER_MIN, liveRoomKey, liveRoomKeyOf, newChatGate, type ChatGateState, type LiveClientMessage, type LiveServerMessage,
} from '@pixel-hotel/shared';
import type { Db } from '../db.ts';
import { addChatReport, chatContext, chatLine, chatMutedUntil, logChat, setMute, type ContextLine } from '../moderation.ts';
import { RateLimiter } from '../rateLimit.ts';
import type { LiveSpace } from './space.ts';

export interface ChatConn {
  sid: number;
  accountId: number | null;
  name: string;
  space: LiveSpace | null;
  /** Account ids this member muted (loaded at auth). */
  mutes: Set<number>;
}

interface Line extends ContextLine {
  accountId: number;
}

export interface LiveChat {
  chat: (c: ChatConn, m: Extract<LiveClientMessage, { t: 'chat' }>, t: number) => void;
  mute: (c: ChatConn, m: Extract<LiveClientMessage, { t: 'mute' }>, t: number) => void;
  report: (c: ChatConn, m: Extract<LiveClientMessage, { t: 'report' }>, t: number) => void;
  /** After a join: tell the joiner which members it muted, and tell members who muted the joiner. */
  joined: (c: ChatConn) => void;
  /** AU-3: a member left this space (remembered LIVE_REPORT_LEFT_MS for report and mute). */
  left: (c: ChatConn, spaceId: string, t: number) => void;
  /** An emptied room space: its context lines go. */
  dropSpace: (id: string) => void;
  /** AU-11: forget report-limiter keys older than their window (the hub's prune tick). */
  sweep: (t: number) => void;
}

/** A visited room an account left lately (memory only). */
interface LeftRoom {
  space: string;
  at: number;
  /** sid -> account of everybody met there. */
  people: Map<number, number>;
  lines: Line[];
}
/** Rooms kept per account. */
const LEFT_ROOMS_KEEP = 5;

export function createLiveChat(deps: {
  db: Db;
  chatOn: () => boolean;
  conns: () => Iterable<ChatConn>;
  send: (c: ChatConn, m: LiveServerMessage) => void;
}): LiveChat {
  const { db, send } = deps;
  const recent = new Map<string, Line[]>();
  const reportsPerAccount = new RateLimiter(LIVE_REPORTS_PER_MIN, 60_000);
  const reportsPerDay = new RateLimiter(LIVE_REPORTS_PER_DAY, 86_400_000);
  /** S13: the pace of an account, not of a socket (reconnecting made it start over). */
  const gates = new Map<number, ChatGateState>();
  const filteredPerAccount = new RateLimiter(LIVE_CHAT_FILTERED_MAX, LIVE_CHAT_FILTERED_MS);
  const exists = db.prepare('SELECT 1 FROM accounts WHERE id = ?');
  /** AU-3: per space, members who left lately (bounded: LIVE_LEFT_KEEP_MAX per space, LIVE_REPORT_LEFT_MS each). */
  const gone = new Map<string, { sid: number; accountId: number; at: number }[]>();

  /**
   * SAFETY (28 Dec): per account, the visited rooms it left lately with who was there and the last lines. A host who closes the door or
   * sends a visitor out takes the visitor's space away (and an emptied room is dropped): the report must not go with it.
   */
  const leftRooms = new Map<number, LeftRoom[]>();

  /** A member of the asker's space now, one that left it less than LIVE_REPORT_LEFT_MS ago, or one from a room the asker left that lately. */
  function* allMet(c: ChatConn, sid: number, t: number): Generator<{ sid: number; accountId: number; space: string; lines: readonly Line[] }> {
    if (sid === c.sid) return;
    const id = c.space?.def.id;
    if (id !== undefined) {
      const met = (accountId: number) => ({ sid, accountId, space: id, lines: recent.get(id) ?? [] });
      for (const o of deps.conns()) if (o.sid === sid && o !== c && o.accountId !== null && o.space === c.space) yield met(o.accountId);
      const g = gone.get(id)?.find((x) => x.sid === sid && t - x.at <= LIVE_REPORT_LEFT_MS);
      if (g && g.accountId !== c.accountId) yield met(g.accountId);
    }
    for (const r of c.accountId === null ? [] : (leftRooms.get(c.accountId) ?? [])) {
      const accountId = t - r.at <= LIVE_REPORT_LEFT_MS ? r.people.get(sid) : undefined;
      if (accountId !== undefined && accountId !== c.accountId && exists.get(accountId)) yield { sid, accountId, space: r.space, lines: r.lines };
    }
  }
  /** Where they met: the place the reported line was said in (both may have walked on together since), else the first one. */
  const findMet = (c: ChatConn, sid: number, t: number, lineId?: number) => {
    const met = [...allMet(c, sid, t)];
    return (lineId === undefined ? undefined : met.find((o) => chatLine(db, lineId, o.space, o.accountId) !== null)) ?? met[0] ?? null;
  };

  return {
    sweep(t) {
      reportsPerAccount.sweep(t);
      reportsPerDay.sweep(t);
      filteredPerAccount.sweep(t);
      for (const [id, g] of gates) if (t - (g.sent.at(-1) ?? -Infinity) >= LIVE_CHAT_WINDOW_MS) gates.delete(id);
      for (const [id, list] of leftRooms) if (list.every((r) => t - r.at > LIVE_REPORT_LEFT_MS)) leftRooms.delete(id);
    },
    chat(c, m, t) {
      if (c.accountId === null) return;
      if (!deps.chatOn()) return send(c, { t: 'chat_refused', reason: 'off' });
      const space = c.space;
      if (!space) return send(c, { t: 'chat_refused', reason: 'not_in_space' });
      const hostKey = liveRoomKeyOf(space.def.id);
      if (hostKey !== null && ![...space.members.values()].some((o) => liveRoomKey(o.name) === hostKey)) return send(c, { t: 'chat_refused', reason: 'host_away' });
      const until = chatMutedUntil(db, c.accountId, t);
      if (until !== null) return send(c, { t: 'chat_refused', reason: 'muted', until });
      const who = String(c.accountId);
      if (filteredPerAccount.blocked(who, t)) return send(c, { t: 'chat_refused', reason: 'slow' });
      const g = chatGate(gates.get(c.accountId) ?? newChatGate(), m.text, t);
      gates.set(c.accountId, g.state);
      if (!g.ok && g.reason === 'filtered') filteredPerAccount.take(who, t);
      if (!g.ok) return send(c, { t: 'chat_refused', reason: g.reason });
      const id = space.def.id;
      const lineId = logChat(db, id, c.accountId, c.name, g.text, t);
      const list = recent.get(id) ?? [];
      list.push({ lineId, name: c.name, text: g.text, at: t, accountId: c.accountId });
      if (list.length > LIVE_CHAT_CONTEXT) list.splice(0, list.length - LIVE_CHAT_CONTEXT);
      recent.set(id, list);
      // Older clients resend any chat line labelled "You" as local input.
      // Disambiguate only the chat label, keeping the real name in moderation records.
      const name = c.name === 'You' ? 'You (player)' : c.name;
      const out: LiveServerMessage = { t: 'chat', sid: c.sid, lineId, name, text: g.text, at: t };
      for (const o of deps.conns()) if (o.space === space && !o.mutes.has(c.accountId)) send(o, out);
    },

    mute(c, m, t) {
      if (c.accountId === null) return;
      const o = findMet(c, m.sid, t);
      if (!o) return send(c, { t: 'error', code: 'no_member' });
      if (!setMute(db, c.accountId, o.accountId, m.on, t)) return send(c, { t: 'error', code: 'bad_message' });
      if (m.on) c.mutes.add(o.accountId);
      else c.mutes.delete(o.accountId);
      send(c, { t: 'mute_state', sid: o.sid, on: m.on });
    },

    report(c, m, t) {
      if (c.accountId === null) return send(c, { t: 'error', code: 'not_in_space' });
      const o = findMet(c, m.sid, t, m.lineId);
      if (!o) return send(c, { t: 'error', code: c.space ? 'no_member' : 'not_in_space' });
      const who = String(c.accountId);
      if (!reportsPerAccount.take(who, t) || !reportsPerDay.take(who, t)) {
        // A report flood is not stored; the player hears that it did not go out, and for how long.
        return send(c, { t: 'report_refused', sid: o.sid, waitMs: Math.max(reportsPerAccount.waitMs(who, t), reportsPerDay.waitMs(who, t)) });
      }
      const id = o.space;
      const lines = o.lines.filter((l) => exists.get(l.accountId) !== undefined); // S9: a deleted player's lines are gone
      const targetId = o.accountId;
      const note = m.lineId === undefined ? null : chatLine(db, m.lineId, id, targetId);
      const inView = lines.some((l) => l.lineId === m.lineId);
      const context: ContextLine[] = note !== null && !inView ? chatContext(db, m.lineId!, id, targetId, LIVE_CHAT_CONTEXT) : lines.map((l) => ({ lineId: l.lineId, name: l.name, text: l.text, at: l.at, ...(l.accountId === targetId ? { target: true } : {}) }));
      addChatReport(db, { reporterId: c.accountId, targetId, space: id, kind: m.kind, note: note ?? '', context }, t);
      send(c, { t: 'reported', sid: o.sid });
    },

    joined(c) {
      if (c.accountId === null || !c.space) return;
      for (const o of deps.conns()) {
        if (o === c || o.space !== c.space || o.accountId === null) continue;
        if (c.mutes.has(o.accountId)) send(c, { t: 'mute_state', sid: o.sid, on: true });
        if (o.mutes.has(c.accountId)) send(o, { t: 'mute_state', sid: c.sid, on: true });
      }
    },

    left(c, spaceId, t) {
      if (c.accountId === null) return;
      const list = (gone.get(spaceId) ?? []).filter((x) => x.sid !== c.sid && t - x.at <= LIVE_REPORT_LEFT_MS);
      list.push({ sid: c.sid, accountId: c.accountId, at: t });
      if (list.length > LIVE_LEFT_KEEP_MAX) list.splice(0, list.length - LIVE_LEFT_KEEP_MAX);
      gone.set(spaceId, list);
      if (!spaceId.startsWith('room:')) return;
      const people = new Map(list.filter((x) => x.accountId !== c.accountId).map((x) => [x.sid, x.accountId]));
      for (const o of deps.conns()) if (o !== c && o.accountId !== null && o.space?.def.id === spaceId) people.set(o.sid, o.accountId);
      if (people.size === 0) return;
      const mine = (leftRooms.get(c.accountId) ?? []).filter((r) => t - r.at <= LIVE_REPORT_LEFT_MS);
      leftRooms.set(c.accountId, [{ space: spaceId, at: t, people, lines: [...(recent.get(spaceId) ?? [])] }, ...mine].slice(0, LEFT_ROOMS_KEEP));
    },

    dropSpace(id) {
      recent.delete(id);
      gone.delete(id);
    },
  };
}
