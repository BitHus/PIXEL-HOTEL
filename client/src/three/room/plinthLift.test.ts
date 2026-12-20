import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { GameAPI } from '@pixel-hotel/shared';
import type { RoomView3d } from './roomView.ts';
import { setupShowcase3d } from './showcase3d.ts';
import * as kit from '../kit.ts';

// The face textures need a canvas in the browser. The real mesh still turns and follows the plinth.
vi.mock('../blocks/blocks3d.ts', () => ({ lookMaterials: () => [] }));

function plinth() {
  const scene = new THREE.Scene();
  const model = new THREE.Group();
  const view = { items: [], model: () => model } as unknown as RoomView3d;
  const now = vi.spyOn(performance, 'now');
  let open = false;
  const display = setupShowcase3d({ scene, view, api: {} as GameAPI, picking: () => open });
  return (ms: number, panel: boolean, id: string) => {
    open = panel;
    now.mockReturnValue(ms);
    view.items = [{ typeId: 'jewel_plinth', uid: 1, shown: { ids: [id] } }] as RoomView3d['items'];
    display.update();
    const cube = scene.getObjectByName('showcase-things')!.children[0]!.children[0]!;
    return cube.position.y - cube.userData.spin;
  };
}

afterEach(() => vi.restoreAllMocks());

describe('Jewel plinth reveal', () => {
  it('waits for the picker to close, lifts once and returns to a normal bob through repeated syncs', () => {
    const frame = plinth();
    expect(Math.abs(frame(0, false, 'sunvault'))).toBeLessThan(0.03);
    frame(100, true, 'stillfrost');
    expect(Math.abs(frame(3000, true, 'stillfrost'))).toBeLessThan(0.03);
    frame(4000, false, 'stillfrost');
    expect(frame(4425, false, 'stillfrost')).toBeGreaterThan(0.12);
    expect(Math.abs(frame(5000, false, 'stillfrost'))).toBeLessThan(0.03);
    frame(6000, true, 'stillfrost');
    frame(7000, false, 'stillfrost');
    expect(Math.abs(frame(7425, false, 'stillfrost'))).toBeLessThan(0.03);
  });

  it('keeps the gem still with reduced motion', () => {
    vi.spyOn(kit, 'reducedMotion').mockReturnValue(true);
    const frame = plinth();
    frame(0, true, 'sunvault');
    frame(100, false, 'sunvault');
    expect(frame(525, false, 'sunvault')).toBe(0);
  });
});
