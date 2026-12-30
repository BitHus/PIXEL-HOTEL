import { describe, expect, it } from 'vitest';
import { ORDER } from './gameMenu3d.ts';
import { HUD_ICON } from './hudIcons.ts';

describe('BIG-ALL-6 Menu order', () => {
  it('puts hotel rooms beside remodeling with a distinct key', () => {
    expect(ORDER.indexOf('rooms')).toBe(ORDER.indexOf('room') - 1);
    expect(HUD_ICON.rooms).toBe('key');
    expect(HUD_ICON.room).toBe('house');
  });
  it('starts with Catalog through Midwinter and keeps the remaining order through Settings', () => {
    expect(ORDER).toEqual([
      'shop', 'workshop', 'quests', 'skills', 'book', 'midwinter',
      'packs', 'emotes', 'photo', 'avatar', 'wardrobe', 'rooms', 'room', 'commissions',
      'tryNext', 'pond', 'worlds', 'leave', 'firstSteps', 'online', 'trade', 'account', 'settings',
    ]);
    expect(new Set(ORDER).size).toBe(ORDER.length);
  });
});
