import { GreaterDepth, Group, MeshBasicMaterial, MeshStandardMaterial, Skeleton, SkinnedMesh } from 'three';
import { expect, it } from 'vitest';
import { createAvatarXray, PIT_SHADE, XRAY_COLOR, XRAY_OPACITY } from './avatarXray3d.ts';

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

it('TESTER 19 DEC L3: in a one-block pit the hidden body keeps its own colours, shaded, and goes back to the silhouette after', () => {
  const avatar = new Group();
  const own = new MeshStandardMaterial({ color: 0xe43b44 });
  const body = new SkinnedMesh(undefined, own);
  body.bind(new Skeleton([]));
  avatar.add(body);
  const xray = createAvatarXray();
  xray.update(avatar, true, true, true);
  const ghost = body.children[0] as SkinnedMesh;
  const pit = ghost.material as MeshStandardMaterial;
  expect(pit).not.toBe(own);
  expect(pit.depthFunc).toBe(GreaterDepth);
  expect(pit.depthWrite).toBe(false);
  expect(pit.color.r).toBeCloseTo(own.color.r * PIT_SHADE, 5);
  expect(own.color.getHex()).toBe(0xe43b44);
  xray.update(avatar, true, true, false);
  expect(ghost.material).toBeInstanceOf(MeshBasicMaterial);
});
