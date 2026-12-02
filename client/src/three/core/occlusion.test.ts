import { describe, expect, it } from 'vitest';
import { occludesAvatar, type Box3u } from './occlusion.ts';

const box = (x: number, z: number, h: number): Box3u => ({ minX: x - 0.5, maxX: x + 0.5, minY: 0, maxY: h, minZ: z - 0.5, maxZ: z + 0.5 });
const avatar = { x: 0, z: 0 };
const g = { x: 0, z: 1 }; // camera on the +z side

describe('occludesAvatar', () => {
  it('a tall piece between avatar and camera hides it', () => expect(occludesAvatar(box(0, 1.5, 2), avatar, g)).toBe(true));
  it('a tall piece behind the avatar does not', () => expect(occludesAvatar(box(0, -1.5, 2), avatar, g)).toBe(false));
  it('a piece beside the avatar does not', () => expect(occludesAvatar(box(3, 1.5, 2), avatar, g)).toBe(false));
  it('a low piece (rug, stool) never hides', () => expect(occludesAvatar(box(0, 1.5, 0.3), avatar, g)).toBe(false));
  it('a mid piece far in front misses the line (it passes over)', () => expect(occludesAvatar(box(0, 6, 1), avatar, g)).toBe(false));
  it('a piece the avatar stands in or on (seat) does not', () => expect(occludesAvatar(box(0, 0, 1), avatar, g)).toBe(false));
  it('works from a diagonal view', () => {
    const d = { x: Math.SQRT1_2, z: Math.SQRT1_2 };
    expect(occludesAvatar(box(1.2, 1.2, 2), avatar, d)).toBe(true);
    expect(occludesAvatar(box(-1.2, 1.2, 2), avatar, d)).toBe(false);
  });
});
