import { describe, expect, it } from 'vitest';
import { blockSurface, footstep, placeSurface, STEP_SOUND, type Surface } from './surfaces3d.ts';

describe('surface -> footstep table', () => {
  it('every surface has its own step sound', () => {
    const surfaces: Surface[] = ['grass', 'stone', 'wood', 'dirt', 'straw', 'sand'];
    const keys = new Set(surfaces.map((s) => `${STEP_SOUND[s].filter}:${STEP_SOUND[s].hz}`));
    expect(keys.size).toBe(6);
    for (const s of surfaces) {
      const parts = footstep(s, false, () => 0.5);
      expect(parts[0]!.t).toBe('hiss');
      expect(parts.every((p) => p.g > 0 && p.g <= 0.12 && p.s <= 0.1)).toBe(true);
    }
  });
  it('hard floors knock, soft ones do not', () => {
    expect(footstep('wood', false, () => 0.5).some((p) => p.t === 'tone')).toBe(true);
    expect(footstep('stone', false, () => 0.5).some((p) => p.t === 'tone')).toBe(true);
    expect(footstep('grass', false, () => 0.5).some((p) => p.t === 'tone')).toBe(false);
    expect(footstep('dirt', false, () => 0.5).some((p) => p.t === 'tone')).toBe(false);
  });
  it('the feet alternate', () => {
    const l = footstep('stone', false, () => 0.5)[0]!;
    const r = footstep('stone', true, () => 0.5)[0]!;
    expect(l.t === 'hiss' && r.t === 'hiss' && r.freq > l.freq).toBe(true);
  });
});

describe('placeSurface', () => {
  it('maps places', () => {
    expect(placeSurface('shop')).toBe('wood');
    expect(placeSurface('hotel')).toBe('wood');
    expect(placeSurface('farm')).toBe('grass');
    expect(placeSurface('lakeside')).toBe('grass');
    expect(placeSurface('mine')).toBe('stone');
    expect(placeSurface('crypt')).toBe('stone');
    expect(placeSurface('cellar')).toBe('stone');
    expect(placeSurface(null)).toBe('wood');
  });
});

describe('blockSurface', () => {
  it('maps block ids by material', () => {
    expect(blockSurface('grass')).toBe('grass');
    expect(blockSurface('dirt')).toBe('dirt');
    expect(blockSurface('sandstone')).toBe('dirt');
    expect(blockSurface('planks')).toBe('wood');
    expect(blockSurface('stone')).toBe('stone');
    expect(blockSurface('mossy_stone')).toBe('stone');
    expect(blockSurface('hay_bale')).toBe('grass');
    expect(blockSurface(null)).toBeNull();
    expect(blockSurface('')).toBeNull();
  });
});
