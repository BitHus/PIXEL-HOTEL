// CHAT BUS (2.19, NOTES 3D DRAWERS): the one stream of lines the chat drawer shows. Until the online lobby exists every line is LOCAL: your
// phrases and emotes (game/emotes3d.ts), guest talk in your tavern (tavern/tavernLife3d.ts 'say'), important system lines (level up, rare
// finds, the night card: the toasts of the 'good' kind) and what you type (a 'say' bubble over your own avatar). The lobby socket plugs
// in later with setOutbox (where a typed line goes) and post (lines that come in). Typed text always goes through the O3 chat filter
// (shared/src/net/chatFilter.ts): sanitizeText + filterChat, at most CHAT_TEXT_MAX characters. No DOM, no clock of its own.
import { CHAT_TEXT_MAX, filterChat, type ChatFilterReason, type Rank } from '@pixel-hotel/shared';

/** The line types, each with its own colour in the log. */
export type ChatKind = 'say' | 'emote' | 'guest' | 'system' | 'rare';

export interface ChatLine {
  id: number;
  kind: ChatKind;
  /** Who said it ('You', a guest); none for system lines. */
  who?: string;
  /** Only local input may go to the live socket. A display name is not an identity. */
  local?: boolean;
  text: string;
  /** ms (the caller's clock). */
  at: number;
}

export type ChatPost = Omit<ChatLine, 'id' | 'at'> & { at?: number };

/** What happened to a typed line: sent (maybe with words masked), or refused with the reason. */
export interface ChatSendResult {
  ok: boolean;
  /** The line as it went out (masked words as '*'), '' when refused. */
  text: string;
  reason: ChatFilterReason | null;
}

/** The log keeps this many lines (older ones drop off the top). */
export const CHAT_LOG_MAX = 100;

export interface ChatBus {
  /** Adds a line; returns it (null for an empty text). */
  post(l: ChatPost): ChatLine | null;
  readonly lines: readonly ChatLine[];
  clear(): void;
  onClear(fn: () => void): () => void;
  /** Listens for new lines; returns the unsubscribe. */
  on(fn: (l: ChatLine) => void): () => void;
  /** Sends a typed line: filtered, then handed to the outbox and posted as your own 'say' line. */
  send(raw: string): ChatSendResult;
  /** Where a typed line goes (local: the bubble over your avatar; later: the lobby socket). */
  setOutbox(fn: (text: string) => void): void;
}

/** The player-facing words for a refused line. */
export function chatRefusedText(reason: ChatFilterReason | null): string {
  switch (reason) {
    case 'empty':
      return 'Type something first.';
    case 'too_long':
      return `At most ${CHAT_TEXT_MAX} letters.`;
    case 'link':
      return 'Links are not allowed in chat.';
    case 'contact':
      return 'Keep personal details to yourself: no names on other apps, numbers, ages or addresses.';
    default:
      return 'That cannot be sent.';
  }
}

export function createChatBus(now: () => number, me = 'You'): ChatBus {
  const lines: ChatLine[] = [];
  const listeners = new Set<(l: ChatLine) => void>();
  const clearListeners = new Set<() => void>();
  let next = 1;
  let outbox: (text: string) => void = () => {};
  const post = (l: ChatPost): ChatLine | null => {
    const text = l.text.trim();
    if (text === '') return null;
    const line: ChatLine = { ...l, id: next++, text, at: l.at ?? now() };
    lines.push(line);
    if (lines.length > CHAT_LOG_MAX) lines.splice(0, lines.length - CHAT_LOG_MAX);
    for (const fn of listeners) fn(line);
    return line;
  };
  return {
    post,
    clear() {
      lines.length = 0;
      // Even an empty log can have an unsent draft.
      for (const fn of clearListeners) fn();
    },
    onClear(fn) {
      clearListeners.add(fn);
      return () => clearListeners.delete(fn);
    },
    get lines() {
      return lines;
    },
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    send(raw) {
      const r = filterChat(raw, { max: CHAT_TEXT_MAX });
      // A blocked word is masked, the rest of the line goes (the filter's 'blocked' text); every other refusal sends nothing.
      if (!r.ok && r.reason !== 'blocked') return { ok: false, text: '', reason: r.reason };
      outbox(r.text);
      post({ kind: 'say', who: me, text: r.text, local: true });
      return { ok: true, text: r.text, reason: r.reason };
    },
    setOutbox(fn) {
      outbox = fn;
    },
  };
}

/** The system line for a find with rare or better items ("Found: Ruby x2, Moon chair"), or null when nothing is rare. */
export function rareFindText(gains: readonly { itemId: string; count: number; rank: Rank }[], nameOf: (id: string) => string | null): string | null {
  const parts = gains
    .filter((g) => g.rank !== 'common' && g.count > 0)
    .map((g) => {
      const n = nameOf(g.itemId);
      return n === null ? null : g.count > 1 ? `${n} x${g.count}` : n;
    })
    .filter((x): x is string => x !== null);
  return parts.length === 0 ? null : `Found: ${parts.join(', ')}`;
}
