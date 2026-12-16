import { afterEach, expect, it, vi } from 'vitest';
import { OrthographicCamera, Vector3 } from 'three';
import { getCell, kindIndex, newGrid, R_AIR, R_WATER, REALM_MAX, realmPlaceProblem, setCell, type RealmCell } from '@pixel-hotel/shared';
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

function pier() {
  vi.stubGlobal('addEventListener', vi.fn());
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 640);
  const grid = newGrid(2, 1, REALM_MAX);
  const x = grid.x0 + 5, z = grid.z0 + 5;
  const body = { x: x - 0.5, y: 5, z: z + 0.5 };
  const bank = { x: x - 1, y: 4, z };
  setCell(grid, bank.x, bank.y, z, kindIndex(grid, 'dirt'));
  setCell(grid, x, 3, z, R_WATER);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  camera.position.set(x + 0.5, 12, z + 0.5);
  camera.rotation.x = -Math.PI / 2;
  camera.updateMatrixWorld();
  const walker = { body, feet: body, stop() {} };
  const water = vi.fn(() => true);
  const act = vi.fn(async (_kind: string, _cell: RealmCell) => null);
  const input = createRealmInput3d({
    canvas: new EventTarget(), grid: () => grid, walker: () => walker, realm: () => null,
    camera: { camera, toCamera: () => new Vector3(0, 1, 0) },
    clock: () => 0, bonus: () => 0, moveMode: () => 'both', act, water: { tap: water },
  } as unknown as RealmInputHooks);
  return { input, grid, water, act, bank, body, deck: { x, y: 4, z }, at: { x: 180, y: 320 } };
}

it.each(['press', 'tapWalk'] as const)('uses %s on source water to place above it with normal support', method => {
  const { input, grid, water, act, bank, body, deck, at } = pier();
  input.select('dock_planks');
  input[method](at);
  if (method === 'press') input.release(at, true);
  expect(water).not.toHaveBeenCalled();
  expect(act).toHaveBeenCalledExactlyOnceWith('place', deck, { ...deck, y: 3, n: [0, 1, 0] }, false);
  expect(getCell(grid, deck.x, 3, deck.z)).toBe(R_WATER);
  expect(realmPlaceProblem({ plants: {} }, grid, deck, body)).toBeNull();
  setCell(grid, bank.x, bank.y, bank.z, R_AIR);
  expect(realmPlaceProblem({ plants: {} }, grid, deck, body)).toBe('support');
});

it.each([null, '@bucket', '@can', 'turnip_seed'])('restores water controls when switching from planks to %s', tool => {
  const { input, water, act, at } = pier();
  input.select('dock_planks');
  input.select(tool);
  input.press(at);
  expect(water).toHaveBeenCalledOnce();
  expect(act).not.toHaveBeenCalled();
});
