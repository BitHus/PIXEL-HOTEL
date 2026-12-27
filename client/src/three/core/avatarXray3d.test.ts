import { Bone, BoxGeometry, GreaterDepth, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, OneFactor, Skeleton, SkinnedMesh, ZeroFactor } from 'three';
import { expect, it } from 'vitest';
import { createAvatarXray, PIT_SHADE, showHeld, showThrough, THROUGH_OPACITY, XRAY_COLOR, XRAY_OPACITY } from './avatarXray3d.ts';

it('keeps one silhouette and drops it when it is not wanted', () => {
  const avatar = new Group();
  const body = new SkinnedMesh();
  body.bind(new Skeleton([]));
  avatar.add(body);
  const xray = createAvatarXray();
  xray.update(avatar, true);
  xray.update(avatar, true);
  expect(body.children).toHaveLength(1);
  const mat = (body.children[0] as SkinnedMesh).material as MeshBasicMaterial;
  expect([mat.color.getHex(), mat.opacity]).toEqual([XRAY_COLOR, XRAY_OPACITY]);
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
  xray.update(avatar, true, true);
  const ghost = body.children[0] as SkinnedMesh;
  const pit = ghost.material as MeshStandardMaterial;
  expect(pit).not.toBe(own);
  expect(pit.depthFunc).toBe(GreaterDepth);
  expect(pit.depthWrite).toBe(false);
  expect(pit.color.r).toBeCloseTo(own.color.r * PIT_SHADE, 5);
  expect(own.color.getHex()).toBe(0xe43b44);
  xray.update(avatar, true, false);
  expect(ghost.material).toBeInstanceOf(MeshBasicMaterial);
});

it('behind the lighthouse the doll shows through in its own colours, and nothing of it stays behind after', () => {
  const avatar = new Group();
  const own = new MeshStandardMaterial({ color: 0xe43b44 });
  const body = new SkinnedMesh(undefined, own);
  body.bind(new Skeleton([]));
  avatar.add(body);
  const xray = createAvatarXray();
  xray.update(avatar, true, 'through');
  const [colour, depth] = body.children as SkinnedMesh[];
  const [a, b] = [colour!.material as MeshStandardMaterial, depth!.material as MeshStandardMaterial];
  expect(a.color.getHex()).toBe(0xe43b44);
  expect([a.colorWrite, a.depthWrite, b.colorWrite, b.depthWrite]).toEqual([true, false, false, true]);
  expect([a.blendSrcAlpha, a.blendDstAlpha], 'the canvas stays whole').toEqual([ZeroFactor, OneFactor]);
  // First the doll, then its depth, then its colours.
  expect(body.renderOrder).toBeLessThan(depth!.renderOrder);
  expect(depth!.renderOrder).toBeLessThan(colour!.renderOrder);
  expect(THROUGH_OPACITY).toBeLessThan(1);
  expect([own.colorWrite, own.depthWrite]).toEqual([true, true]);
  xray.update(avatar, true);
  expect(body.children).toHaveLength(1);
  expect(body.renderOrder).toBe(2);
  xray.update(avatar, false);
  expect(body.children).toHaveLength(0);
});

it('27 DEC: the tool in the hand goes along with the see-through doll, is let go with it, and a swapped tool leaves nothing behind', () => {
  const hand = new Bone();
  hand.name = 'handR';
  const body = new SkinnedMesh(undefined, new MeshStandardMaterial());
  body.add(hand);
  body.bind(new Skeleton([hand]));
  const avatar = new Group().add(body);
  const own = new MeshStandardMaterial({ color: 0x3a4466 });
  const tool = (): [Group, Mesh] => {
    const m = new Mesh(new BoxGeometry(), own);
    return [new Group().add(m), m];
  };
  const [hammer, head] = tool();
  hand.add(hammer);
  const xray = createAvatarXray();
  xray.update(avatar, true);
  expect(head.children, 'only for the see-through doll').toHaveLength(0);
  xray.update(avatar, true, 'through');
  xray.update(avatar, true, 'through');
  expect(head.children.map((c) => c.renderOrder)).toEqual([3, 4]);
  const [depth, colour] = head.children.map((c) => (c as Mesh).material as MeshStandardMaterial);
  expect([depth!.colorWrite, depth!.depthWrite, colour!.colorWrite, colour!.depthWrite, colour!.color.getHex()]).toEqual([false, true, true, false, 0x3a4466]);
  const [sword, blade] = tool();
  hammer.removeFromParent();
  hand.add(sword);
  xray.update(avatar, true, 'through');
  expect([head.children.length, blade.children.length]).toEqual([0, 2]);
  expect((blade.children[1] as Mesh).material, 'one material for all').toBe(colour);
  xray.update(avatar, false);
  expect(blade.children).toHaveLength(0);
});

it('the line and the bobber show through what stands in front of them, once', () => {
  const own = new MeshStandardMaterial({ color: 0xe43b44 });
  const ball = new Mesh(new BoxGeometry(), own);
  const root = new Group().add(ball);
  showThrough(root);
  showThrough(root);
  expect(ball.children).toHaveLength(1);
  const ghost = ball.children[0] as Mesh;
  const m = ghost.material as MeshStandardMaterial;
  expect(ghost.geometry).toBe(ball.geometry);
  expect([m.depthFunc, m.depthWrite, m.color.getHex()]).toEqual([GreaterDepth, false, 0xe43b44]);
  expect(own.depthFunc).not.toBe(GreaterDepth);
});

it('S27-2: a held rod is drawn in the see-through doll\'s own two draws, so hands and rod cover each other', () => {
  const avatar = new Group();
  const body = new SkinnedMesh(undefined, new MeshStandardMaterial());
  body.bind(new Skeleton([]));
  const rod = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ color: 0x733e39 }));
  avatar.add(body, new Group().add(rod));
  createAvatarXray().update(avatar, true, 'through');
  showHeld(rod);
  showHeld(rod);
  const kids = (m: Mesh): [number, boolean, boolean, boolean][] =>
    (m.children as Mesh[]).map((k): [number, boolean, boolean, boolean] => {
      const mat = k.material as MeshStandardMaterial;
      return [k.renderOrder, mat.colorWrite, mat.depthWrite, mat.depthFunc === GreaterDepth];
    }).sort((a, b) => a[0] - b[0]);
  expect(kids(rod)).toHaveLength(2);
  expect(kids(rod)).toEqual(kids(body));
});
