import { describe, expect, it } from 'vitest';
import { BEACH_TIDE_MS as tide } from '@pixel-hotel/shared';
import { memoryStorage } from '../../api/saveStorage.ts';
import { shellPair, tideChimeClock } from './tideChime.ts';

describe('the shell lamp and the tide', () => {
  const lamp = { uid: 1, typeId: 'shell_lamp', x: 0, y: 0 };
  const chime = { uid: 2, typeId: 'shell_chime', x: 0, y: 96 };
  it('uses the shell lamp within three cells in either order', () => {
    expect(shellPair([lamp])).toBeNull();
    expect(shellPair([chime, { ...lamp, typeId: 'buoy_lamp' }])).toBeNull();
    expect(shellPair([lamp, { ...chime, x: 1 }])).toBeNull();
    expect(shellPair([lamp, chime])).toEqual({ lamp: 1, chime: 2 });
    expect(shellPair([chime, lamp])).toEqual({ lamp: 1, chime: 2 });
    expect(shellPair([lamp, chime, { ...lamp, y: 48, uid: 3 }])).toEqual({ lamp: 3, chime: 2 });
  });
  it('starts silent, waits for visibility, then plays only the latest tide once', () => {
    const clock = tideChimeClock(3 * tide - 1);
    expect(clock.due(3 * tide - 1)).toBe(false);
    expect(clock.due(3 * tide)).toBe(true);
    expect(clock.due(7 * tide)).toBe(true);
    expect(clock.claim(7 * tide)).toBe(true);
    expect(clock.claim(7 * tide)).toBe(false);
    expect(clock.claim(4 * tide)).toBe(false);
    expect(clock.claim(8 * tide)).toBe(true);
  });
  it('keeps quiet on reload, in a second tab and on login after a week', () => {
    const storage = memoryStorage();
    const a = tideChimeClock(tide, storage);
    const b = tideChimeClock(tide, storage);
    expect(a.claim(2 * tide)).toBe(true);
    expect(b.claim(2 * tide)).toBe(false);
    expect(tideChimeClock(2 * tide, storage).claim(2 * tide)).toBe(false);
    expect(tideChimeClock(510 * tide, storage).claim(510 * tide)).toBe(false);
  });
});
