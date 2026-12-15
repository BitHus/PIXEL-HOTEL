import { CRYPT_EYES_PX, CRYPT_SIGHT_PX, DUNGEON_LIGHT_PX, ENEMY_CHASE_RANGE } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { cryptSightPx, eyesInDark } from './darkEyes.ts';

const e = (o: Partial<{ kind: 'bat' | 'slime'; hp: number; awake: boolean; mimic: boolean; x: number; y: number }> = {}) => ({ kind: 'slime' as const, hp: 5, mimic: false, x: 300, y: 0, ...o });

describe('D11 dark eyes and sight', () => {
  it('a plain torch sees CRYPT_SIGHT_PX (beyond every chase range); a short torch keeps the old radius, never less', () => {
    expect(cryptSightPx(8)).toBe(CRYPT_SIGHT_PX);
    expect(cryptSightPx(5.5)).toBe(DUNGEON_LIGHT_PX);
    expect(cryptSightPx(30)).toBe(CRYPT_SIGHT_PX);
    expect(CRYPT_SIGHT_PX).toBeGreaterThan(ENEMY_CHASE_RANGE);
    expect(CRYPT_EYES_PX).toBeGreaterThan(CRYPT_SIGHT_PX);
  });

  it('eyes only for an awake enemy in sight, not drawn, within range; never a sleeping bat or a mimic', () => {
    const at = { x: 0, y: 0 };
    expect(eyesInDark({}, e(), false, true, at)).toBe(true);
    expect(eyesInDark({}, e(), true, true, at)).toBe(false);
    expect(eyesInDark({}, e(), false, false, at)).toBe(false);
    expect(eyesInDark({}, e({ x: CRYPT_EYES_PX + 1 }), false, true, at)).toBe(false);
    expect(eyesInDark({}, e({ hp: 0 }), false, true, at)).toBe(false);
    expect(eyesInDark({}, e({ mimic: true }), false, true, at)).toBe(false);
    expect(eyesInDark({ life: true }, e({ kind: 'bat' }), false, true, at)).toBe(false);
    expect(eyesInDark({ life: true }, e({ kind: 'bat', awake: true }), false, true, at)).toBe(true);
    expect(eyesInDark({}, e({ kind: 'bat' }), false, true, at)).toBe(true);
  });
});
