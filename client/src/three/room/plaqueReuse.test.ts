// A visitor: the next room's trophy can have the same uid and read the same line. It must still hang its own fish.
import { afterEach, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { GameAPI } from '@pixel-hotel/shared';
import type { RoomView3d } from './roomView.ts';
import { setupShowcase3d } from './showcase3d.ts';

vi.mock('../fx/fishModels3d.ts', () => ({ fishLate: () => false, fishSoon: async () => {}, onFishIn: () => {} }));
vi.mock('./mountedFish.ts', () => ({ mountedFish: (id: string) => Object.assign(new THREE.Group(), { name: `fish-${id}` }) }));

afterEach(() => vi.unstubAllGlobals());

it('rebuilds a plaque when only the species differs', async () => {
  const pen = { measureText: () => ({ width: 0 }), fillText() {} };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
  const scene = new THREE.Scene();
  const view = { items: [], model: () => undefined } as unknown as RoomView3d;
  let species = 'mudfin';
  const api = { getShowcase: async () => ({ plaque: { id: species, cm: 30, line: '30 cm' } }) } as unknown as GameAPI;
  const display = setupShowcase3d({ scene, view, api, picking: () => false });
  const show = async (): Promise<void> => {
    view.items = [{ typeId: 'best_catch_plaque', uid: 1 }] as RoomView3d['items'];
    display.update();
    await new Promise((r) => setTimeout(r, 0));
  };
  await show();
  expect(scene.getObjectByName('fish-mudfin')).toBeDefined();
  species = 'other';
  await show();
  expect(scene.getObjectByName('fish-mudfin')).toBeUndefined();
  expect(scene.getObjectByName('fish-other')).toBeDefined();
});
