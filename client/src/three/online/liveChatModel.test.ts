import { describe, expect, it } from 'vitest';
import { chatOnFromHealth, chatRefusalText, LiveChatModel, REPORT_KINDS, REPORT_LABELS } from './liveChatModel.ts';

const line = (sid: number, lineId: number, text: string) => ({ t: 'chat' as const, sid, lineId, name: `P${sid}`, text, at: 0 });

describe('live chat model (S3 client)', () => {
  it('chat is on only when the health flags list PB_CHAT', () => {
    expect(chatOnFromHealth({ flags: ['PB_WS', 'PB_PRESENCE'] })).toBe(false);
    expect(chatOnFromHealth({ flags: ['PB_WS', 'PB_CHAT'] })).toBe(true);
    expect(chatOnFromHealth(null)).toBe(false);
    expect(chatOnFromHealth({})).toBe(false);
  });

  it('logs lines of others, never my own echo; bubbles end after the reading time', () => {
    const m = new LiveChatModel();
    expect(m.apply(line(1, 10, 'hello'), 1, 0)).toBeNull();
    expect(m.apply(line(2, 11, 'hi there'), 1, 0)).toEqual({ who: 'P2', text: 'hi there', sid: 2 });
    expect(m.bubble(2, 100)).toBe('hi there');
    expect(m.bubble(2, 60_000)).toBeNull();
    expect(m.lastLineId(2)).toBe(11);
    m.apply({ t: 'left', sid: 2 }, 1, 0);
    expect(m.lastLineId(2)).toBeUndefined();
  });

  it('a mute hides the member lines and bubble; unmute shows new lines again', () => {
    const m = new LiveChatModel();
    m.apply(line(2, 11, 'one'), 1, 0);
    m.apply({ t: 'mute_state', sid: 2, on: true }, 1, 0);
    expect(m.isMuted(2)).toBe(true);
    expect(m.bubble(2, 1)).toBeNull();
    expect(m.apply(line(2, 12, 'two'), 1, 0)).toBeNull();
    m.apply({ t: 'mute_state', sid: 2, on: false }, 1, 0);
    expect(m.apply(line(2, 13, 'three'), 1, 0)?.text).toBe('three');
  });

  it("chat_refused 'off' turns chat off; reported is remembered", () => {
    const m = new LiveChatModel();
    m.on = true;
    m.apply({ t: 'chat_refused', reason: 'slow' }, 1, 0);
    expect(m.on).toBe(true);
    m.apply({ t: 'chat_refused', reason: 'off' }, 1, 0);
    expect(m.on).toBe(false);
    m.apply({ t: 'reported', sid: 4 }, 1, 0);
    expect(m.reported(4)).toBe(true);
  });

  it('refusal texts and every report kind has a label', () => {
    expect(chatRefusalText('muted', 5 * 60_000, 0)).toMatch(/5 more minutes/);
    expect(chatRefusalText('muted', undefined, 0)).toMatch(/a while/);
    expect(chatRefusalText('slow', undefined, 0)).toMatch(/Slow/);
    for (const k of REPORT_KINDS) expect(REPORT_LABELS[k].length).toBeGreaterThan(0);
  });
});
