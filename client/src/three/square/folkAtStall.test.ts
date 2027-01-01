import { BoxGeometry, Group, Mesh, Raycaster, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { guestLook } from '@pixel-hotel/shared';
import { Character } from '../character.ts';
import { townLook3d } from './townDress3d.ts';
import { folkAtStall } from './folkAtStall.ts';

const ray = new Raycaster(new Vector3(0, 1, 0), new Vector3(0, 0, -1));

it('hits the visible body of a dressed townsperson', () => {
  const c = new Character(townLook3d(guestLook(42), 42), { x: 0, y: 64 }, 0, 200);
  try {
    c.update(0, 0);
    c.root.updateMatrixWorld(true);
    const tap = new Raycaster(new Vector3(0, 0.85, 5), new Vector3(0, 0, -1));
    expect(folkAtStall(tap, 4, [{ c }])?.c).toBe(c);
  } finally { c.dispose(); }
});

function walker(distance: number, x = 0) {
  const root = new Group();
  root.add(new Mesh(new BoxGeometry(0.6, 1.8, 0.6)));
  root.position.set(x, 1, -distance);
  root.updateMatrixWorld();
  return { c: { root } };
}

it('talks to the front walker regardless of crowd order when a stall is behind', () => {
  const front = walker(2);
  const back = walker(3);
  expect(folkAtStall(ray, 4, [back, front])).toBe(front);
  expect(folkAtStall(ray, 4, [front, back])).toBe(front);
});

it('keeps the stall for a walker behind it, a near miss, or a hidden mesh', () => {
  const hidden = walker(1);
  hidden.c.root.children[0]!.visible = false;
  expect(folkAtStall(ray, 4, [walker(5), walker(2, 0.4), hidden])).toBeNull();
});
