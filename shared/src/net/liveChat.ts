// S3 LIVE CHAT GATE (docs/PLAN-ONLINE-TEST-2ACC.md S3): the pure per-member check the server runs on every chat line, before the
// broadcast. Order: the word / link / contact filter (filterChat; a refused line is sent to NO ONE, not even masked), then SLOW MODE
// (one line per LIVE_CHAT_GAP_MS and LIVE_CHAT_WINDOW_MAX per LIVE_CHAT_WINDOW_MS), then the repeat guard (the LIVE_CHAT_REPEAT_MAX-th
// identical line in a row). Time is passed in. A refused line does not use up the slow-mode budget.

import { filterChat } from './chatFilter.ts';
import { LIVE_CHAT_GAP_MS, LIVE_CHAT_REPEAT_MAX, LIVE_CHAT_WINDOW_MAX, LIVE_CHAT_WINDOW_MS, type ChatRefusal } from './live.ts';

export interface ChatGateState {
  /** Times of the lines sent inside the window (oldest first). */
  sent: number[];
  /** The last sent line (lower case) and how many times in a row it was sent. */
  lastText: string;
  repeats: number;
}

export const newChatGate = (): ChatGateState => ({ sent: [], lastText: '', repeats: 0 });

export type ChatGateResult = { ok: true; text: string; state: ChatGateState } | { ok: false; reason: ChatRefusal; state: ChatGateState };

export function chatGate(state: ChatGateState, raw: unknown, now: number): ChatGateResult {
  const f = filterChat(raw);
  if (!f.ok) return { ok: false, reason: 'filtered', state };
  const sent = state.sent.filter((t) => now - t < LIVE_CHAT_WINDOW_MS);
  const last = sent[sent.length - 1];
  if ((last !== undefined && now - last < LIVE_CHAT_GAP_MS) || sent.length >= LIVE_CHAT_WINDOW_MAX) return { ok: false, reason: 'slow', state: { ...state, sent } };
  const key = f.text.toLowerCase();
  const repeats = key === state.lastText ? state.repeats + 1 : 1;
  if (repeats >= LIVE_CHAT_REPEAT_MAX) return { ok: false, reason: 'repeat', state: { ...state, sent } };
  return { ok: true, text: f.text, state: { sent: [...sent, now], lastText: key, repeats } };
}

/** Report / log text for an admin terminal: control and format characters (bidi, zero-width, escapes) become a space, at most `max` characters. */
export function plainForAdmin(v: unknown, max = 300): string {
  if (typeof v !== 'string') return '';
  const s = v.replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/gu, ' ').trim();
  return [...s].length > max ? `${[...s].slice(0, max).join('')}...` : s;
}
