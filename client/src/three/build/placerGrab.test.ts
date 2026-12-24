// PLAYTEST 24 DEC: after the first floor tap the ghost followed no tap any more. Its grab box counted the unused ring and pointer at the origin.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createRoom, type FurnitureItem } from '@pixel-hotel/shared';
import { U } from '../kit.ts';
import { Placer3d } from './placer3d.ts';

const ctx: unknown = new Proxy({}, { get: (_t, p) => (p === 'canvas' ? undefined : () => ({ data: new Uint8ClampedArray(64 * 64 * 4), width: 64 })), set: () => true });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) });
vi.stubGlobal('window', { addEventListener: () => {} });

const bag = (uid: number, typeId: string): FurnitureItem => ({ uid, typeId, ownerId: 1, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });

describe('the grab box of the ghost', () => {
  it('lies round the piece only, for furniture after small decor too', () => {
    const items = [bag(1, 'bookshelf'), bag(2, 'lamp')];
    const placer = new Placer3d(new THREE.Scene(), { room: () => createRoom(1, 'shop', 1, 1), items: () => items, commit: async () => true, changed: () => {} });
    const size = (): THREE.Vector3 => new THREE.Box3().setFromObject(placer.object!).getSize(new THREE.Vector3());
    const at = { x: 8 * U, y: 8 * U };
    expect(placer.startNew('lamp', at)).toBe(true);
    expect(size().x).toBeLessThan(2);
    placer.cancel();
    expect(placer.startNew('bookshelf', at)).toBe(true);
    placer.moveTo({ x: 9 * U, y: 9 * U });
    expect(size().x).toBeLessThan(3);
    expect(size().z).toBeLessThan(3);
  });
});
