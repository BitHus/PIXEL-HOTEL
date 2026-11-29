import { describe, expect, it } from 'vitest';
import { plateBlocked } from './nameTag.ts';

describe('plateBlocked (RUN 16: the name plate gives way to the orders strip)', () => {
  const plate = { left: 100, top: 500, right: 160, bottom: 520 };
  it('blocks when the plate overlaps a shown strip (or comes within the pad)', () => {
    expect(plateBlocked(plate, [{ left: 0, top: 510, right: 210, bottom: 560 }])).toBe(true);
    expect(plateBlocked(plate, [{ left: 0, top: 522, right: 210, bottom: 560 }])).toBe(true); // 2 px gap < pad 4
  });
  it('does not block when far away, with no rects, or with an empty (hidden) rect', () => {
    expect(plateBlocked(plate, [{ left: 0, top: 0, right: 210, bottom: 40 }])).toBe(false);
    expect(plateBlocked(plate, [])).toBe(false);
    expect(plateBlocked(plate, [{ left: 0, top: 0, right: 0, bottom: 0 }])).toBe(false);
  });
});
