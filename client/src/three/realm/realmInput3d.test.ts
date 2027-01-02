import { afterEach, expect, it, vi } from 'vitest';
import { Group, OrthographicCamera, Vector3 } from 'three';
import { CHOP_REPEAT_MS, createRealmTrees3d, type RealmTrees3dHooks } from './realmTrees3d.ts';
import { createWildFinds3d, type WildFindsHooks } from './wildFinds3d.ts';
import { baseCell, breakable, getCell, kindIndex, newGrid, PRECIOUS_HOLD_MS, R_AIR, R_BEDROCK, R_WATER, REALM_MAX, realmPlaceProblem, setCell, type Plant, type RealmCell } from '@pixel-hotel/shared';
import { createRealmInput3d, handTool, toolKind, PICK_REST_S, pressTreeOrNear, REPEAT_MS, type RealmInputHooks } from './realmInput3d.ts';
import { calmControls, loadCalmControls } from '../core/calmControls.ts';
import { CALM_TAP, classifyPress, DEFAULT_TAP, TAP_MS as BREAK_AFTER_MS } from '../core/mouseFeel.ts';

const showTag = vi.hoisted(() => vi.fn());
vi.mock('../blocks/ghost3d.ts', () => ({ Ghost3d: class { hide() {} }, GhostTag: class { hide() {} show = showTag; } }));
afterEach(() => { vi.unstubAllGlobals(); });

it('uses the water controls for the bucket and leaves the fist free to punch', () => {
  expect(handTool(toolKind('@bucket'))).toBe(true);
  expect(handTool(toolKind(null))).toBe(false);
});

it('reserves the 22 px lantern and mushroom zones for misses, even for a tree against the sky', () => {
  const block = { x: 3, y: 1, z: 2, n: [0, 1, 0] as const };
  const lantern = vi.fn(() => false);
  const ring = vi.fn(() => true);
  expect(pressTreeOrNear(block, () => false, lantern, ring)).toBe(false);
  expect(pressTreeOrNear(block, () => true, lantern, ring)).toBe(true);
  expect(pressTreeOrNear(null, () => true, lantern, ring)).toBe(true);
  expect(lantern).not.toHaveBeenCalled();
  expect(ring).not.toHaveBeenCalled();
  expect(pressTreeOrNear(null, () => false, lantern, ring)).toBe(true);
  expect(lantern).toHaveBeenCalledOnce();
  expect(ring).toHaveBeenCalledOnce();
});

it('only a visible mushroom in front of the block takes the tap within 22 px', async () => {
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 780);
  const camera = new OrthographicCamera(-1.8, 1.8, 3.9, -3.9, 0.1, 30);
  camera.position.set(0.5, 10, 0.5);
  camera.up.set(0, 0, -1);
  camera.lookAt(0.5, 0, 0.5);
  camera.updateMatrixWorld();
  const ring = { x: 1, y: 1, z: 0, cells: [{ x: 0, z: 0 }] };
  const realmWalk = vi.fn(async () => null);
  const wild = createWildFinds3d({
    api: { getRealmWild: async () => ({ finds: [], ring }), realmWalk } as unknown as WildFindsHooks['api'],
    parent: new Group(), toast: vi.fn<WildFindsHooks['toast']>(), toScreen: () => ({ x: 180, y: 390 }),
    avatar: () => ({ x: 1, y: 2, z: 0 }), active: () => true,
    follow: vi.fn(), faceTo: vi.fn(), taken: vi.fn(), ringEvent: vi.fn(),
  });
  await wild.load();
  wild.update(0, true);
  const block = { x: 0, y: 1, z: 0, n: [0, 1, 0] as const };
  const centre = { x: 180, y: 390 };
  expect(wild.pressRing({ x: 200, y: 390 }, { block, camera })).toBe(false);
  expect(wild.pressRing(centre, { block: { ...block, y: 2 }, camera })).toBe(false);
  expect(realmWalk).not.toHaveBeenCalled();
  expect(wild.pressRing(centre, { block, camera })).toBe(true);
  expect(realmWalk).toHaveBeenCalledOnce();
});

function controls(planted: { kind: 'planted' } | null = null, pond?: { fishing: boolean; tap?: unknown }, rod = false, sweep = false, target?: ReturnType<typeof vi.fn>) {
  const label = vi.fn(), toast = vi.fn();
  vi.stubGlobal('addEventListener', vi.fn());
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 640);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  camera.position.set(5, 12, 4.5);
  camera.rotation.x = -Math.PI / 2;
  camera.updateMatrixWorld();
  const grid = newGrid(1, 1, REALM_MAX);
  for (const x of [4, 5]) setCell(grid, x, 3, 4, kindIndex(grid, 'dirt')); if (planted) for (let x = 3; x <= 6; x++) for (let z = 3; z <= 5; z++) setCell(grid, x, 3, z, kindIndex(grid, 'dirt'));
  const walker = {
    body: { x: 4.5, y: 4, z: 4.5 }, facing: { x: 1, z: 0 },
    feet: { x: 4, y: 4, z: 4 }, standFree() {}, setAir() {}, stop() {},
  };
  const look = { camera, toScreen: () => ({ x: 180, y: 200 }), toCamera: () => new Vector3(0, 1, 0), pan: vi.fn(), panEnd: vi.fn() };
  const actions: string[] = [];
  const plantCells: RealmCell[] = [];
  const plants: Record<string, Plant> = {};
  let time = 0;
  const canvas = new EventTarget();
  const input = createRealmInput3d({
    canvas, grid: () => grid, walker: () => walker,
    realm: () => ({ plants }), fx: () => target ? { target } : null, clock: () => time, bonus: () => 0,
    moveMode: () => 'both', harvest: { now: () => 5, pick: async () => { actions.push('pick'); } },
    stick: () => ({ x: 0, y: 0, m: 0 }), camera: look,
    busy: () => false, hopPaused: () => false, moved() {}, stopped() {}, label, toast, rod: () => rod, walkArrive: vi.fn(), ...(pond ? { pond } : {}),
    ...(sweep ? { sweepHit: async () => { actions.push('punch'); return null; } } : {}),
    act: async (kind: string, cell: RealmCell) => { if (kind === 'plant') plantCells.push(cell); actions.push(kind); return kind === 'plant' ? planted : null; },
  } as unknown as RealmInputHooks);
  const tick = (ms: number) => { time += ms / 1000; input.frame(ms / 1000); };
  return { canvas, label, toast, input, actions, plantCells, tick, plants, grid, walker, camera: look };
}

it('does not highlight a bare side as a seed target on mouse hover', () => {
  const target = vi.fn();
  const { canvas, input, camera, tick } = controls(null, undefined, false, false, target);
  camera.camera.position.set(5.5, 3.5, 9);
  camera.camera.rotation.x = 0;
  camera.camera.updateMatrixWorld();
  input.select('dirt_seed');
  tick(16);
  canvas.dispatchEvent(Object.assign(new Event('pointermove'), { pointerType: 'mouse', clientX: 180, clientY: 320 }));
  expect(input.pick({ x: 180, y: 320 })?.n).toEqual([0, 0, 1]);
  tick(16);
  expect(target).toHaveBeenLastCalledWith(null);
});

it.each(['action', 'press', 'sweep'] as const)('738 waits for a full hold on Hearthstar via %s', method => {
  const { input, actions, tick, grid } = controls(null, undefined, false, method === 'sweep');
  setCell(grid, 5, 3, 4, kindIndex(grid, 'hearthstar'));
  const at = { x: 270, y: 320 };
  const down = () => method === 'action' ? input.action(true) : input.press(at);
  down();
  tick(100);
  if (method === 'action') input.action(false);
  else input.release(at, true);
  down();
  tick(PRECIOUS_HOLD_MS - 1);
  expect(actions).toEqual([]);
  tick(REPEAT_MS + 1);
  expect(actions).toEqual(['punch']);
});

it('ends a mining drag at a ripe crop and never repeats into its soil', () => {
  const { input, actions, tick, plants } = controls();
  plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  input.press({ x: 90, y: 320 });
  input.move({ x: 270, y: 320 });
  tick(REPEAT_MS + 1);
  delete plants['5,3,4'];
  tick(REPEAT_MS + 1);
  expect(actions).toEqual(['punch']);
});

it('FISHING 26 DEC: with a line out Space and the action key are the rod\'s: no jump, no punch; after it they work again', () => {
  const pond = { fishing: true };
  const { input, actions, tick } = controls(null, pond);
  input.action(true);
  input.jump();
  tick(REPEAT_MS + 1);
  expect(actions).toEqual([]);
  expect(input.airborne).toBe(false);
  input.action(false);
  pond.fishing = false;
  input.action(true);
  expect(actions).toEqual(['punch']);
  input.action(false);
  input.jump();
  tick(16);
  expect(input.airborne).toBe(true);
});

it.each(['action', 'press'] as const)('ends %s when a plant appears under a held punch', method => {
  const { input, actions, tick, plants } = controls();
  if (method === 'action') input.action(true);
  else input.press({ x: 270, y: 320 });
  tick(REPEAT_MS + 1);
  expect(actions).toEqual(['punch', 'punch']);
  plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  tick(REPEAT_MS + 1);
  delete plants['5,3,4'];
  tick(REPEAT_MS + 1);
  expect(actions).toEqual(['punch', 'punch']);
});

it.each([4, 9])('requires a new press after targeting a crop with readyAt %i', readyAt => {
  const { input, actions, tick, plants } = controls();
  plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt };
  input.action(true);
  delete plants['5,3,4'];
  tick(REPEAT_MS + 1);
  expect(actions).toEqual([readyAt === 4 ? 'pick' : 'punch']);
});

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
  const walkTo = vi.fn();
  const act = vi.fn(async (_kind: string, _cell: RealmCell) => null);
  const input = createRealmInput3d({
    canvas: new EventTarget(), grid: () => grid, walker: () => walker, realm: () => null,
    camera: { camera, toCamera: () => new Vector3(0, 1, 0) },
    stick: () => ({ x: 0, y: 0, m: 0 }),
    clock: () => 0, bonus: () => 0, moveMode: () => 'both', act, walkTo, water: { tap: water },
  } as unknown as RealmInputHooks);
  return { input, grid, water, act, walkTo, bank, body, deck: { x, y: 4, z }, at: { x: 180, y: 320 } };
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

it.each([null, '@bucket', 'turnip_seed'])('restores water controls when switching from planks to %s', tool => {
  const { input, water, act, at } = pier();
  input.select('dock_planks');
  input.select(tool);
  input.press(at);
  expect(water).toHaveBeenCalledOnce();
  expect(act).not.toHaveBeenCalled();
});

/** `builds`: a place really puts the block in the grid; `tilt`: the camera looks down along +x, as in the game. */
function wide(canvas = new EventTarget(), { builds = false, tilt = false, stick = { x: 0, y: 0, m: 0 } } = {}) {
  vi.stubGlobal('addEventListener', vi.fn());
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 640);
  const camera = new OrthographicCamera(-8, 8, 8, -8, 0.1, 30);
  camera.position.set(9, 12, 4.5);
  camera.rotation.x = -Math.PI / 2;
  if (tilt) {
    camera.position.set(-1, 14, 4.5);
    camera.lookAt(9, 4, 4.5);
  }
  camera.updateMatrixWorld();
  const grid = newGrid(1, 1, REALM_MAX);
  for (let x = 2; x <= 15; x++) setCell(grid, x, 3, 4, kindIndex(grid, 'dirt'));
  const walker = {
    body: { x: 4.5, y: 4, z: 4.5 }, facing: { x: 1, z: 0 },
    feet: { x: 4, y: 4, z: 4 }, walking: false, standFree() {}, setAir() {}, stop() {}, faceTo() {},
  };
  const toast = vi.fn(), busy = vi.fn(() => false);
  const plantAt = vi.fn<NonNullable<RealmInputHooks['plantAt']>>();
  const plants: Record<string, Plant> = {};
  const acts: [string, RealmCell][] = [];
  const reach: [string, RealmCell][] = [];
  let time = 0;
  const input = createRealmInput3d({
    canvas, toast, plantAt, grid: () => grid, walker: () => walker,
    realm: () => ({ plants }), fx: () => null, clock: () => time, bonus: () => 0,
    moveMode: () => 'both', stick: () => stick, camera: { camera, toCamera: () => new Vector3(0, 1, 0) },
    busy, hopPaused: () => false, moved() {}, stopped() {}, label() {},
    act: async (kind: string, cell: RealmCell) => { acts.push([kind, cell]); if (builds && kind === 'place') setCell(grid, cell.x, cell.y, cell.z, kindIndex(grid, 'stone')); return null; },
    reachFor: async (kind: 'place' | 'plant', cell: RealmCell) => { reach.push([kind, cell]); walker.walking = true; return { kind: 'walk', path: [] }; },
  } as unknown as RealmInputHooks);
  const tick = (ms: number) => { time += ms / 1000; input.frame(ms / 1000); };
  /** The screen x of a column's middle (z 4). */
  const px = (x: number) => ((x + 0.5 - 9) / 8 + 1) * 180;
  /** The screen point of the floor at world x (z 4.5). */
  const floorAt = (x: number) => {
    const p = new Vector3(x, 4, 4.5).project(camera);
    return { x: (p.x + 1) * 180, y: (1 - p.y) * 320 };
  };
  return { input, acts, reach, tick, walker, px, floorAt, toast, plants, busy, grid, plantAt };
}

it('compares a plant with the exact hit near the edge of a tilted block face', () => {
  const { input, floorAt, plantAt } = wide(undefined, { tilt: true });
  for (const offset of [0.05, -0.05]) {
    plantAt.mockImplementation(ray => ({ x: 8, y: 3, z: 4, dist: (4 - ray.origin.y) / ray.direction.y + offset }));
    expect(input.pick(floorAt(5.1))?.x).toBe(offset > 0 ? 5 : 8);
  }
});

it.each(['release', 'pointercancel'])('drops unsown seed tops on cancellation via %s', via => {
  const canvas = new EventTarget();
  const { input, floorAt, tick, acts } = wide(canvas);
  input.select('turnip_seed');
  input.press(floorAt(5.5));
  input.move(floorAt(6.5));
  if (via === 'release') input.release(floorAt(6.5), false, true);
  else canvas.dispatchEvent(new Event('pointercancel'));
  tick(200);
  expect(acts.map(([, c]) => c.x)).toEqual([5]);
});

it.each([['stone', 'place'], ['turnip_seed', 'plant']] as const)('LAND HOLD: a %s drag out of reach walks closer, then acts on arrival', async (tool, kind) => {
  const { input, acts, reach, tick, walker, px } = wide();
  input.select(tool);
  input.press({ x: px(5), y: 320 });
  if (kind === 'place') input.move({ x: px(6), y: 320 }); // a block finger draws at once (resting would break)
  expect(acts.map((a) => a[0])).toEqual([kind]);
  tick(400);
  input.move({ x: px(14), y: 320 });
  expect(reach.map((r) => r[0])).toEqual([kind]);
  const far = reach[0]![1];
  expect(far.x).toBe(14);
  input.move({ x: px(14) + 2, y: 320 }); // the same far cell: no second walk
  expect(reach).toHaveLength(1);
  tick(REPEAT_MS + 1);
  const near = kind === 'place' ? [5, 6] : [5];
  expect(acts.map(([, c]) => c.x)).toEqual(near); // only the nearby cells while walking
  walker.walking = false;
  walker.feet = { x: 12, y: 4, z: 4 };
  walker.body = { x: 12.5, y: 4, z: 4.5 };
  tick(REPEAT_MS + 1);
  expect(acts).toHaveLength(near.length + 1);
  expect(acts[near.length]).toEqual([kind, far]);
  input.release({ x: px(14), y: 320 }, false);
});

it.each([false, true])('AUDIT 27 DEC: a slow drag with a block lays a row on the ground, never a pile (tilted view %s)', (tilt) => {
  const { input, acts, tick, floorAt } = wide(undefined, { builds: true, tilt });
  input.select('stone');
  input.press(floorAt(5.5));
  input.move(floorAt(6.1)); // off at once: resting on a block would break it
  for (let x = 6.1; x <= 7.6; x += 0.1) {
    tick(140);
    input.move(floorAt(x));
  }
  expect(acts.map((a) => [a[1].x, a[1].y])).toEqual([[5, 4], [6, 4], [7, 4]]);
});

it('finishes a fast seed row after release, once per free top, even across a busy frame', () => {
  const { input, acts, tick, floorAt, busy } = wide();
  input.select('turnip_seed');
  input.press(floorAt(5.5));
  busy.mockReturnValue(true);
  for (const x of [6.5, 7.5, 6.5]) input.move(floorAt(x));
  input.release(floorAt(6.5), false);
  tick(150);
  expect(acts).toHaveLength(1);
  busy.mockReturnValue(false);
  tick(10);
  expect(acts).toHaveLength(2);
  tick(150);
  tick(150);
  expect(acts.map(([kind, c]) => [kind, c.x])).toEqual([['plant', 5], ['plant', 6], ['plant', 7]]);
});

it('skips newly occupied tops and drops the remaining row on a seed change', () => {
  const { input, acts, tick, floorAt, plants } = wide();
  input.select('turnip_seed');
  input.press(floorAt(5.5));
  input.move(floorAt(6.5));
  plants['6,3,4'] = { seed: 'dirt_seed', plantedAt: 1, readyAt: 9 };
  input.move(floorAt(7.5));
  tick(150);
  expect(acts.map(([, c]) => c.x)).toEqual([5, 7]);
  input.move(floorAt(3.5));
  input.select('dirt_seed');
  tick(150);
  expect(acts).toHaveLength(2);
});

it('explains precious placement once and never extends a drag or walks to place another', () => {
  const { input, acts, tick, floorAt, toast, reach } = wide();
  input.select('hearthstar');
  input.press(floorAt(5.5));
  for (const x of [6.5, 7.5, 14.5]) { tick(150); input.move(floorAt(x)); }
  input.release(floorAt(14.5), false);
  input.press(floorAt(5.5));
  input.move(floorAt(6.5));
  input.release(floorAt(6.5), false);
  expect(toast).toHaveBeenCalledOnce();
  expect(toast).toHaveBeenCalledWith(expect.stringMatching(/one at a time.*tap/i));
  expect(acts).toHaveLength(0);
  input.press(floorAt(5.5));
  input.release(floorAt(5.5), true);
  expect(acts).toHaveLength(1);
  expect(reach).toHaveLength(0);
});

it.each([null, 'turnip_seed'])('shows Harvest with %s in hand on a ripe target', tool => {
  const { input, plants, tick, label } = controls(null, undefined, false, false, vi.fn());
  input.select(tool);
  plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  tick(10);
  expect(label.mock.lastCall?.[0]).toBe('Harvest');
});

it('replaces the valid target with a warning for incompatible or already mixed plants', () => {
  const target = vi.fn();
  const { input, plants, tick } = controls(null, undefined, false, false, target);
  plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 9 };
  input.select('hearthstar_seed');
  tick(10);
  expect(target).toHaveBeenLastCalledWith(null);
  expect(showTag).toHaveBeenLastCalledWith('These seeds cannot mix', 180, 200);
  plants['5,3,4']!.with = 'dirt_seed';
  tick(10);
  expect(showTag).toHaveBeenLastCalledWith('Already mixed', 180, 200);
});

it('LAND HOLD: a released drag never acts on the far cell', () => {
  const { input, acts, reach, tick, walker, px } = wide();
  input.select('stone');
  input.press({ x: px(5), y: 320 });
  input.move({ x: px(6), y: 320 });
  tick(400);
  input.move({ x: px(14), y: 320 });
  expect(reach).toHaveLength(1);
  input.release({ x: px(14), y: 320 }, false);
  walker.walking = false;
  walker.feet = { x: 12, y: 4, z: 4 };
  tick(REPEAT_MS + 1);
  expect(acts.map(([, c]) => c.x)).toEqual([5, 6]); // nothing on the far cell
});

/** HOLD AND SWEEP: a row x 2..15 (y 3, z 4) with sweepHit; `ground` columns keep the seed's own kind (natural), the rest are placed blocks. */
function sweepRow(ground: number[], { durable = false, impact, ready = () => true }: { durable?: boolean; impact?: Promise<void>; ready?: () => boolean } = {}) {
  vi.stubGlobal('addEventListener', vi.fn());
  vi.stubGlobal('innerWidth', 360);
  vi.stubGlobal('innerHeight', 640);
  const camera = new OrthographicCamera(-8, 8, 8, -8, 0.1, 30);
  camera.position.set(9, 12, 4.5);
  camera.rotation.x = -Math.PI / 2;
  camera.updateMatrixWorld();
  const grid = newGrid(1, 1, REALM_MAX);
  for (let x = 2; x <= 15; x++) {
    const base = baseCell(1, 1, x, 3, 4);
    const placed = grid.palette[base] === 'dirt' ? 'stone' : 'dirt';
    setCell(grid, x, 3, 4, ground.includes(x) ? base : kindIndex(grid, placed));
  }
  const walker = {
    body: { x: 4.5, y: 4, z: 4.5 }, facing: { x: 1, z: 0 },
    feet: { x: 4, y: 4, z: 4 }, walking: false, standFree() {}, setAir() {}, stop() {}, faceTo() {},
  };
  const hits: string[] = [];
  const picks: string[] = [];
  const plants: Record<string, Plant> = {};
  let time = 0;
  const canvas = new EventTarget();
  const stick = { x: 0, y: 0, m: 0 };
  const actions: string[] = [];
  const hooks: Partial<RealmInputHooks> = {};

  const slideTree: NonNullable<RealmInputHooks['slideTree']> = (at, hit) => hooks.slideTree?.(at, hit) ?? false;
  const input = createRealmInput3d({
    canvas,
    slideTree,
    releaseTree: () => hooks.releaseTree?.(), grid: () => grid, walker: () => walker,
    realm: () => ({ plants }), fx: () => null, clock: () => time, bonus: () => 0,
    moveMode: () => 'both', stick: () => stick, camera: { camera, toCamera: () => new Vector3(0, 1, 0),
      pan: () => hits.push('camera'), panEnd() {} },
    busy: () => false, hopPaused: () => false, moved() {}, stopped() {}, label() {},
    harvest: { now: () => 5, ready, pick: async (c: RealmCell) => {
      picks.push(`${c.x}`);
      if (impact) await impact;
      delete plants[`${c.x},${c.y},${c.z}`];
    } },
    act: async (_kind: string, c: RealmCell) => { actions.push(_kind); hits.push(`act ${c.x}`); return null; },
    // One beat breaks a block or picks a ripe crop (the API's punch).
    sweepHit: async (c: RealmCell) => {
      const k = `${c.x},${c.y},${c.z}`;
      hits.push(`${c.x}`);
      if (plants[k]) delete plants[k];
      else if (!durable) setCell(grid, c.x, c.y, c.z, R_AIR);
      return null;
    },
  } as unknown as RealmInputHooks);
  const tick = (ms: number) => { time += ms / 1000; input.frame(ms / 1000); };
  const px = (x: number) => ((x + 0.5 - 9) / 8 + 1) * 180;
  const ripe = (x: number) => { plants[`${x},3,4`] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 }; };
  return { input, hits, picks, tick, px, ripe, grid, plants, camera, canvas, stick, hooks, actions };
}

it.each([true, false])('a distant tree repeats after arrival only while held (held: %s)', async (keepHolding) => {
  const { input, camera, hooks, px, tick } = sweepRow([]);
  const at = { x: px(10), y: 320 };
  const host = { x: 10, y: 3, z: 4 };
  let walking = false;
  const chop = vi.fn();
  const trees = createRealmTrees3d({
    scene: new Group(), camera: () => camera, grid: () => null, fishing: () => false,
    api: { getRealmTrees: async () => [{ ...host, key: '10,3,4', kind: 'oak', stage: 'grown' }] },
    tool: () => input.tool, busy: () => false, walking: () => walking, reducedMotion: () => true, chop,
  } as unknown as RealmTrees3dHooks);
  await trees.sync();
  hooks.releaseTree = trees.release;
  const clock = vi.spyOn(performance, 'now').mockReturnValue(0);
  try {
    expect(trees.press(at, input.pick(at))).toBe(true);
    input.startTree(at);
    input.stopSteer(true);
    walking = true;
    if (!keepHolding) input.release(at, false);
    clock.mockReturnValue(CHOP_REPEAT_MS);
    tick(CHOP_REPEAT_MS);
    trees.update();
    expect(chop).toHaveBeenCalledTimes(1);
    walking = false;
    chop(host, false); // walker arrival callback
    clock.mockReturnValue(2 * CHOP_REPEAT_MS);
    trees.update();
    expect(chop).toHaveBeenCalledTimes(keepHolding ? 3 : 2);
    if (keepHolding) expect(chop).toHaveBeenLastCalledWith(host, true);
    input.release(at, false);
    clock.mockReturnValue(3 * CHOP_REPEAT_MS);
    trees.update();
    expect(chop).toHaveBeenCalledTimes(keepHolding ? 3 : 2);
  } finally {
    clock.mockRestore();
  }
});

it('a block in hand leaves natural ground intact while a fist can still dig it', () => {
  const { input, tick, hits, px } = sweepRow([5]);
  const at = { x: px(5), y: 320 };
  input.select('stone');
  input.press(at);
  tick(BREAK_AFTER_MS + REPEAT_MS);
  expect(input.punchHeld).toBe(false);
  expect(hits).toEqual([]);
  input.release(at, false);
  input.select(null);
  input.press(at);
  tick(REPEAT_MS + 1);
  expect(hits).toContain('5');
});

it.each([null, 'stone'])('leaving a precious block for empty space cancels its hold (%s)', (tool) => {
  const { input, tick, grid, hits, px, canvas } = sweepRow([]);
  setCell(grid, 5, 3, 4, kindIndex(grid, 'hearthstar'));
  input.select(tool);
  const at = { x: px(5), y: 320 };
  pointerEvent(canvas, 'pointerdown', 0);
  input.press(at);
  if (tool) {
    pointerEvent(canvas, 'pointermove', BREAK_AFTER_MS + 1);
    input.move(at);
  }
  tick(PRECIOUS_HOLD_MS - 20);
  expect(input.punchHeld).toBe(true);
  const empty = { ...at, y: 250 };
  expect(input.pick(empty)).toBeNull();
  input.move(empty);
  tick(PRECIOUS_HOLD_MS);
  input.move(at);
  tick(PRECIOUS_HOLD_MS);
  expect(hits).toEqual([]);
});

function pointerEvent(canvas: EventTarget, type: string, ms: number, pointerType = 'touch') {
  const event = Object.assign(new Event(type), { pointerType, pointerId: 1 });
  canvas.dispatchEvent(Object.defineProperty(event, 'timeStamp', { value: ms }));
}

it.each(['tap', 'cancel', 'slide', 'hold', 'mouse', 'pen'])('1479: calm controls respect the original pointer limits for %s', (gesture) => {
  const setCalm = (on: boolean) => loadCalmControls({ get: () => on ? '1' : null, set: () => true, remove() {} });
  const before = calmControls();
  try {
    setCalm(true);
    const r = sweepRow([]);
    const at = { x: r.px(5), y: 320 };
    const pointerType = gesture === 'mouse' || gesture === 'pen' ? gesture : 'touch';
    r.input.select('stone');
    pointerEvent(r.canvas, 'pointerdown', 0, pointerType);
    setCalm(false); // The router can defer press until after pointerdown.
    r.input.press(at);
    if (pointerType !== 'touch' || gesture === 'hold') {
      pointerEvent(r.canvas, 'pointermove', pointerType === 'touch' ? CALM_TAP.ms : BREAK_AFTER_MS, pointerType);
      r.input.move(at);
      expect(r.hits).toEqual(['5']);
      r.input.release(at, false);
      expect(r.actions).toEqual([]);
      return;
    }
    r.tick(CALM_TAP.ms - 1);
    const end = { x: gesture === 'slide' ? r.px(6) : at.x + CALM_TAP.px - 1, y: at.y };
    r.input.move(end);
    expect(r.hits).toEqual(gesture === 'slide' ? ['act 5'] : []);
    r.input.release(end, gesture === 'tap', gesture === 'cancel');
    r.tick(REPEAT_MS + CALM_TAP.ms);
    expect(r.actions).toEqual(gesture === 'cancel' ? [] : ['place']);
    expect(getCell(r.grid, 5, 3, 4)).not.toBe(R_AIR);
  } finally {
    setCalm(before);
  }
});

// A row owns the press once started, even if the player releases after the deadline.
const blockPresses = [
  // controls, pointer, hold ms, early move at 0–7 / 8–11 / 12+ px
  [false, 'mouse', 300, ['tap', 'row', 'row']],
  [false, 'touch', 300, ['tap', 'row', 'row']],
  [true,  'mouse', 300, ['tap', 'row', 'row']],
  [true,  'touch', 450, ['tap', 'tap', 'row']],
] as const;
it.each(blockPresses.flatMap(([calm, pointer, hold, moves]) =>
  [0, 7, 8, 11, 12, 24].flatMap(px => {
    const early = moves[px < 8 ? 0 : px < 12 ? 1 : 2];
    return [
      { move: hold - 1, up: hold - 1, outcome: early },
      { move: hold - 1, up: hold + 1, outcome: early === 'row' ? 'row' : 'break' },
      { move: hold + 1, up: hold + 1, outcome: 'break' },
      { move: null, up: hold, outcome: 'break' },
      { move: null, up: hold - 1, outcome: 'tap' },
      ...(px === 0 ? [{ move: null, up: hold + REPEAT_MS + 1, outcome: 'repeat' }] : []),
      ...(px === 0 ? [null, 90].map(move => ({ move, up: 100, outcome: 'tap', stall: 700 })) : []),
      ...(early === 'row' ? [hold - 1, hold + 1].map(up => ({ move: up, up, outcome: 'camera' })) : []),
    ].map(test => ({ calm, pointer, hold, px, stall: 0, ...test }));
  })
))('1489 calm=$calm $pointer $px px, move=$move up=$up → $outcome', ({ calm, pointer, hold, px, move, up, outcome, stall }) => {
  const before = calmControls();
  const setCalm = (on: boolean) => loadCalmControls({ get: () => on ? '1' : null, set: () => true, remove() {} });
  try {
    setCalm(calm);
    vi.useFakeTimers();
    const r = sweepRow([], { durable: outcome === 'repeat' });
    const start = { x: r.px(outcome === 'camera' ? 14 : 5), y: 320 };
    const end = { ...start, x: start.x + px };
    r.input.select('stone');
    pointerEvent(r.canvas, 'pointerdown', 0, pointer);
    if (stall && move !== null) r.tick(stall); // The router can defer press during a stall.
    r.input.press(start);
    if (stall) {
      r.tick(stall);
      // The timeout can be delivered late, just ahead of a queued short lift.
      const now = vi.spyOn(performance, 'now').mockReturnValue(stall);
      vi.advanceTimersByTime(hold);
      now.mockRestore();
      expect(r.hits).toEqual([]);
    }
    if (outcome === 'repeat') {
      vi.advanceTimersByTime(hold - 1);
      expect(r.hits).toEqual([]);
      vi.advanceTimersByTime(1);
      expect(r.hits).toEqual(['5']);
      r.tick(REPEAT_MS + 1);
      expect(r.hits).toEqual(['5', '5']);
    }
    if (move !== null) {
      pointerEvent(r.canvas, 'pointermove', move, pointer);
      r.input.move(end);
      if (move < hold && outcome !== 'camera') {
        expect(r.hits).toEqual(outcome === 'row' ? ['act 5'] : []);
      }
    }
    pointerEvent(r.canvas, 'pointerup', up, pointer);
    const limits = calm && pointer === 'touch' ? CALM_TAP : DEFAULT_TAP;
    r.input.release(end, classifyPress(px, up, true, limits) === 'tap');
    vi.advanceTimersByTime(700);
    r.tick(REPEAT_MS + CALM_TAP.ms);
    const place = outcome === 'tap' || outcome === 'row';
    expect(r.hits).toEqual(outcome === 'repeat' ? ['5', '5'] : [place ? 'act 5' : outcome === 'camera' ? 'camera' : '5']);
    expect(r.actions).toEqual(place ? ['place'] : []);
  } finally {
    vi.useRealTimers();
    setCalm(before);
  }
});

for (const pointerType of ['touch', 'mouse']) for (const tool of [null, 'stone']) {
  const name = `${pointerType} / ${tool ?? 'fist'}`;
  function gesture(ground: number[] = []) {
    const row = sweepRow(ground);
    row.input.select(tool);
    pointerEvent(row.canvas, 'pointerdown', 0, pointerType);
    const at = (x: number) => ({ x: row.px(x), y: 320 });
    row.input.press(at(5));
    const hold = () => {
      pointerEvent(row.canvas, 'pointermove', BREAK_AFTER_MS + 1, pointerType);
      row.input.move(at(5));
    };
    return { ...row, at, hold };
  }

  it(`${name}: quick release, early slide and cancel have distinct effects`, () => {
    const tap = gesture();
    tap.input.release(tap.at(5), true);
    expect(tap.actions).toEqual([tool ? 'place' : 'punch']);
    const drag = gesture();
    drag.input.move(drag.at(6));
    drag.tick(REPEAT_MS + 1);
    drag.input.move(drag.at(7));
    drag.input.release(drag.at(7), false);
    expect(drag.actions).toEqual(tool ? ['place', 'place'] : ['punch']);
    const cancel = gesture();
    cancel.input.release(cancel.at(5), true, true);
    cancel.tick(BREAK_AFTER_MS + REPEAT_MS);
    expect(cancel.actions).toEqual(tool ? [] : ['punch']);
    expect(cancel.input.punchHeld).toBe(false);
  });

  it(`${name}: at the timeout even before a frame, neither slide nor release spends stock`, () => {
    for (const ground of [[], [5]]) for (const slide of [false, true]) {
      const r = gesture(ground);
      pointerEvent(r.canvas, slide ? 'pointermove' : 'pointerup', BREAK_AFTER_MS, pointerType);
      if (slide) {
        r.input.move(r.at(6));
        r.tick(REPEAT_MS + 1);
        r.input.move(r.at(7));
        r.tick(REPEAT_MS + 1);
      }
      r.input.release(r.at(5), true);
      expect(r.actions).not.toContain('place');
      if (slide && (!tool || !ground.length)) expect(r.hits).toContain('6');
      if (tool && ground.length) expect(r.hits).toEqual([]);
    }
  });

  it(`${name}: holding on ground, then sliding never builds`, () => {
    const r = gesture([5]);
    r.hold();
    r.tick(BREAK_AFTER_MS + REPEAT_MS);
    r.input.move(r.at(6));
    r.tick(REPEAT_MS + 1);
    r.input.move(r.at(7));
    r.input.release(r.at(7), false);
    expect(r.actions).not.toContain('place');
    if (tool) expect(r.hits).toEqual([]);
    else expect(r.hits).toContain('6');
  });

  it(`${name}: walk pauses a hold, resumes on the new target and cancels a preview`, () => {
    for (const afterHold of [true, false]) {
      const r = gesture();
      if (afterHold) r.hold();
      const before = r.hits.length;
      r.stick.m = 1;
      r.input.move(r.at(6));
      r.tick(REPEAT_MS + 1);
      expect(r.hits).toHaveLength(before);
      r.stick.m = 0;
      r.tick(REPEAT_MS + 1);
      expect(r.hits.slice(before)).toEqual(tool && !afterHold ? [] : ['6']);
      r.input.release(r.at(6), true);
      expect(r.actions).not.toContain('place');
    }
  });

  it(`${name}: release or cancel during a slide, hold or walk stops all later input`, () => {
    for (const phase of ['slide', 'hold', 'walk']) for (const cancel of [true, false]) {
      const r = gesture();
      if (phase !== 'slide') r.hold();
      if (phase === 'walk') r.stick.m = 1;
      r.input.move(r.at(6));
      const before = [...r.hits];
      if (cancel) r.canvas.dispatchEvent(new Event('pointercancel'));
      else r.input.release(r.at(6), false);
      r.stick.m = 0;
      r.tick(REPEAT_MS + 1);
      r.input.move(r.at(7));
      r.tick(REPEAT_MS + 1);
      expect(r.hits).toEqual(before);
      expect(r.input.punchHeld).toBe(false);
    }
  });

  it(`${name}: walking interrupts an early slide, only the fist resumes`, () => {
    const r = gesture();
    r.input.move(r.at(6));
    r.stick.m = 1;
    r.tick(16);
    r.input.move(r.at(7));
    r.stick.m = 0;
    r.tick(REPEAT_MS + 1);
    r.input.move(r.at(6));
    r.input.release(r.at(6), false);
    expect(r.actions).toEqual([tool ? 'place' : 'punch']);
    expect(r.hits.includes('7')).toBe(!tool);
  });

  it.each(['release', 'cancel', 'walk', 'miss', 'block'])(`${name}: block to tree to %s stops the old chop`, async (end) => {
    const { input, tick, at, hold, camera, grid, hooks, stick, hits, actions } = gesture();
    hold(); // Establish the block hold before the neighbouring crown enters picking range.
    expect(input.punchHeld).toBe(true);
    const chop = vi.fn();
    const trees = createRealmTrees3d({
      scene: new Group(), camera: () => camera, grid: () => null, fishing: () => false,
      api: { getRealmTrees: async () => [{ key: '6,3,4', x: 6, y: 3, z: 4, kind: 'oak', stage: 'grown' }] },
      tool: () => input.tool, busy: () => false, reducedMotion: () => true, chop,
    } as unknown as RealmTrees3dHooks);
    await trees.sync();
    hooks.slideTree = trees.slide;
    hooks.releaseTree = vi.fn(trees.release);
    setCell(grid, 3, 4, 4, kindIndex(grid, 'planks'));
    if (tool) expect(trees.press(at(6), input.pick(at(6)))).toBe(false);
    input.move(at(6));
    trees.update();
    expect(chop).toHaveBeenCalledWith({ x: 6, y: 3, z: 4 }, true);
    expect(input.punchHeld).toBe(false);
    if (end === 'release' || end === 'cancel') input.release(at(6), false, end === 'cancel');
    if (end === 'miss') {
      input.move({ x: 1, y: 1 });
      expect(hooks.releaseTree).toHaveBeenCalledOnce();
    }
    if (end === 'walk') {
      stick.m = 1;
      tick(16);
      input.move(at(3));
      stick.m = 0;
    } else input.move(at(3));
    tick(REPEAT_MS + 1);
    expect(hooks.releaseTree).toHaveBeenCalled();
    expect(hits.includes('3')).toBe(end !== 'release' && end !== 'cancel');
    expect(input.tool).toBe(tool);
    expect(actions).not.toContain('place');
    input.release(at(3), false);
    expect(input.punchHeld).toBe(false);
  });
}

it.each(['direct', 'tree', 'tree then block', 'tree then walk'])('a %s return protects pressed and swept crop hosts', async route => {
  const { input, hits, picks, tick, px, plants, grid, hooks, stick } = sweepRow([]);
  const at = (x: number) => ({ x: px(x), y: 320 });
  const beat = () => tick(REPEAT_MS + 1);
  for (const x of [3, 5, 6]) setCell(grid, x, 4, 4, kindIndex(grid, 'planks'));
  for (const x of [3, 5]) plants[`${x},4,4`] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  hooks.slideTree = (_, hit) => hit?.x === 7;
  input.press(at(5));
  expect(picks).toEqual(['5']);
  input.move(at(3));
  beat();
  expect(hits).toEqual(['3']);
  if (route !== 'direct') {
    input.move(at(7));
    input.move(at(7));
    expect(input.punchHeld).toBe(false);
  }
  if (route === 'tree then block') {
    input.move(at(6));
    beat();
  }
  if (route === 'tree then walk') stick.m = 1;
  input.move(at(5));
  stick.m = 0;
  beat();
  input.move(at(3));
  beat();
  if (route !== 'tree then block') input.move(at(6));
  beat();
  expect(hits).toEqual(['3', '6']);
  input.release(at(route === 'tree then block' ? 3 : 6), false);
  await Promise.resolve();
  tick(PICK_REST_S * 1000 + 1);
  input.press(at(5));
  expect(hits).toEqual(['3', '6', 'act 5']);
  input.release(at(5), false);
});

it('walking while holding over a harvested crop leaves its block intact and allows the next block', () => {
  const { input, hits, picks, tick, px, ripe, stick } = sweepRow([]);
  ripe(4);
  const crop = { x: px(4), y: 320 };
  const next = { x: px(5), y: 320 };
  input.press(crop);
  expect(picks).toEqual(['4']);
  stick.m = 1;
  input.move(crop);
  tick(REPEAT_MS + 1);
  stick.m = 0;
  tick(REPEAT_MS + 1);
  expect(hits).toEqual([]);
  input.move(next);
  tick(REPEAT_MS + 1);
  expect(hits).toEqual(['5']);
  input.release(next, false);
});

it.each(['ripe', 'gone', 'replanted', 'tool change', 'reset', 'same cell', 'action'])('keeps a second harvest tap through impact only for the original bed (%s)', async state => {
  let finish!: () => void;
  const impact = new Promise<void>(resolve => { finish = resolve; });
  const { input, hits, picks, tick, px, ripe, plants } = sweepRow([], { impact });
  ripe(4);
  ripe(5);
  for (const x of [4, 5]) {
    if (x === 5 && state === 'action') {
      input.action(true);
      input.action(false);
      continue;
    }
    const point = { x: px(state === 'same cell' ? 4 : x), y: 320 };
    input.press(point);
    input.release(point, true);
  }
  expect(picks).toEqual(['4']);
  if (state === 'gone') delete plants['5,3,4'];
  if (state === 'replanted') plants['5,3,4']!.plantedAt = 2;
  if (state === 'tool change') input.select('turnip_seed');
  if (state === 'reset') input.reset();
  finish();
  await new Promise(resolve => setTimeout(resolve, 0));
  tick(REPEAT_MS + 1);
  tick(REPEAT_MS + 1);
  expect(picks).toEqual(state === 'ripe' || state === 'action' ? ['4', '5'] : ['4']);
  expect(hits).toEqual([]);
});

it('waits out the punch cooldown even if the previous harvest already finished', () => {
  const ready = vi.fn(() => false);
  const { input, picks, tick, px, ripe } = sweepRow([], { ready });
  ripe(5);
  const point = { x: px(5), y: 320 };
  input.press(point);
  input.release(point, true);
  tick(20);
  expect(picks).toEqual([]);
  ready.mockReturnValue(true);
  tick(REPEAT_MS);
  expect(picks).toEqual(['5']);
});

it('TESTER 18 DEC H2: a sweep that starts on a ripe crop goes on over the other ripe crops', () => {
  const { input, hits, picks, tick, px, ripe } = sweepRow([]);
  for (const x of [4, 5, 6]) ripe(x);
  input.press({ x: px(4), y: 320 });
  expect(picks).toEqual(['4']); // the press's own crop
  input.move({ x: px(5), y: 320 });
  input.move({ x: px(6), y: 320 });
  for (let i = 0; i < 4; i++) tick(REPEAT_MS + 1);
  expect(hits).toEqual(['5', '6']); // both dragged-over crops, never their host blocks
  input.release({ x: px(6), y: 320 }, false);
});

it('AUDIT 27 DEC: a sweep that starts on a ripe block-seed crop takes the others too; from a young one it stays put', () => {
  const start = (readyAt: number) => {
    const r = sweepRow([]);
    for (const x of [4, 5, 6]) r.plants[`${x},3,4`] = { seed: 'dirt_seed', plantedAt: 1, readyAt: x === 4 ? readyAt : 4 };
    r.input.press({ x: r.px(4), y: 320 });
    delete r.plants['4,3,4']; // the punch took it
    r.input.move({ x: r.px(5), y: 320 });
    r.input.move({ x: r.px(6), y: 320 });
    for (let i = 0; i < 4; i++) r.tick(REPEAT_MS + 1);
    return r.hits;
  };
  expect(start(4)).toEqual(['act 4', '5', '6']);
  expect(start(9)).toEqual(['act 4']);
});

it('TESTER 18 DEC M1: a passing sweep breaks placed blocks but leaves the natural ground; a ground press digs on', () => {
  const placed = sweepRow([5]);
  expect(breakable(placed.grid, 5, 3, 4)).toBe(true);
  placed.input.press({ x: placed.px(4), y: 320 });
  placed.input.move({ x: placed.px(5), y: 320 });
  placed.input.move({ x: placed.px(6), y: 320 });
  for (let i = 0; i < 6; i++) placed.tick(REPEAT_MS + 1);
  expect(placed.hits).toEqual(['act 4', '4', '6']); // 5 is the land's own ground: left alone
  const dig = sweepRow([4, 5]);
  dig.input.press({ x: dig.px(4), y: 320 });
  dig.input.move({ x: dig.px(5), y: 320 });
  for (let i = 0; i < 4; i++) dig.tick(REPEAT_MS + 1);
  expect(dig.hits).toEqual(['act 4', '4', '5']);
});

it('TESTER 20 DEC CLARITY 3: seeds in hand harvest a grown crop in front (Action and hold), a young one is still a splice', () => {
  const ripe = controls();
  ripe.plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  ripe.input.select('turnip_seed');
  ripe.input.action(true);
  expect(ripe.actions).toEqual(['pick']);
  const young = controls();
  young.plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 9 };
  young.input.select('turnip_seed');
  young.input.action(true);
  expect(young.actions).toEqual(['plant']);
});

it('TESTER 20 DEC C: the crop you just planted is harvested once ripe, not a second seed beside it', async () => {
  const { input, actions, plants, tick } = controls({ kind: 'planted' });
  input.select('turnip_seed');
  tick(1); // the land is live (the bed is only remembered while it is)
  input.action(true);
  input.action(false);
  await new Promise(r => setTimeout(r, 0));
  // the planted seed stands under way: the bed remembers it
  plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 9 };
  tick(1);
  expect(actions).toEqual(['plant']);
  plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  input.action(true);
  expect(actions).toEqual(['plant', 'pick']);
});

it('FIRST HARVEST 23 DEC: the fist takes a grown crop beside the player before the ground, and a held dig stays a dig', () => {
  const beside = controls({ kind: 'planted' });
  beside.plants['4,3,5'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  beside.input.action(true);
  expect(beside.actions).toEqual(['pick']);
  const wall = controls({ kind: 'planted' });
  wall.plants['4,3,5'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  setCell(wall.grid, 5, 4, 4, kindIndex(wall.grid, 'dirt'));
  wall.input.action(true);
  expect(wall.actions).toEqual(['punch']); // a block that stands in front keeps its place
  const young = controls({ kind: 'planted' });
  young.plants['4,3,5'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 9 };
  young.input.action(true);
  expect(young.actions).toEqual(['punch']);
  young.plants['4,3,5'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  young.tick(REPEAT_MS + 1);
  expect(young.actions).toEqual(['punch', 'punch']);
});

/** TOUCH AIM: the wide land under a finger. */
function finger() {
  const canvas = new EventTarget();
  const down = (pointerType = 'touch') => pointerEvent(canvas, 'pointerdown', 0, pointerType);
  const w = wide(canvas);
  w.input.select('stone');
  down();
  return { ...w, down, canvas };
}

it.each(['touch', 'mouse'])('HOLD TO BREAK (%s): a short press places on the block when let go', (pointer) => {
  const { input, acts, px, down, tick } = finger();
  down(pointer);
  input.press({ x: px(5), y: 320 });
  tick(BREAK_AFTER_MS - 20);
  expect(acts).toHaveLength(0);
  input.release({ x: px(5), y: 320 }, true);
  expect(acts).toEqual([['place', { x: 5, y: 4, z: 4 }]]);
});

it.each(['touch', 'mouse'])('HOLD TO BREAK (%s): resting on a block punches it at the beat and never places', (pointer) => {
  const { input, acts, px, down, tick, canvas } = finger();
  down(pointer);
  input.press({ x: px(5), y: 320 });
  pointerEvent(canvas, 'pointermove', BREAK_AFTER_MS + 1, pointer);
  input.move({ x: px(5), y: 320 });
  tick(REPEAT_MS + 1);
  input.release({ x: px(5), y: 320 }, false);
  tick(REPEAT_MS + 1);
  expect(acts).toEqual([['punch', { x: 5, y: 3, z: 4 }], ['punch', { x: 5, y: 3, z: 4 }]]);
});

it('HOLD TO BREAK: a precious block needs clearly longer, and sliding onto one never breaks it', () => {
  const a = finger();
  setCell(a.grid, 5, 3, 4, kindIndex(a.grid, 'hearthstar'));
  a.input.press({ x: a.px(5), y: 320 });
  pointerEvent(a.canvas, 'pointermove', BREAK_AFTER_MS + 1);
  a.input.move({ x: a.px(5), y: 320 });
  a.tick(PRECIOUS_HOLD_MS - 20);
  expect(a.acts).toEqual([]);
  a.tick(REPEAT_MS);
  expect(a.acts.map((x) => x[0])).toEqual(['punch']);
  const b = finger();
  setCell(b.grid, 6, 3, 4, kindIndex(b.grid, 'hearthstar'));
  b.input.select(null);
  b.input.press({ x: b.px(5), y: 320 });
  b.input.move({ x: b.px(6), y: 320 });
  for (let i = 0; i < 8; i++) b.tick(PRECIOUS_HOLD_MS);
  expect(b.acts.every((x) => x[1].x === 5)).toBe(true);
});

it('pending hold: stopping after a walk cannot break the original block', () => {
  const stick = { x: 0, y: 0, m: 0 };
  const { input, acts, px, tick } = wide(undefined, { stick });
  input.select('stone');
  const at = { x: px(5), y: 320 };
  expect(input.press(at)).toBe(true);
  stick.m = 1;
  tick(16);
  stick.m = 0;
  tick(BREAK_AFTER_MS + REPEAT_MS);
  input.release(at, false);
  expect(acts).toEqual([]);
});

it('pending hold: releasing while walking spends no block', () => {
  const stick = { x: 0, y: 0, m: 0 };
  const { input, acts, px, tick } = wide(undefined, { stick });
  input.select('stone');
  const at = { x: px(5), y: 320 };
  expect(input.press(at)).toBe(true);
  stick.m = 1;
  tick(16);
  input.release(at, true);
  tick(BREAK_AFTER_MS + REPEAT_MS);
  expect(acts).toEqual([]);
});

it('HOLD ON AND WALK: after the stick rests the held punch takes what is under the finger, never the old far block', () => {
  const stick = { x: 0, y: 0, m: 0 };
  const { input, acts, px, tick, walker } = wide(undefined, { stick });
  input.press({ x: px(5), y: 320 });
  tick(REPEAT_MS + 1);
  stick.m = 1;
  tick(REPEAT_MS + 1);
  const during = acts.length;
  tick(REPEAT_MS + 1);
  expect(acts).toHaveLength(during);
  walker.feet = { x: 11, y: 4, z: 4 };
  walker.body = { x: 11.5, y: 4, z: 4.5 };
  stick.m = 0;
  input.move({ x: px(12), y: 320 });
  tick(REPEAT_MS + 1);
  tick(REPEAT_MS + 1);
  expect(acts.slice(during).length).toBeGreaterThan(0);
  expect(acts.slice(during).every((x) => x[1].x !== 5)).toBe(true);
});

it('TOUCH AIM: a quick slide still draws the line from the pressed cell', () => {
  const { input, acts, px, tick } = finger();
  input.press({ x: px(4), y: 320 });
  input.move({ x: px(5), y: 320 });
  tick(200);
  input.move({ x: px(6), y: 320 });
  expect(acts.map((a) => a[1].x)).toEqual([4, 5]);
  tick(200);
  expect(acts.map((a) => a[1].x)).toEqual([4, 5, 6]);
  input.release({ x: px(6), y: 320 }, false);
  expect(acts).toHaveLength(3);
});

it('TOUCH AIM: a second finger or a cancelled press drops the shown block', () => {
  const a = finger();
  a.input.press({ x: a.px(5), y: 320 });
  a.down();
  a.input.release({ x: a.px(5), y: 320 }, false);
  const b = finger();
  b.input.press({ x: b.px(5), y: 320 });
  b.input.release({ x: b.px(5), y: 320 }, false, true);
  expect([...a.acts, ...b.acts]).toEqual([]);
});

it('a drag that starts out of reach moves the view and does nothing to the land; one in reach still works on it', () => {
  const { input, actions, camera } = controls();
  input.press({ x: -900, y: 320 });
  input.move({ x: -896, y: 320 });
  expect(camera.pan).not.toHaveBeenCalled();
  input.move({ x: -880, y: 320 });
  input.move({ x: -870, y: 325 });
  input.release({ x: -870, y: 325 }, false);
  expect(camera.pan.mock.calls).toEqual([[20, 0], [10, 5]]);
  expect(camera.panEnd).toHaveBeenCalledTimes(1);
  expect(actions).toEqual([]);
  input.press({ x: 270, y: 320 });
  input.move({ x: 200, y: 320 });
  expect(actions).toEqual(['punch']);
  expect(camera.pan).toHaveBeenCalledTimes(2);
});

it.each(['press', 'tapWalk'] as const)('SWIM 26 DEC: %s on water swims there when no rod or block takes the tap', method => {
  const { input, water, act, at, walkTo, deck } = pier();
  water.mockReturnValue(false);
  input.select(null);
  if (method === 'press') { input.press(at); input.release(at, true); } else input.tapWalk(at);
  expect(act).not.toHaveBeenCalled();
  expect(walkTo).toHaveBeenCalledWith({ ...deck, y: deck.y - 1 });
});

it('KNOPPEN 27 DEC: after the last crop a fast tapper digs nothing up, and a moment later the button is the hand again without a step', async () => {
  const { input, actions, tick, plants, label } = controls();
  plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  input.action(true);
  input.action(false);
  delete plants['5,3,4'];
  tick(100);
  input.action(true);
  input.action(false);
  expect(actions).toEqual(['pick']);
  tick(100);
  expect(label.mock.lastCall?.[0]).toBe('Done');
  await new Promise(r => setTimeout(r, 0)); // the pick is answered
  tick(PICK_REST_S * 1000);
  tick(16);
  expect(label.mock.lastCall?.[0]).toBe('Punch');
});

it('KNOPPEN 27 DEC: with the rod in the hand the button says Fish, casts on near water and never punches', () => {
  const tap = vi.fn();
  const { input, actions, tick, grid, label } = controls(null, { fishing: false, tap }, true);
  tick(16);
  expect(label.mock.lastCall?.slice(0, 2)).toEqual(['Fish', false]);
  input.action(true);
  input.action(false);
  setCell(grid, 6, 3, 4, R_WATER);
  tick(16);
  expect(label.mock.lastCall?.slice(0, 2)).toEqual(['Fish', true]);
  input.action(true);
  expect(tap).toHaveBeenCalledOnce();
  tick(REPEAT_MS + 1);
  tick(REPEAT_MS + 1);
  input.action(false);
  expect(actions).toEqual([]);
  expect(tap).toHaveBeenCalledOnce();
});

it('28 DEC: tapping Punch on after a harvest with seeds in hand sows nothing; after a rest the button plants', async () => {
  const { input, actions, tick, plants, toast } = controls();
  input.select('turnip_seed');
  plants['5,3,4'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  const tap = (): void => { input.action(true); input.action(false); };
  tap();
  delete plants['5,3,4'];
  await new Promise(r => setTimeout(r, 0));
  for (let i = 0; i < 3; i++) { tick(800); tap(); }
  expect(actions).toEqual(['pick']);
  expect(toast).toHaveBeenLastCalledWith('Pause a moment, then plant.'); // a refused tap says why
  tick(PICK_REST_S * 1000 + 16);
  tap();
  expect(actions).toEqual(['pick', 'plant']);
});

it.each([3, 2, 1])('the Fish button finds top water in row %i from a bank with the feet in row 4', (row) => {
  const tap = vi.fn();
  const { input, grid } = controls(null, { fishing: false, tap }, true);
  setCell(grid, 5, 3, 4, R_AIR);
  setCell(grid, 5, row, 4, R_WATER);
  input.action(true);
  expect(tap).toHaveBeenCalledWith(expect.objectContaining({ water: { x: 5, z: 4 } }));
});

it('FARM 1 JAN: the fist harvests a ripe crop a few steps off before it digs the land ground, never before a built block', () => {
  // natural: the seed's own cell kind under the front, so a punch there would dig a pit
  const farm = controls();
  setCell(farm.grid, 5, 3, 4, baseCell(farm.grid.gen, farm.grid.seed, 5, 3, 4));
  setCell(farm.grid, 4, 3, 6, kindIndex(farm.grid, 'dirt'));
  farm.plants['4,3,6'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  farm.input.action(true);
  expect(farm.actions).toEqual(['pick']);
  const built = controls();
  setCell(built.grid, 5, 3, 4, kindIndex(built.grid, 'planks'));
  setCell(built.grid, 4, 3, 6, kindIndex(built.grid, 'dirt'));
  built.plants['4,3,6'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  built.input.action(true);
  expect(built.actions).toEqual(['punch']);
});

it('1373: Plant keeps the young seed in front selected even with free neighbours', () => {
  const target = vi.fn();
  const { input, plants, grid, tick } = controls(null, undefined, false, false, target);
  for (const [x, z] of [[4, 4], [5, 4], [5, 5]] as const) setCell(grid, x, 3, z, kindIndex(grid, 'dirt'));
  plants['5,3,4'] = { seed: 'dirt_seed', plantedAt: 1, readyAt: 9 };
  input.select('dirt_seed');
  tick(16);
  expect(showTag).toHaveBeenLastCalledWith('Same seed. Tap to inspect', 180, 200);
  // a different seed still aims at the young plant: that is the splice
  input.select('hearthstar_seed');
  tick(16);
  expect(showTag).toHaveBeenLastCalledWith('These seeds cannot mix', 180, 200);
});

it('1366: holding Plant sows one block seed even with another free top', () => {
  const { input, plants, actions, tick } = controls({ kind: 'planted' });
  input.select('dirt_seed');
  input.action(true);
  plants['5,3,4'] = { seed: 'dirt_seed', plantedAt: 1, readyAt: 9 };
  tick(REPEAT_MS + 1);
  tick(REPEAT_MS + 1);
  input.action(false);
  expect(actions).toEqual(['plant']);
});

it.each([1, 2])('1366: a ripe tree on the plate %i steps away cannot hide a reachable crop', distance => {
  const { input, plants, actions, grid, walker } = controls();
  walker.body.y = walker.feet.y = 2;
  for (const x of [4, 5]) {
    setCell(grid, x, 3, 4, R_AIR);
    setCell(grid, x, 1, 4, baseCell(grid.gen, grid.seed, x, 1, 4));
  }
  setCell(grid, 4, 0, 4 + distance, R_BEDROCK);
  plants[`4,0,${4 + distance}`] = { seed: 'dirt_seed', plantedAt: 1, readyAt: 4 };
  setCell(grid, 4, 1, 7, kindIndex(grid, 'dirt'));
  plants['4,1,7'] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 4 };
  input.action(true);
  expect(actions).toEqual(['pick']);
});

it('1373: a second press stays on the sown block instead of choosing an unchecked neighbour', () => {
  const { input, plants, grid, plantCells, tick } = controls();
  for (const [x, z] of [[4, 4], [5, 4], [5, 5]] as const) setCell(grid, x, 3, z, kindIndex(grid, 'dirt'));
  input.select('dirt_seed');
  input.action(true);
  input.action(false);
  plants['5,3,4'] = { seed: 'dirt_seed', plantedAt: 1, readyAt: 9 };
  tick(600);
  input.action(true);
  expect(plantCells).toMatchObject([{ x: 5, y: 3, z: 4 }, { x: 5, y: 3, z: 4 }]);
});
