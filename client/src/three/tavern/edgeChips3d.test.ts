import { describe, expect, it } from 'vitest';
import { edgeChips, EDGE_CHIP_INSET, EDGE_CHIP_MAX, type EdgeTarget } from './edgeChips3d.ts';

const area = { x: 12, y: 104, w: 600, h: 500 };
const t = (key: string, x: number, y: number, level: EdgeTarget['level'] = 'low'): EdgeTarget => ({ key, level, x, y });
const none = (): boolean => false;

describe('edgeChips', () => {
  it('skips visible targets', () => {
    expect(edgeChips([t('a', 300, 300)], area, () => true)).toEqual([]);
  });
  it('clamps inside the free area and points at the target', () => {
    const [c] = edgeChips([t('a', 2000, 354)], area, none);
    expect(c!.x).toBeCloseTo(area.x + area.w - EDGE_CHIP_INSET);
    expect(c!.angle).toBeCloseTo(0, 1);
    const [d] = edgeChips([t('b', 312, -900)], area, none);
    expect(d!.y).toBeCloseTo(area.y + EDGE_CHIP_INSET);
    expect(d!.angle).toBeLessThan(-1.5);
  });
  it('shows at most 3, the most urgent first', () => {
    const many = [t('a', -500, 300), t('b', 900, 300), t('c', 300, -500), t('d', 300, 1500, 'ready'), t('e', 900, 900)];
    const r = edgeChips(many, area, none);
    expect(r).toHaveLength(EDGE_CHIP_MAX);
    expect(r[0]!.key).toBe('d');
  });
  it('keeps two chips on one edge apart', () => {
    const [a, b] = edgeChips([t('a', 2000, 300, 'ready'), t('b', 2000, 310)], area, none);
    expect(Math.hypot(a!.x - b!.x, a!.y - b!.y)).toBeGreaterThan(40);
  });
});
