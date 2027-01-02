import { describe, expect, it } from 'vitest';
import { CHAT_TEXT_MAX } from '@pixel-hotel/shared';
import { CHAT_LOG_MAX, chatRefusedText, createChatBus, rareFindText, type ChatLine } from './chatBus.ts';

describe('chat bus', () => {
  it('clears history and resets the drawer even for a draft without history', () => {
    const bus = createChatBus(() => 0);
    let draft = 'unfinished';
    bus.onClear(() => { draft = ''; });
    bus.send('hello');
    expect(bus.lines).toHaveLength(1);
    bus.clear();
    expect(bus.lines).toHaveLength(0);
    expect(draft).toBe('');
    draft = 'another draft';
    bus.clear();
    expect(draft).toBe('');
  });

  it('posts lines in order to the log and the listeners', () => {
    let t = 100;
    const bus = createChatBus(() => t);
    const seen: ChatLine[] = [];
    const off = bus.on((l) => seen.push(l));
    bus.post({ kind: 'system', text: 'Level 2!' });
    t = 200;
    bus.post({ kind: 'guest', who: 'Guest', text: '  Lovely ale.  ' });
    expect(bus.lines.map((l) => [l.kind, l.text, l.at])).toEqual([
      ['system', 'Level 2!', 100],
      ['guest', 'Lovely ale.', 200],
    ]);
    expect(seen).toHaveLength(2);
    off();
    bus.post({ kind: 'system', text: 'later' });
    expect(seen).toHaveLength(2);
    expect(bus.post({ kind: 'system', text: '   ' })).toBeNull();
  });

  it('keeps only the newest CHAT_LOG_MAX lines', () => {
    const bus = createChatBus(() => 0);
    for (let i = 0; i < CHAT_LOG_MAX + 5; i++) bus.post({ kind: 'system', text: `line ${i}` });
    expect(bus.lines).toHaveLength(CHAT_LOG_MAX);
    expect(bus.lines[0]?.text).toBe('line 5');
  });

  it('a typed line is cleaned, sent to the outbox and logged as your say', () => {
    const bus = createChatBus(() => 0);
    const out: string[] = [];
    bus.setOutbox((s) => out.push(s));
    const r = bus.send('  hello    tavern ​ ');
    expect(r).toEqual({ ok: true, text: 'hello tavern', reason: null });
    expect(out).toEqual(['hello tavern']);
    expect(bus.lines.at(-1)).toMatchObject({ kind: 'say', who: 'You', text: 'hello tavern' });
  });

  it('links, contact details, empty and long lines are refused and nothing is sent', () => {
    const bus = createChatBus(() => 0);
    const out: string[] = [];
    bus.setOutbox((s) => out.push(s));
    expect(bus.send('see www.example.com').reason).toBe('link');
    expect(bus.send('mail me a@b.com').reason).toBe('contact');
    expect(bus.send('   ').reason).toBe('empty');
    expect(bus.send('x'.repeat(CHAT_TEXT_MAX + 1)).reason).toBe('too_long');
    expect(out).toEqual([]);
    expect(bus.lines).toHaveLength(0);
    expect(chatRefusedText('link')).toMatch(/Links/);
  });

  it('a blocked word is masked and the line still goes', () => {
    const bus = createChatBus(() => 0);
    const out: string[] = [];
    bus.setOutbox((s) => out.push(s));
    const r = bus.send('you fuck off');
    expect(r.ok).toBe(true);
    expect(r.reason).toBe('blocked');
    expect(out[0]).toBe('you **** off');
    expect(bus.lines.at(-1)?.text).toBe('you **** off');
  });

  it('a find line names the rare and better items only', () => {
    const name = (id: string): string | null => (id === 'x' ? null : id.toUpperCase());
    expect(rareFindText([{ itemId: 'wood', count: 3, rank: 'common' }], name)).toBeNull();
    expect(
      rareFindText(
        [
          { itemId: 'wood', count: 3, rank: 'common' },
          { itemId: 'ruby', count: 2, rank: 'rare' },
          { itemId: 'crown', count: 1, rank: 'legendary' },
          { itemId: 'x', count: 1, rank: 'rare' },
        ],
        name,
      ),
    ).toBe('Found: RUBY x2, CROWN');
  });
});
