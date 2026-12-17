import { Group, MeshBasicMaterial, Skeleton, SkinnedMesh } from 'three';
import { expect, it } from 'vitest';
import { createAvatarXray, XRAY_COLOR, XRAY_OPACITY } from './avatarXray3d.ts';

it('keeps one visible silhouette behind bright island blocks and restores town colours on return', () => {
  const avatar = new Group();
  const body = new SkinnedMesh();
  body.bind(new Skeleton([]));
  avatar.add(body);
  const xray = createAvatarXray();
  xray.update(avatar, true, true);
  const ghost = body.children[0] as SkinnedMesh;
  const mat = ghost.material as MeshBasicMaterial;
  expect(mat.opacity).toBeGreaterThan(XRAY_OPACITY);
  expect(mat.color.getHex()).not.toBe(XRAY_COLOR);
  xray.update(avatar, true);
  expect(body.children).toHaveLength(1);
  expect(body.children[0]).toBe(ghost);
  expect(mat.color.getHex()).toBe(XRAY_COLOR);
  expect(mat.opacity).toBe(XRAY_OPACITY);
  xray.update(avatar, false);
  expect(body.children).toHaveLength(0);
});
