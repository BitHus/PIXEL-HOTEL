// S3 LIVE CHAT on the hub (docs/PLAN-ONLINE-TEST-2ACC.md S3; behind PB_CHAT, default OFF). Public lines in the member's current shared
// space only, no private messages. Per line: PB_CHAT on, in a space, no moderation mute, then the pure gate (filter, slow mode, repeat;
// shared/src/net/liveChat.ts). A refused line goes to NO ONE ('chat_refused' to the sender only). A sent line is logged (chat_log, 7 days,
// no IPs) and broadcast to the space except to members who muted the speaker. Mute = the player's own list (player_mutes, persists).
// Report = a row in reports with the last LIVE_CHAT_CONTEXT lines of the space (S6: a reported line that scrolled by comes from chat_log with
// the lines before it); 3 new reporters auto-mute the target 10 minutes (moderation.ts addChatReport).
// AU-3: a member who just LEFT stays reportable and mutable by its old sid for LIVE_REPORT_LEFT_MS (memory only: sid, account, name, time).

import {
  chatGate, LIVE_CHAT_CONTEXT, LIVE_LEFT_KEEP_MAX, LIVE_REPORT_LEFT_MS, LIVE_REPORTS_PER_DAY, LIVE_REPORTS_PER_MIN, type ChatGateState, type LiveClientMessage, type LiveServerMessage,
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
  gate: ChatGateState;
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
  const exists = db.prepare('SELECT 1 FROM accounts WHERE id = ?');
  /** AU-3: per space, members who left lately (bounded: LIVE_LEFT_KEEP_MAX per space, LIVE_REPORT_LEFT_MS each). */
  const gone = new Map<string, { sid: number; accountId: number; at: number }[]>();

  /** A member of the reporter's space now, or one that left it less than LIVE_REPORT_LEFT_MS ago. */
  const findInSpace = (c: ChatConn, sid: number, t: number): { sid: number; accountId: number } | null => {
    for (const o of deps.conns()) if (o.sid === sid && o !== c && o.accountId !== null && o.space !== null && o.space === c.space) return { sid: o.sid, accountId: o.accountId };
    if (!c.space || sid === c.sid) return null;
    const g = gone.get(c.space.def.id)?.find((x) => x.sid === sid && t - x.at <= LIVE_REPORT_LEFT_MS);
    return g && g.accountId !== c.accountId ? { sid: g.sid, accountId: g.accountId } : null;
  };

  return {
    sweep(t) {
      reportsPerAccount.sweep(t);
      reportsPerDay.sweep(t);
    },
    chat(c, m, t) {
      if (c.accountId === null) return;
      if (!deps.chatOn()) return send(c, { t: 'chat_refused', reason: 'off' });
      const space = c.space;
      if (!space) return send(c, { t: 'chat_refused', reason: 'not_in_space' });
      const until = chatMutedUntil(db, c.accountId, t);
      if (until !== null) return send(c, { t: 'chat_refused', reason: 'muted', until });
      const g = chatGate(c.gate, m.text, t);
      c.gate = g.state;
      if (!g.ok) return send(c, { t: 'chat_refused', reason: g.reason });
      const id = space.def.id;
      const lineId = logChat(db, id, c.accountId, c.name, g.text, t);
      const list = recent.get(id) ?? [];
      list.push({ lineId, name: c.name, text: g.text, at: t, accountId: c.accountId });
      if (list.length > LIVE_CHAT_CONTEXT) list.splice(0, list.length - LIVE_CHAT_CONTEXT);
      recent.set(id, list);
      const out: LiveServerMessage = { t: 'chat', sid: c.sid, lineId, name: c.name, text: g.text, at: t };
      for (const o of deps.conns()) if (o.space === space && !o.mutes.has(c.accountId)) send(o, out);
    },

    mute(c, m, t) {
      if (c.accountId === null) return;
      const o = findInSpace(c, m.sid, t);
      if (!o) return send(c, { t: 'error', code: 'no_member' });
      if (!setMute(db, c.accountId, o.accountId, m.on, t)) return send(c, { t: 'error', code: 'bad_message' });
      if (m.on) c.mutes.add(o.accountId);
      else c.mutes.delete(o.accountId);
      send(c, { t: 'mute_state', sid: o.sid, on: m.on });
    },

    report(c, m, t) {
      if (c.accountId === null || !c.space) return send(c, { t: 'error', code: 'not_in_space' });
      const o = findInSpace(c, m.sid, t);
      if (!o) return send(c, { t: 'error', code: 'no_member' });
      if (!reportsPerAccount.take(String(c.accountId), t) || !reportsPerDay.take(String(c.accountId), t)) return; // quiet: a report flood is dropped
      const id = c.space.def.id;
      const lines = (recent.get(id) ?? []).filter((l) => exists.get(l.accountId) !== undefined); // S9: a deleted player's lines are gone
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
    },

    dropSpace(id) {
      recent.delete(id);
      gone.delete(id);
    },
  };
}
