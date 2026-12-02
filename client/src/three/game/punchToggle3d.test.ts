import { describe, expect, it } from 'vitest';
import { isPunchOn, mayPunchNow, onPunchChange, setPunchOn } from './punchToggle3d.ts';

describe('punch toggle state (2.5)', () => {
  it('defaults on, flips, tells listeners once per change, and gates breaking', () => {
    expect(isPunchOn()).toBe(true);
    const seen: boolean[] = [];
    const off = onPunchChange((o) => seen.push(o));
    setPunchOn(false);
    setPunchOn(false);
    expect(mayPunchNow()).toBe(false);
    setPunchOn(true);
    expect(mayPunchNow()).toBe(true);
    expect(seen).toEqual([false, true]);
    off();
  });
});
