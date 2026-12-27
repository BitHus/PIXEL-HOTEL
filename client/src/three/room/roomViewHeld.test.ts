// FIRST LOAD 4: a room view may know its room without building it (a start on the castle square).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createNewPlayer } from '@pixel-hotel/shared';
import { RoomView3d } from './roomView.ts';

// Headless: a no-op canvas, geometry only (as in shellGiveWay.test.ts).
const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };

const save = createNewPlayer(undefined, 0);
const tavern = save.rooms.find((r) => r.kind === 'shop')!;
const pieces = save.items.filter((i) => i.roomId === tavern.id);
const meshes = (v: RoomView3d): number => {
  let n = 0;
  v.group.traverse((o) => void (o instanceof THREE.Mesh && n++));
  return n;
};

describe('a room view that waits', () => {
  it('knows its room and pieces, builds nothing, and release() gives the same room as a plain start', () => {
    const plain = new RoomView3d(new THREE.Scene(), tavern, save.items);
    const held = new RoomView3d(new THREE.Scene(), tavern, save.items, true);
    expect(held.held).toBe(true);
    expect(held.items).toHaveLength(pieces.length);
    expect(held.world.shellKey).toBe('');
    held.setItems(save.items);
    held.setBlockRoom(tavern);
    expect(meshes(held)).toBeLessThan(meshes(plain) / 3);
    let told = 0;
    held.onWorldRebuilt = () => void told++;
    held.release();
    expect(told).toBeGreaterThan(0);
    expect(held.held).toBe(false);
    expect(held.world.shellKey).toBe(plain.world.shellKey);
    expect(meshes(held)).toBe(meshes(plain));
  });

  it('setRoom ends the wait', () => {
    const held = new RoomView3d(new THREE.Scene(), tavern, save.items, true);
    held.setRoom(tavern, save.items);
    expect(held.held).toBe(false);
    expect(held.world.shellKey).not.toBe('');
  });
});
