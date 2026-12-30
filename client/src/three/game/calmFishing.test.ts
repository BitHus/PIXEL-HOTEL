import { afterEach, expect, it, vi } from 'vitest';
import { Group, Vector3 } from 'three';
import { FISH_BITE_MS, FISH_PERFECT_MS, fishStep, newFishSession, seededRng } from '@pixel-hotel/shared';
import { fishingElapsed, loadCalmControls, toggleCalmControls } from '../core/calmControls.ts';
import { setupCatchShow3d } from './catchShow3d.ts';
import { toastsHeld } from '../../ui/toastHold.ts';

vi.mock('../../ui/itemIcon.ts', () => ({ materialIconUrl: () => '', furnitureIconUrl: () => '' }));
vi.mock('../fx/fishModels3d.ts', () => ({ FISH_LONG: 1.44, fishModel: () => null, loadFish: async () => {}, evenSides: () => {} }));
vi.mock('../kit.ts', () => ({ reducedMotion: () => true }));

const storage = { get: () => null, set: () => true, remove: () => {} };
afterEach(() => {
  loadCalmControls(storage);
  vi.unstubAllGlobals();
});

it('slows only the bite and keeps the existing fishing rules', () => {
  const rng = seededRng(1);
  const bite = { ...newFishSession(rng), phase: 'bite' as const, rank: 'legendary' as const,
    biteMs: FISH_BITE_MS.legendary, perfectMs: FISH_PERFECT_MS };
  const wait = (ms: number) => fishStep(bite, [], fishingElapsed('bite', ms), rng);
  expect(wait(1400).outcome).toBe('missed');
  toggleCalmControls(storage);
  expect(fishingElapsed('wait', 100)).toBe(100);
  expect(fishingElapsed('reel', 100)).toBe(100);
  expect(wait(2500).phase).toBe('bite');
  expect(wait(2800).outcome).toBe('missed');
  expect(fishStep(wait(500), [{ t: 'tap' }], 0, rng).events).toContainEqual({ t: 'hooked', perfect: true });
  expect(fishStep(wait(600), [{ t: 'tap' }], 0, rng).events).toContainEqual({ t: 'hooked' });
});

it.each([30, 95])('keeps a %i cm catch steady and the calm card open until dismissal', (cm) => {
  const element = () => ({
    classList: { add() {}, remove() {} }, style: { setProperty() {} },
    append() {}, appendChild() {}, remove() {}, setAttribute() {},
  });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('document', { createElement: element });
  const scene = new Group();
  const p = new Vector3();
  const card = setupCatchShow3d({ scene, ui: element() as unknown as HTMLElement, anchor: () => p, headTop: () => 2, hand: () => p });
  const held = vi.fn();
  const info = { id: 'old_king_barbel', rank: 'legendary' as const, cm, held };
  try {
    card.show(info);
    card.update(13000, 13);
    expect(card.busy).toBe(false);
    toggleCalmControls(storage);
    card.show(info);
    card.update(1, 0);
    const root = scene.children[0]!;
    expect(root.children).toHaveLength(1);
    const fish = root.children[0]!;
    const pose = () => [...root.position.toArray(), ...fish.position.toArray(), ...fish.quaternion.toArray()];
    const first = pose();
    card.update(60000, 60);
    expect(pose()).toEqual(first);
    expect(card.busy).toBe(true);
    expect(held).toHaveBeenLastCalledWith(true);
    window.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }));
    card.update(251, 61);
    expect(card.busy).toBe(false);
    expect(held).toHaveBeenLastCalledWith(false);
    card.show(info);
    p.x = 1;
    card.update(100, 62);
    expect(card.busy).toBe(false);
    expect(toastsHeld()).toBe(false);
  } finally {
    card.dispose();
  }
});
