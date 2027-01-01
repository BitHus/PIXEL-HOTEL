import { describe, expect, it } from 'vitest';
import { guestLook, type Guest, type Room, type TavernView } from '@pixel-hotel/shared';
import { guestAction } from '../tavern/guestPose.ts';
import { personCue } from '../core/cueShapes.ts';
import { cueWord, furnitureAct } from '../core/nearCue.ts';
import { createRoomCues } from './roomCues3d.ts';

describe('PC hover words', () => {
  it('follows the current guest action and keeps Talk for conversation', () => {
    const guest: Guest = {
      id: -1, groupId: -1, kind: 'chatty', look: guestLook(3), x: 32, y: 32, facing: 'down', speed: 72,
      path: [], seat: null, seated: true, phase: 'order', waitMs: 0, tolerance: 1, patienceMs: 90000,
      warned: false, talkInMs: 0, sipInMs: 0, reaction: null,
      order: { item: 'root_ale', coins: 3, price: 3 },
    };
    const view = { guests: [guest], tray: [] } as unknown as TavernView;
    const cues = createRoomCues({
      tavern: () => view, forgive: { state: () => null },
      view: { items: [], room: {} as Room, model: () => undefined },
    });
    const words = () => cues().map(cueWord);
    expect(words()).toEqual(['Serve']);
    guest.order!.riddle = { clues: [], text: '?', seat: 0, answer: 'root_ale' };
    expect(words()).toEqual(['Guess']);
    guest.order!.riddle.guess = 'root_ale';
    view.tray.push({ item: 'root_ale' });
    expect(words()).toEqual(['Serve']);
    guest.phase = 'eat';
    expect(words()).toEqual(['Treat']);
    expect(guestAction(view, guest, true)).toBeNull(); // a stale order disc cannot offer a treat
    view.tray.length = 0;
    expect(words()).toEqual([]);
    expect(cueWord(personCue('folk', guest))).toBe('Talk');
  });

  it('distinguishes collecting a cask from opening a gift with a picture', () => {
    const act = furnitureAct('cask', false)!;
    expect(cueWord({ act })).toBe('Open');
    expect(cueWord({ act, ready: 'ale.png' })).toBe('Take');
    expect(cueWord({ act: 'open', ready: 'gift.png' })).toBe('Open');
  });

  it('labels the menu, sink, lamps and games by their use', () => {
    expect(cueWord({ act: furnitureAct('register', false)! })).toBe('Menu');
    expect(cueWord({ act: furnitureAct('use', false, 'none', 'sink')! })).toBe('Wash');
    expect(cueWord({ act: furnitureAct('use', false, 'toggle')! })).toBe('Toggle');
    expect(cueWord({ act: furnitureAct('use', false, 'dice')! })).toBe('Play');
  });
});
