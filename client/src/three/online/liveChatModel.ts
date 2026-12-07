// S3 LIVE CHAT, the pure client part (no DOM, no three.js, no clock of its own): is chat on (the server's PB_CHAT, from /api/health
// flags at every hello, and off again on a chat_refused 'off'), the last line of every member (for the bubble over the head and for a
// report's lineId), who I muted (the server's mute_state), and the texts for refusals and reports. The server owns every rule
// (filter, slow mode, repeat, mutes, auto-mute); this only shows what it says.
import { CHAT_REPORT_KINDS, readingMs, type ChatRefusal, type ChatReportKind, type LiveServerMessage } from '@pixel-hotel/shared';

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
      return 'That line cannot be sent.';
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

/** The chat state of the joined space. */
export class LiveChatModel {
  /** The server has chat on (PB_CHAT). False = everything chat stays hidden. */
  on = false;
  private readonly said = new Map<number, SaidLine>();
  private readonly muted = new Set<number>();
  private readonly reportedSids = new Set<number>();

  /**
   * Applies a server message. Returns the line to log ({ who, text }) for an incoming chat line from someone else, else null.
   * `you` = my own sid (my lines are already in the log: I typed them).
   */
  apply(m: LiveServerMessage, you: number | null, now: number): { who: string; text: string; sid: number } | null {
    switch (m.t) {
      case 'space_state':
        this.said.clear();
        return null;
      case 'left':
        this.said.delete(m.sid);
        return null;
      case 'chat':
        if (m.sid === you || this.muted.has(m.sid)) return null;
        this.on = true;
        this.said.set(m.sid, { lineId: m.lineId, text: m.text, until: now + readingMs(m.text) });
        return { who: m.name, text: m.text, sid: m.sid };
      case 'chat_refused':
        if (m.reason === 'off') this.on = false;
        return null;
      case 'mute_state':
        if (m.on) {
          this.muted.add(m.sid);
          this.said.delete(m.sid);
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
    return this.said.get(sid)?.lineId;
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
  }
}
