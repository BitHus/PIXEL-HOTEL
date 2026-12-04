import { describe, expect, it } from 'vitest';
import { roleLook } from './roles3d.ts';
import { FAR_FIGURE_TRIS, farColors, farFigure, farFigureGeometry } from './farFigure3d.ts';
import { BLOCKY } from './blocky/proportions.ts';
import { headTopAt } from './blocky/heights.ts';

describe('SQ3 far figure', () => {
  const look = { ...roleLook('guard'), hat: 'wool_cap' };

  it('is at most 6 boxes, one mesh, no shadow, shared per colour set', () => {
    const g = farFigureGeometry(look);
    expect(g.getAttribute('position').count / 3).toBeLessThanOrEqual(FAR_FIGURE_TRIS);
    expect(g.getAttribute('color').count).toBe(g.getAttribute('position').count);
    expect(farFigureGeometry({ ...look })).toBe(g);
    const m = farFigure(look);
    expect(m.castShadow).toBe(false);
    expect(m.geometry).toBe(g);
  });

  it('wears the doll colours and stands as tall as the doll', () => {
    const c = farColors(look);
    expect(c.head).toBe(look.skin[1]);
    expect(c.torso).toBe(look.topColor[1]);
    expect(c.legs).toBe(look.legsColor[1]);
    expect(c.hat).not.toBeNull();
    expect(farColors({ ...look, hat: undefined }).hat).toBeNull();
    const g = farFigureGeometry(look);
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeCloseTo(0, 3);
    // The bare head's top within a few hundredths; the hat may stand a little over it.
    expect(g.boundingBox!.max.y).toBeGreaterThan(headTopAt(BLOCKY, BLOCKY.hipY) - 0.05);
    expect(g.boundingBox!.max.y).toBeLessThan(headTopAt(BLOCKY, BLOCKY.hipY) + 0.3);
  });
});
