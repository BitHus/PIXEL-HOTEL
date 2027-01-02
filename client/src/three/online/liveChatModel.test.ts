import { describe, expect, it } from 'vitest';
import { LIVE_REPORT_LEFT_MS } from '@pixel-hotel/shared';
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
    expect(m.lastLineId(2)).toBe(11);
    m.apply({ t: 'mute_state', sid: 2, on: false }, 1, 0);
    expect(m.bubble(2, 1)).toBeNull();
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

  it('27 DEC: a new connection forgets who was muted and reported by number (after a server restart the numbers belong to others)', () => {
    const m = new LiveChatModel();
    m.apply({ t: 'mute_state', sid: 2, on: true }, 1, 0);
    m.apply({ t: 'reported', sid: 3 }, 1, 0);
    m.apply({ t: 'hello', you: 9, v: 1 }, null, 0);
    expect([m.isMuted(2), m.reported(3)]).toEqual([false, false]);
    expect(m.apply(line(2, 12, 'hi'), 9, 0)?.text).toBe('hi');
  });

  it('refusal texts and every report kind has a label', () => {
    expect(chatRefusalText('muted', 5 * 60_000, 0)).toMatch(/5 more minutes/);
    expect(chatRefusalText('muted', undefined, 0)).toMatch(/a while/);
    expect(chatRefusalText('slow', undefined, 0)).toMatch(/Slow/);
    for (const k of REPORT_KINDS) expect(REPORT_LABELS[k].length).toBeGreaterThan(0);
  });

  it('AU-3: a member who left stays in the left-lately list (name, last line) for 5 minutes, newest first', () => {
    const m = new LiveChatModel();
    m.apply(line(4, 40, 'nasty'), 1, 0);
    m.noteLeft(4, null, 1_000); // no presence name: the chat name is used
    m.apply({ t: 'left', sid: 4 }, 1, 1_000);
    m.noteLeft(5, 'Quiet One', 2_000);
    expect(m.leftLately(3_000)).toEqual([{ sid: 5, name: 'Quiet One' }, { sid: 4, name: 'P4' }]);
    expect(m.lastLineId(4)).toBe(40);
    m.noteLeft(6, null, 2_000); // never spoke, no name: not listed
    expect(m.leftLately(3_000)).toHaveLength(2);
    expect(m.leftLately(1_000 + 5 * 60_000 + 1)).toEqual([{ sid: 5, name: 'Quiet One' }]);
    m.apply({ t: 'space_state', space: 'square', members: [], at: 0 } as never, 1, 4_000);
    expect(m.leftLately(4_000)).toEqual([]);
  });

  it('keeps earlier visits and their report lines until each visit expires, listing repeat contacts once', () => {
    const m = new LiveChatModel();
    m.apply(line(4, 40, 'nasty'), 1, 0);
    m.noteLeft(5, 'Quiet One', 0);
    m.noteRoomLeft([{ sid: 4, name: 'P4' }], 10);
    m.clear();
    const recent = [{ sid: 6, name: 'P6' }, { sid: 4, name: 'New name' }];
    m.noteRoomLeft(recent, 20);
    m.clear();
    expect(m.metLately(10 + LIVE_REPORT_LEFT_MS)).toEqual([...recent, { sid: 5, name: 'Quiet One' }]);
    expect(m.lastLineId(4)).toBe(40);
    expect(m.metLately(11 + LIVE_REPORT_LEFT_MS)).toEqual(recent);
    expect(m.lastLineId(4)).toBeUndefined();
    m.apply({ t: 'hello', you: 9, v: 1 }, null, 12 + LIVE_REPORT_LEFT_MS);
    expect(m.metLately(12 + LIVE_REPORT_LEFT_MS)).toEqual([]);
  });

  it('matches the server limit of five non-empty visits and forgets them on sign-out', () => {
    const m = new LiveChatModel();
    for (let sid = 2; sid <= 7; sid++) {
      m.noteRoomLeft([{ sid, name: `P${sid}` }], sid);
      m.clear();
    }
    m.noteRoomLeft([], 8);
    expect(m.metLately(9).map((p) => p.sid)).toEqual([7, 6, 5, 4, 3]);
    m.forgetRoom();
    expect(m.metLately(10)).toEqual([]);
  });

  it('the people of a visited room stay reportable for 5 minutes after it closed, also in the next space', () => {
    const m = new LiveChatModel();
    m.apply(line(4, 40, 'nasty'), 1, 0);
    m.noteLeft(5, 'Quiet One', 0);
    m.noteRoomLeft([{ sid: 4, name: 'P4' }], 1_000);
    m.clear();
    m.apply({ t: 'space_state', space: 'square', members: [], at: 0 } as never, 1, 2_000);
    expect(m.metLately(2_000)).toEqual([{ sid: 4, name: 'P4' }, { sid: 5, name: 'Quiet One' }]);
    expect(m.lastLineId(4)).toBe(40);
    m.noteRoomLeft([], 3_000); // my own empty room after it changes nothing
    expect(m.metLately(3_000)).toHaveLength(2);
    expect(m.metLately(1_001 + 5 * 60_000)).toEqual([]);
    m.apply({ t: 'hello', you: 9, v: 1 }, null, 4_000);
    expect(m.metLately(4_000)).toEqual([]);
  });
});
