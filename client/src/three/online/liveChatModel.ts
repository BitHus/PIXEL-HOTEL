// S3 LIVE CHAT, the pure client part (no DOM, no three.js, no clock of its own): is chat on (the server's PB_CHAT, from /api/health
// flags at every hello, and off again on a chat_refused 'off'), the last line of every member (for the bubble over the head and for a
// report's lineId), who I muted (the server's mute_state), and the texts for refusals and reports. The server owns every rule
// (filter, slow mode, repeat, mutes, auto-mute); this only shows what it says.
import { CHAT_REPORT_KINDS, LIVE_REPORT_LEFT_MS, readingMs, type ChatRefusal, type ChatReportKind, type LiveServerMessage } from '@pixel-hotel/shared';

/** The words on the Report buttons. */
export const REPORT_LABELS: Record<ChatReportKind, string> = {
  rude: 'Rude or mean',
  spam: 'Spam',
  unsafe: 'Unsafe (asks for contact, age, meeting up)',
  name: 'Bad name',
  other: 'Something else',
};
export const REPORT_KINDS: readonly ChatReportKind[] = CHAT_REPORT_KINDS;

/** The sender's note for a line the server did not send. */
export function chatRefusalText(reason: ChatRefusal, until: number | undefined, now: number): string {
  switch (reason) {
    case 'off':
      return 'Chat is off right now.';
    case 'not_in_space':
      return 'Go to the castle square or the Grand Hotel to chat with others.';
    case 'filtered':
      return 'Not sent. Keep it friendly, and keep personal details and links to yourself.';
    case 'host_away':
      return 'You can chat here when the host is in the room.';
    case 'slow':
      return 'Slow down a little.';
    case 'repeat':
      return 'You said that already.';
    case 'muted': {
      if (until === undefined || until <= now) return 'You cannot chat for a while.';
      const mins = Math.max(1, Math.ceil((until - now) / 60_000));
      return `You cannot chat for ${mins} more minute${mins === 1 ? '' : 's'}.`;
    }
    default:
      return 'That line cannot be sent.';
  }
}

/** Does the server's /api/health answer say chat is on? */
export function chatOnFromHealth(body: unknown): boolean {
  const flags = (body as { flags?: unknown } | null)?.flags;
  return Array.isArray(flags) && flags.includes('PB_CHAT');
}

export interface SaidLine {
  lineId: number;
  text: string;
  /** Client ms the bubble ends. */
  until: number;
}

/** At most this many 'left a moment ago' rows. */
const LEFT_LIST_MAX = 10;
/** Same non-empty visit limit as server/src/ws/chat.ts. */
const LEFT_ROOMS_KEEP = 5;

/** The chat state of the joined space. */
export class LiveChatModel {
  /** The server has chat on (PB_CHAT). False = everything chat stays hidden. */
  on = false;
  private readonly said = new Map<number, SaidLine>();
  private readonly muted = new Set<number>();
  private readonly reportedSids = new Set<number>();
  /** Presence has already removed a leaver by the time chat receives 'left'. */
  private readonly names = new Map<number, string>();
  /** AU-3: members who left this space lately (still reportable / mutable for LIVE_REPORT_LEFT_MS; the server checks again). */
  private readonly gone = new Map<number, { name: string; lineId: number | undefined; at: number }>();

  /** Newest first. Each visit has its own report deadline, even when we meet someone twice. */
  private leftRooms: { at: number; people: Map<number, { name: string; lineId: number | undefined }> }[] = [];

  private expireRooms(now: number): void {
    this.leftRooms = this.leftRooms.filter((room) => now - room.at <= LIVE_REPORT_LEFT_MS);
  }

  /** Call BEFORE clear() when a visited room ends: the others there now, and who left it lately, stay reportable. */
  noteRoomLeft(others: readonly { sid: number; name: string }[], now: number): void {
    this.expireRooms(now);
    const people = new Map<number, { name: string; lineId: number | undefined }>();
    for (const { sid, name } of [...others, ...this.leftLately(now)]) {
      if (!people.has(sid)) people.set(sid, { name, lineId: this.said.get(sid)?.lineId ?? this.gone.get(sid)?.lineId });
    }
    if (!people.size) return;
    this.leftRooms.unshift({ at: now, people });
    if (this.leftRooms.length > LEFT_ROOMS_KEEP) this.leftRooms.pop();
  }

  /** One row per contact for Mute / Report, with their most recent name. */
  metLately(now: number): { sid: number; name: string }[] {
    this.expireRooms(now);
    const names = new Map<number, string>();
    for (const { people } of this.leftRooms) {
      for (const [sid, { name }] of people) if (!names.has(sid)) names.set(sid, name);
    }
    return [...names].map(([sid, name]) => ({ sid, name }));
  }

  /** Another account signs in, or out: nobody of the room before. */
  forgetRoom(): void {
    this.leftRooms = [];
  }

  /** Remember the leaver before dropping the last line. */
  noteLeft(sid: number, name: string | null, now: number): void {
    const n = name ?? this.names.get(sid);
    if (!n) return;
    this.gone.set(sid, { name: n, lineId: this.said.get(sid)?.lineId, at: now });
    for (const [k, g] of this.gone) if (now - g.at > LIVE_REPORT_LEFT_MS) this.gone.delete(k);
    while (this.gone.size > LEFT_LIST_MAX) this.gone.delete(this.gone.keys().next().value as number);
  }

  /** AU-3: who left a moment ago (newest first), for Mute / Report on the Online card. */
  leftLately(now: number): { sid: number; name: string }[] {
    return [...this.gone]
      .filter(([, g]) => now - g.at <= LIVE_REPORT_LEFT_MS)
      .reverse()
      .map(([sid, g]) => ({ sid, name: g.name }));
  }

  /**
   * Applies a server message. Returns the line to log ({ who, text }) for an incoming chat line from someone else, else null.
   * `you` = my own sid (my lines are already in the log: I typed them).
   */
  apply(m: LiveServerMessage, you: number | null, now: number): { who: string; text: string; sid: number } | null {
    switch (m.t) {
      case 'hello':
        // Members are known by connection number, and those start again with the server: never carry them into a new connection.
        // The server sends the own mutes again after each join.
        this.muted.clear();
        this.reportedSids.clear();
        this.forgetRoom();
        return null;
      case 'space_state':
        this.said.clear();
        this.gone.clear();
        this.names.clear();
        for (const p of m.members) if (p.sid !== you && !p.newcomer && p.name) this.names.set(p.sid, p.name);
        return null;
      case 'joined':
        if (m.member.sid !== you && !m.member.newcomer && m.member.name) this.names.set(m.member.sid, m.member.name);
        this.gone.delete(m.member.sid);
        return null;
      case 'left':
        this.names.delete(m.sid);
        this.said.delete(m.sid);
        return null;
      case 'chat':
        if (m.sid === you || this.muted.has(m.sid)) return null;
        this.on = true;
        this.said.set(m.sid, { lineId: m.lineId, text: m.text, until: now + readingMs(m.text) });
        this.names.set(m.sid, m.name);
        return { who: m.name, text: m.text, sid: m.sid };
      case 'chat_refused':
        if (m.reason === 'off') this.on = false;
        return null;
      case 'mute_state':
        if (m.on) {
          this.muted.add(m.sid);
          const last = this.said.get(m.sid);
          if (last) last.until = now; // Keep lineId for reports, never revive the bubble on unmute.
        } else this.muted.delete(m.sid);
        return null;
      case 'reported':
        this.reportedSids.add(m.sid);
        return null;
      default:
        return null;
    }
  }

  /** The bubble over a member now (null when none or ended). */
  bubble(sid: number, now: number): string | null {
    const s = this.said.get(sid);
    return s && s.until > now ? s.text : null;
  }

  /** The last line of a member (for a report), or undefined. */
  lastLineId(sid: number): number | undefined {
    const current = this.said.get(sid)?.lineId ?? this.gone.get(sid)?.lineId;
    if (current !== undefined) return current;
    for (const { people } of this.leftRooms) {
      const lineId = people.get(sid)?.lineId;
      if (lineId !== undefined) return lineId;
    }
    return undefined;
  }

  isMuted(sid: number): boolean {
    return this.muted.has(sid);
  }

  reported(sid: number): boolean {
    return this.reportedSids.has(sid);
  }

  /** Leaving the space (or chat going off): lines and bubbles go; mutes stay (the server keeps them per account and re-sends them). */
  clear(): void {
    this.said.clear();
    this.gone.clear();
    this.names.clear();
  }
}
