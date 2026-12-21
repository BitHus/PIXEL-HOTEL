import { Scene, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultEffects, LEVEL_SCALE, Particles3d, PRESETS, reducedMotion } from '../core/particles3d.ts';
import type { RoomView3d } from '../room/roomView.ts';
import { TavernFx3d } from './tavernFx3d.ts';

afterEach(() => { vi.unstubAllGlobals(); });

it('draws no coin for an item-only collection and uses the actual cuts for six gems', () => {
  const scene = new Scene();
  const fx = new TavernFx3d(scene, {} as RoomView3d);
  const at = { x: 120, y: 80 };
  fx.coinsAt(at, 0);
  fx.update(.1, .1, null);
  expect(scene.getObjectByName('gems')).toBeUndefined();
  fx.coinsAt(at, 6);
  fx.update(.1, .2, null);
  expect(scene.getObjectByName('gem5')).toMatchObject({ count: 1 });
  expect(scene.getObjectByName('gem1')).toMatchObject({ count: 1 });
});

describe('tap drips follow the current press', () => {
  it.each([
    { fps: 30, reduce: false },
    { fps: 60, reduce: false },
    { fps: 120, reduce: false },
    { fps: 60, reduce: true },
  ])('stops emitting on release at $fps fps, reduced motion $reduce', ({ fps, reduce }) => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q === '(prefers-reduced-motion: reduce)' && reduce }));
    const scene = new Scene();
    const pt = new Particles3d(scene, () => 0.5);
    pt.setLevel(defaultEffects(false, reducedMotion()));
    const fx = new TavernFx3d(scene, {} as RoomView3d, pt);
    const tap = { top: new Vector3(1, 2, 3), drink: 'root_ale', fill: 0.25 };
    expect(pt.effects).toBe(reduce ? 'light' : 'full');
    const first = Math.ceil(fps / (PRESETS.drip.count * LEVEL_SCALE[pt.effects].count));
    let frame = 0;
    const step = (open: boolean) => {
      fx.update(1 / fps, ++frame / fps, open ? tap : null);
      pt.update(1 / fps);
      return pt.pool.n;
    };
    try {
      // Releasing just before the first drop must also clear the fractional remainder.
      for (let i = 1; i < first; i++) expect(step(true)).toBe(0);
      expect(step(false)).toBe(0);
      for (let i = 1; i < first; i++) expect(step(true)).toBe(0);
      expect(step(true)).toBe(1);
      // Keep the falling drop, but never start another after release.
      expect(step(false)).toBe(1);
      for (let i = 0; i < fps; i++) expect(step(false)).toBeLessThanOrEqual(1);
      expect(pt.pool.n).toBe(0);
    } finally {
      pt.dispose();
    }
  });
});
