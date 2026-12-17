// OP-12 ONE CALM GROUND (owner 17 Dec): every town cell is laid in one paving family, two tones only (field and walks).
import { describe, expect, it } from 'vitest';
import { SQUARE_H, SQUARE_W, townGround } from '@pixel-hotel/shared';
import { FIELD, groundTone, isWalk, STONE, WALK } from './townGround3d.ts';

describe('OP-12 one calm ground', () => {
  it('every land cell of the town is either field or walk paving: no third pattern', () => {
    const seen = new Set<string>();
    for (let r = 0; r < SQUARE_H; r++)
      for (let c = 0; c < SQUARE_W; c++) {
        const k = townGround(c, r);
        const t = groundTone(k);
        if (k === 'water') expect(t).toBeNull();
        else seen.add(t === WALK ? 'walk' : t === FIELD ? 'field' : 'other');
      }
    expect([...seen].sort()).toEqual(['field', 'walk']);
  });
  it('streets, plaza and bridges are walks; districts are field; the stone tiles a cell evenly', () => {
    expect(isWalk('street') && isWalk('plaza') && isWalk('bridge')).toBe(true);
    for (const k of ['cobble', 'setts', 'quay', 'straw', 'brick'] as const) expect(groundTone(k)).toBe(FIELD);
    expect(16 % STONE).toBe(0);
  });
});
