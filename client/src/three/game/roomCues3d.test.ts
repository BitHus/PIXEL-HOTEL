// Beside a cask that ripens the bubble shows its drink and how long still; one that is ready shows only the finished drink.
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import type { FurnitureItem } from '@pixel-hotel/shared';
import { setReadyProduct, setStationWait } from '../core/cueBubble.ts';
import { createRoomCues } from './roomCues3d.ts';

vi.mock('../../ui/itemIcon.ts', () => ({ furnitureIconUrl: () => 'cask.png', materialIconUrl: () => 'mug.png' }));

it('a ripening cask carries its drink and its time', () => {
  const item = { uid: 91, typeId: 'cellar_cask', roomId: 1, x: 64, y: 64, facing: 'down', onItemUid: null } as unknown as FurnitureItem;
  const model = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
  const cues = createRoomCues({ view: { items: [item], model: () => model, room: {} }, forgive: { state: () => ({ kind: 'cask' }) }, tavern: () => null } as unknown as Parameters<typeof createRoomCues>[0]);
  expect(cues()[0]!.note).toBeUndefined();
  setStationWait(91, { icon: 'ale.png', time: '27 min' });
  expect(cues()[0]).toMatchObject({ act: 'age', icon: 'ale.png', note: '27 min', quiet: false });
  setStationWait(91, null);
  setReadyProduct(91, 'vintage.png');
  expect(cues()[0]).toMatchObject({ ready: 'vintage.png' });
  expect(cues()[0]!.note).toBeUndefined();
  setReadyProduct(91, null);
});
