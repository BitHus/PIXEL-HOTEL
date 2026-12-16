import { afterEach, expect, it, vi } from 'vitest';
import { kindIndex, newGrid, REALM_MAX, setCell } from '@pixel-hotel/shared';
import { createRealmInput3d, REPEAT_MS, type RealmInputHooks } from './realmInput3d.ts';

vi.mock('../blocks/ghost3d.ts', () => ({ Ghost3d: class {}, GhostTag: class {} }));
afterEach(() => { vi.unstubAllGlobals(); });

function controls() {
  vi.stubGlobal('addEventListener', vi.fn());
  const grid = newGrid(1, 1, REALM_MAX);
  for (const x of [4, 5]) setCell(grid, x, 3, 4, kindIndex(grid, 'dirt'));
  const walker = {
    body: { x: 4.5, y: 4, z: 4.5 }, facing: { x: 1, z: 0 },
    standFree() {}, setAir() {},
  };
  const actions: string[] = [];
  let time = 0;
  const input = createRealmInput3d({
    canvas: new EventTarget(), grid: () => grid, walker: () => walker,
    realm: () => null, fx: () => null, clock: () => time, bonus: () => 0,
    stick: () => ({ x: 0, y: 0, m: 0 }), camera: { toCamera: () => ({ x: 0, z: 1 }) },
    busy: () => false, hopPaused: () => false, moved() {}, stopped() {}, label() {},
    act: async (kind: string) => { actions.push(kind); return null; },
  } as unknown as RealmInputHooks);
  const tick = (ms: number) => { time += ms / 1000; input.frame(ms / 1000); };
  return { input, actions, tick };
}

it('ends a held Plant on depletion and requires a fresh press to punch', () => {
  const { input, actions, tick } = controls();
  input.select('turnip_seed');
  input.action(true);
  input.select(null);
  tick(REPEAT_MS + 1);
  expect(actions).toEqual(['plant']);
  input.action(false);
  input.action(true);
  expect(actions).toEqual(['plant', 'punch']);
});

it.each(['stone', 'planks'])('only keeps the pending airborne placement when the same block stays selected (%s)', id => {
  const { input, actions, tick } = controls();
  input.select('stone');
  input.jump();
  tick(16);
  input.action(true);
  input.action(false);
  expect(actions).toEqual([]);
  input.select(id);
  for (let frame = 0; frame < 40; frame++) tick(16);
  expect(actions).toEqual(id === 'stone' ? ['place'] : []);
});
