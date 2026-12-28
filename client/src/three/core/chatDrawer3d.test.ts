import { describe, expect, it } from 'vitest';
import { handleSlot, isUnreadLine } from './chatDrawer3d.ts';

describe('chat bar handle (owner 2 Dec)', () => {
  it('centres the handle in the top bar gap, 88 px at most, 4 px clear', () => {
    // 360 px phone: chip ends at 56, the OPEN sign starts at 173.
    expect(handleSlot(56, 173)).toEqual({ left: 71, width: 88 });
    const s = handleSlot(56, 225)!;
    expect(s.width).toBe(88);
    expect(s.left).toBeGreaterThanOrEqual(60);
    expect(s.left + s.width).toBeLessThanOrEqual(221);
  });
  it('shrinks to 44 px in a narrow gap and hides when even that does not fit', () => {
    expect(handleSlot(56, 112)).toEqual({ left: 60, width: 48 });
    expect(handleSlot(56, 107)).toBeNull();
  });
  it('keeps chat below the hotel bar even when the gems leave no gap', () => {
    expect(handleSlot(56, 90, 180, true)).toEqual({ left: 136, width: 88 });
    expect(handleSlot(110, 1024, 248, true)).toEqual({ left: 204, width: 88 });
  });
  it('CH-1: sits right above the chat sheet as far as the gap allows', () => {
    // desktop 1920: chip ends at 110, the top bar starts at 1660, the sheet's middle is at 248
    expect(handleSlot(110, 1660, 248)).toEqual({ left: 204, width: 88 });
    // the sheet's middle left of the gap: as far left as allowed (4 px clear of the chip)
    expect(handleSlot(56, 225, 30)).toEqual({ left: 60, width: 88 });
    // right of the gap: as far right as allowed (4 px clear of the top bar)
    expect(handleSlot(56, 225, 400)).toEqual({ left: 133, width: 88 });
  });
  it('lights the unread dot only for other people saying or emoting', () => {
    const l = (kind: 'say' | 'emote' | 'system' | 'rare' | 'guest', who?: string) => ({ id: 1, at: 0, kind, text: 'hi', ...(who ? { who } : {}) });
    expect(isUnreadLine(l('say', 'Mira'))).toBe(true);
    expect(isUnreadLine(l('emote', 'Mira'))).toBe(true);
    expect(isUnreadLine(l('say', 'You'))).toBe(false);
    expect(isUnreadLine(l('system'))).toBe(false);
    expect(isUnreadLine(l('rare'))).toBe(false);
  });
});
