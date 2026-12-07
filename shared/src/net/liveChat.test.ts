import { describe, expect, it } from 'vitest';
import { LIVE_CHAT_GAP_MS, LIVE_CHAT_RAW_MAX, LIVE_CHAT_WINDOW_MAX, LIVE_CHAT_WINDOW_MS, parseClientMessage } from './live.ts';
import { chatGate, newChatGate, plainForAdmin, type ChatGateState } from './liveChat.ts';

const send = (s: ChatGateState, text: string, at: number) => chatGate(s, text, at);

describe('S3 chat gate', () => {
  it('a clean line passes, cleaned', () => {
    const r = send(newChatGate(), '  hello   there ', 0);
    expect(r.ok && r.text).toBe('hello there');
  });
  it('links, contact details, blocked words and too long lines are refused for everyone (filtered)', () => {
    for (const bad of ['see www.example.com', 'my number is 0612345678', 'mail me a@b.com', 'fuck', 'x'.repeat(121), '']) {
      const r = send(newChatGate(), bad, 0);
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.reason).toBe('filtered');
    }
  });
  it('slow mode: one line per 1.5 s, and at most 6 per 10 s', () => {
    let s = newChatGate();
    const a = send(s, 'one', 0);
    s = a.state;
    const b = send(s, 'two', LIVE_CHAT_GAP_MS - 1);
    expect(b.ok).toBe(false);
    if (!b.ok) expect(b.reason).toBe('slow');
    let t = 0;
    s = newChatGate();
    let passed = 0;
    for (let i = 0; t < LIVE_CHAT_WINDOW_MS; i++, t += LIVE_CHAT_GAP_MS) {
      const r = send(s, `line ${i}`, t);
      s = r.state;
      if (r.ok) passed++;
    }
    expect(passed).toBe(LIVE_CHAT_WINDOW_MAX);
  });
  it('any 10 s window holds at most 6 lines (property over a long burst)', () => {
    let s = newChatGate();
    const times: number[] = [];
    for (let t = 0; t < 120_000; t += 250) {
      const r = send(s, `n${t}`, t);
      s = r.state;
      if (r.ok) times.push(t);
    }
    for (const t0 of times) expect(times.filter((t) => t >= t0 && t < t0 + LIVE_CHAT_WINDOW_MS).length).toBeLessThanOrEqual(LIVE_CHAT_WINDOW_MAX);
  });
  it('the 3rd identical line in a row is refused (repeat), another line resets it', () => {
    let s = newChatGate();
    let t = 0;
    const step = (text: string) => {
      const r = send(s, text, t);
      s = r.state;
      t += 2000;
      return r;
    };
    expect(step('hi').ok).toBe(true);
    expect(step('HI').ok).toBe(true);
    const third = step('hi');
    expect(!third.ok && third.reason).toBe('repeat');
    expect(step('other').ok).toBe(true);
    expect(step('hi').ok).toBe(true);
  });
  it('admin text: control, bidi and zero-width characters become spaces, length capped', () => {
    expect(plainForAdmin('a\u001b[31mred‮b​c\nd')).toBe('a [31mred b c d');
    expect(plainForAdmin('x'.repeat(10), 4)).toBe('xxxx...');
    expect(plainForAdmin(5)).toBe('');
  });
});

describe('S3 chat messages', () => {
  it('chat, mute and report parse; bad fields are refused', () => {
    expect(parseClientMessage(JSON.stringify({ t: 'chat', text: 'hi', extra: 1 }))).toEqual({ t: 'chat', text: 'hi' });
    expect(parseClientMessage(JSON.stringify({ t: 'chat', text: '' }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'chat', text: 'x'.repeat(LIVE_CHAT_RAW_MAX + 1) }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'chat', text: 5 }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'mute', sid: 3, on: true }))).toEqual({ t: 'mute', sid: 3, on: true });
    expect(parseClientMessage(JSON.stringify({ t: 'mute', sid: 0, on: true }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'mute', sid: 3, on: 'yes' }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'report', sid: 3, kind: 'rude', lineId: 9 }))).toEqual({ t: 'report', sid: 3, kind: 'rude', lineId: 9 });
    expect(parseClientMessage(JSON.stringify({ t: 'report', sid: 3, kind: 'spam' }))).toEqual({ t: 'report', sid: 3, kind: 'spam' });
    expect(parseClientMessage(JSON.stringify({ t: 'report', sid: 3, kind: 'hack' }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'report', sid: 3, kind: 'rude', lineId: -1 }))).toBeNull();
  });
});
