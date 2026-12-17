import { describe, expect, it } from 'vitest';
import type { ToastAction } from '../../ui/toast.ts';
import { setupRehearsal } from './rehearsal.ts';

const piece = (typeId: string, uid: number) => ({ typeId, uid, roomId: 7, ownerId: 2, x: uid });
const stand = piece('song_stand', 1);
const drum = piece('hand_drum', 2);
const lute = piece('lute_stand', 3);
const bell = piece('applause_bell', 4);

function fixture(items = [stand, drum, lute]) {
  const ui = { text: '', action: undefined as ToastAction | undefined, owner: 2 as number | null };
  let now = 0;
  const heard: number[] = [];
  const game = setupRehearsal({
    items: () => items, owner: () => ui.owner, random: () => 0, now: () => now,
    toast: (text, action) => { ui.text = String(text); ui.action = action; },
    sound: uid => heard.push(uid),
  });
  const advance = (n: number) => {
    for (let i = 0; i < n; i++) { now += 1200; game.tick(); }
  };
  return { game, ui, advance, heard, items };
}

describe('solo rehearsal', () => {
  it('requires two different owned instruments in the room and an explicit start', () => {
    const { game, ui, items, heard, advance } = fixture([stand, drum, piece('hand_drum', 5), bell,
      { ...lute, roomId: 8 }, { ...lute, ownerId: 3 }]);
    expect(game.offer(stand, 0)).toBe(false);
    items.push(lute);
    expect(game.offer(stand, 2000)).toBe(true);
    expect(ui.action?.label).toBe('Rehearse');
    expect(game.play(drum, [])).toBe(false);
    ui.action!.run();
    advance(1);
    expect(heard).toEqual([]);
    advance(1);
    expect(ui.text).toBe('1/2 · Drum');
    game.play(lute, []);
    advance(2);
    expect(heard).toEqual([2, 3]);
    expect(ui.text).toBe('Your turn · 0/2');
  });

  it.each([false, true])('retries the same phrase and finishes before an optional bell (bell %s)', withBell => {
    const { game, ui, advance, heard, items } = fixture();
    if (withBell) items.push(bell);
    game.offer(stand, 0);
    ui.action!.run();
    advance(3);
    game.play(lute, []);
    expect(ui.text).toContain('Try again');
    for (const phrase of [[drum, lute], [drum, lute, drum], [drum, lute, drum, drum]]) {
      advance(phrase.length + 1);
      expect(heard.slice(-phrase.length)).toEqual(phrase.map(p => p.uid));
      for (const p of phrase) expect(game.play(p, [])).toBe(true);
    }
    expect(ui.text).toBe(withBell ? 'Bravo! Ring the bell!' : 'Bravo! 3 rounds complete.');
    expect(game.play(bell, [])).toBe(false);
    expect(game.play(drum, [])).toBe(false);
  });

  it('drops stale offers, stops on a room switch, missing piece or explicit stop', () => {
    for (const reason of ['offer', 'switch', 'missing', 'stop']) {
      const { game, ui, items, advance, heard } = fixture();
      game.offer(stand, 0);
      const start = ui.action!.run;
      if (reason !== 'offer') start();
      if (reason === 'missing') items.pop();
      else if (reason === 'stop') ui.action!.run();
      else ui.owner = null;
      advance(1);
      ui.owner = 2;
      start();
      advance(4);
      expect(heard).toEqual([]);
      expect(game.play(drum, [])).toBe(false);
    }
  });
});
