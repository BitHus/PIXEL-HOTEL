import { describe, expect, it } from 'vitest';
import { headTopAt } from '../people/blocky/heights.ts';
import { BLOCKY, DOLLS, VARIANTS } from '../people/blocky/proportions.ts';
import { cropFor } from './thumbCrops.ts';

const FIGURES = [BLOCKY, VARIANTS.B, DOLLS.A, DOLLS.B, DOLLS.C];

describe('thumbnail crops follow the figure (owner bug 2 Dec: half a doll face on the player chip)', () => {
  it('the head crop holds the whole head plus most of the hat room, and the head fills a good share of it', () => {
    for (const P of FIGURES) {
      const { y, h } = cropFor('head', P);
      const top = headTopAt(P, P.hipY);
      const bottom = top - P.headH;
      expect(y - h / 2, P.id).toBeLessThan(bottom);
      expect(y + h / 2, P.id).toBeGreaterThan(top + P.headH * 0.3);
      expect(P.headH / h, P.id).toBeGreaterThan(0.35);
      // The head's middle sits near the picture's middle (never low in the disc).
      expect(Math.abs(y - (top - P.headH / 2)), P.id).toBeLessThan(h * 0.1);
    }
  });

  it('the old cosy body keeps about its old crops', () => {
    const head = cropFor('head', VARIANTS.B);
    expect(head.y).toBeCloseTo(1.18, 1);
    expect(head.h).toBeCloseTo(0.9, 1);
    expect(cropFor('full', VARIANTS.B).h).toBeCloseTo(1.8, 1);
  });

  it('the full crop shows feet to hat', () => {
    for (const P of FIGURES) {
      const { y, h } = cropFor('full', P);
      expect(y - h / 2, P.id).toBeLessThan(0);
      expect(y + h / 2, P.id).toBeGreaterThan(headTopAt(P, P.hipY));
    }
  });
});
