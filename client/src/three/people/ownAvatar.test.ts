import { expect, it, vi } from 'vitest';
import { Scene } from 'three';
import { OwnAvatar3d } from './ownAvatar.ts';

const path = [{ x: 0, y: 0 }, { x: 64, y: 0 }];
const keeper = () => new OwnAvatar3d(new Scene(), {
  skin: 30, hair: 5, hairStyle: 'short', top: 'tunic', shirt: 7, bottoms: 'trousers', legs: 23, shoes: 6,
}, path[0]!);

it('shows a plate across empty tray refreshes and clears it before handing over', () => {
  const me = keeper();
  const arrived = vi.fn(() => expect(me.trayGroup.visible).toBe(false));
  me.follow(path, arrived, true, 'grilled_perch');
  me.setTray([]);
  expect(me.trayGroup.visible).toBe(true);
  for (let i = 0; i < 80; i++) me.update(0.05, i * 0.05);
  expect(arrived).toHaveBeenCalledOnce();
});

it('cancels the kitchen plate when interrupted and preserves a guest order', () => {
  const me = keeper();
  const arrived = vi.fn();
  me.follow(path, arrived, true, 'grilled_perch');
  me.c.stop();
  me.update(0.01, 0);
  expect(me.trayGroup.visible).toBe(false);
  me.setTray(['root_ale']);
  const order = [...me.trayGroup.children];
  me.follow(path, arrived, true, 'grilled_perch');
  me.follow(path);
  expect(me.trayGroup.visible).toBe(true);
  expect(me.trayGroup.children).toEqual(order);
  me.setTray([]);
  expect(me.trayGroup.visible).toBe(false);
  expect(arrived).not.toHaveBeenCalled();
});

it('tracks only a fresh drink in transit, never the regular bar tray', () => {
  const me = keeper();
  me.follow(path, null, true, 'root_ale');
  expect(me.carryingBatch).toBe(true);
  me.setTray(['carrot_cider']);
  expect(me.carryingBatch).toBe(false);
  me.follow(path);
  me.setTray([]);
  expect(me.carryingBatch).toBe(false);
  expect(me.trayGroup.visible).toBe(false);
});

it('stands on the floor of a mine or crypt run, whatever the place outside has under these feet', () => {
  const me = keeper();
  me.ground = () => 2; // a dune, a stack of blocks
  for (let i = 0; i < 60; i++) me.update(0.05, i * 0.05);
  expect(me.c.groundY).toBe(2);
  me.setRunMode(true);
  me.update(0.016, 3);
  expect(me.c.groundY).toBe(0);
  expect(me.c.root.position.y).toBeLessThan(0.2);
  me.setRunMode(false);
  for (let i = 0; i < 60; i++) me.update(0.05, 4 + i * 0.05);
  expect(me.c.groundY).toBe(2);
});
