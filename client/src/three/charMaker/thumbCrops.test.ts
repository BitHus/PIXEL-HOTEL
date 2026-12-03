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

describe('clothing r1: one picture per piece', () => {
  it('long tops and cloaks get the outfit crop (feet to shoulders), the cloak from behind', async () => {
    const { pieceView, THUMB_YAW } = await import('./thumbCrops.ts');
    expect(pieceView('top', 'kirtle').crop).toBe('outfit');
    expect(pieceView('top', 't_shirt')).toEqual({ crop: 'body', yaw: THUMB_YAW });
    expect(pieceView('outer', 'cloak').crop).toBe('outfit');
    expect(Math.abs(pieceView('outer', 'cloak').yaw)).toBeGreaterThan(Math.PI / 2);
    expect(pieceView('hat', 'straw_hat').crop).toBe('head');
    expect(pieceView('bottoms', 'kilt').crop).toBe('legs');
    expect(Math.abs(pieceView('hair', 'ponytail').yaw)).toBeGreaterThan(Math.abs(THUMB_YAW));
  });

  it('the outfit crop shows the feet and the shoulders of every figure', () => {
    for (const P of FIGURES) {
      const { y, h } = cropFor('outfit', P);
      expect(y - h / 2, P.id).toBeLessThan(0);
      expect(y + h / 2, P.id).toBeGreaterThan(P.hipY + P.torsoH);
    }
  });
});

describe('clothing r1: nothing covers the piece on its tile', () => {
  it('hair without the hat, bottoms without a long top or cloak, tops without the outer piece', async () => {
    const { thumbLook } = await import('./thumbCrops.ts');
    const L = { top: 'kirtle', hat: 'straw_hat', outer: 'cloak', bottoms: 'kilt' };
    expect(thumbLook(L, 'hair').hat).toBeUndefined();
    expect(thumbLook(L, 'bottoms')).toMatchObject({ top: 't_shirt', outer: undefined, bottoms: 'kilt' });
    expect(thumbLook({ ...L, top: 'vest' }, 'bottoms').top).toBe('vest');
    expect(thumbLook(L, 'top').outer).toBeUndefined();
    expect(thumbLook(L, 'hat')).toBe(L);
  });
});
