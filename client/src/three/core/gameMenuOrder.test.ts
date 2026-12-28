import { describe, expect, it } from 'vitest';
import { ORDER } from './gameMenu3d.ts';
import { HUD_ICON } from './hudIcons.ts';

describe('BIG-ALL-6 Menu order', () => {
  it('puts hotel rooms beside remodeling with a distinct key', () => {
    expect(ORDER.indexOf('rooms')).toBe(ORDER.indexOf('room') - 1);
    expect(HUD_ICON.rooms).toBe('key');
    expect(HUD_ICON.room).toBe('house');
  });
  it('the event tile leads the Menu grid; Settings stays last', () => {
    expect(ORDER[0]).toBe('midwinter');
    expect(ORDER[ORDER.length - 1]).toBe('settings');
    expect(new Set(ORDER).size).toBe(ORDER.length);
  });
});
