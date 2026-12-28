// WATCH THE SQUARE (owner L20): the read-only watch message and what a watcher may receive.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { START_LOOK } from '../config.ts';
import { isWatchSpace, parseClientMessage, watcherView, type LiveMember, type LiveServerMessage } from './live.ts';

const member = (sid: number, name: string): LiveMember => ({ sid, name, look: START_LOOK, path: [{ x: 1, y: 2 }], at: 5, facing: 'down', seat: null });

describe('watch message', () => {
  it('only the square and the Grand Hotel can be watched, never a room', () => {
    expect(parseClientMessage(JSON.stringify({ t: 'watch', space: 'square', v: 1 }))).toEqual({ t: 'watch', space: 'square', v: 1 });
    expect(parseClientMessage(JSON.stringify({ t: 'watch', space: 'hotel', v: 1, token: 'x' }))).toEqual({ t: 'watch', space: 'hotel', v: 1 });
    expect(parseClientMessage(JSON.stringify({ t: 'watch', space: 'room:anna', v: 1 }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'watch', space: 'square' }))).toBeNull();
    expect(isWatchSpace('room:x')).toBe(false);
  });
});

describe('newcomer look on watch (owner 17 Dec)', () => {
  it('a valid look rides along; extra keys go', () => {
    const m = parseClientMessage(JSON.stringify({ t: 'watch', space: 'square', v: 1, look: { ...START_LOOK, junk: 1 } }));
    expect(m?.t === 'watch' && m.look?.top).toBe(START_LOOK.top);
    expect(m?.t === 'watch' && !!m.look && 'junk' in m.look).toBe(false);
  });
  it('a bad look is dropped (a plain watch), never a refused message', () => {
    for (const look of [{ ...START_LOOK, top: 'nope' }, 'x', 5, null, { ...START_LOOK, skin: 999 }]) {
      expect(parseClientMessage(JSON.stringify({ t: 'watch', space: 'hotel', v: 1, look }))).toEqual({ t: 'watch', space: 'hotel', v: 1 });
    }
  });
  it('property: any junk look never breaks the watch itself', () => {
    fc.assert(fc.property(fc.jsonValue(), (look) => parseClientMessage(JSON.stringify({ t: 'watch', space: 'park', v: 1, look }))?.t === 'watch'));
  });
  it('watcherView keeps the newcomer mark', () => {
    const j = watcherView({ t: 'joined', member: { ...member(4, ''), newcomer: true } });
    expect(j?.t === 'joined' && j.member.newcomer).toBe(true);
  });
});

describe('watcherView', () => {
  it('blanks every name and passes positions', () => {
    const s = watcherView({ t: 'space_state', space: 'square', members: [member(1, 'Anna'), member(2, 'Bob')], at: 9 });
    expect(s?.t === 'space_state' && s.members.map((m) => m.name)).toEqual(['', '']);
    expect(s?.t === 'space_state' && s.members[0]!.path).toEqual([{ x: 1, y: 2 }]);
    const j = watcherView({ t: 'joined', member: member(3, 'Cleo') });
    expect(j?.t === 'joined' && j.member.name).toBe('');
    expect(watcherView({ t: 'avatar_path', sid: 1, path: [{ x: 0, y: 0 }], at: 1 })?.t).toBe('avatar_path');
    expect(watcherView({ t: 'left', sid: 1 })?.t).toBe('left');
  });

  it('never passes chat, mutes, reports or profiles', () => {
    const none: LiveServerMessage[] = [
      { t: 'chat', sid: 1, lineId: 1, name: 'Anna', text: 'hi', at: 1 },
      { t: 'chat_refused', reason: 'off' },
      { t: 'mute_state', sid: 1, on: true },
      { t: 'reported', sid: 1 },
      { t: 'report_refused', sid: 1, waitMs: 5 },
    ];
    for (const m of none) expect(watcherView(m)).toBeNull();
  });

  it('no name survives, whatever the members are called (property)', () => {
    fc.assert(
      fc.property(fc.array(fc.string({ minLength: 1, maxLength: 24 }), { maxLength: 30 }), (names) => {
        const out = watcherView({ t: 'space_state', space: 'hotel', members: names.map((n, i) => member(i + 1, n)), at: 0 });
        const text = JSON.stringify(out);
        return names.every((n) => !text.includes(`"name":${JSON.stringify(n)}`));
      }),
    );
  });

  it('does not change the original message (members still get names)', () => {
    const m: LiveServerMessage = { t: 'joined', member: member(3, 'Cleo') };
    watcherView(m);
    expect(m.t === 'joined' && m.member.name).toBe('Cleo');
  });
});
