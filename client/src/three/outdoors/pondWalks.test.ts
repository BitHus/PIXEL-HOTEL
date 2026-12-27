import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameAPI, Point, Room } from '@pixel-hotel/shared';
import type { Place3d } from '../game/places3d.ts';
import type { OwnAvatar3d } from '../people/ownAvatar.ts';
import { U } from '../kit.ts';
import { addDuckFeeding } from './duckFeed3d.ts';
import { SKIP_PILE, SKIP_STAND } from './pondJoys.ts';
import { addPondJoys } from './pondJoys3d.ts';

const duck = vi.hoisted(() => ({ at: { x: 30, z: 0 } as { x: number; z: number } | null, fed: 0 }));
vi.mock('./parkLife3d.ts', () => ({ activeParkLife: () => ({ pickDuck: () => duck.at, feed: () => void duck.fed++ }) }));
vi.mock('../audio/audio3d.ts', () => ({ audio3d: { sfx: vi.fn(), joy: vi.fn() } }));

/** A doll like Character: a new walk or a stop throws the old arrival away. */
function setup() {
  let arrive: (() => void) | null = null;
  const me = {
    pos: { x: 0, y: 0 },
    follow: (_p: Point[], done: () => void) => void (arrive = done),
    c: { root: new THREE.Object3D(), face: vi.fn(), gesture: vi.fn() },
  };
  const base = vi.fn(() => false);
  const place = { fishing: false, tap: base, update: vi.fn(), enter: vi.fn(), leave: vi.fn() };
  const api = { walk: vi.fn(async (to: Point): Promise<Point[] | null> => [{ x: 0, y: 0 }, to]), feedDucks: vi.fn(async () => 'barley') };
  const hooks = { api: api as unknown as GameAPI, me: me as unknown as OwnAvatar3d, toast: vi.fn(), afterChange: vi.fn(), scene: new THREE.Group() };
  const p = place as unknown as Place3d & { fishing: boolean };
  return {
    p, base, api, me, hooks,
    leave: () => (p as unknown as { leave(): void }).leave(),
    enter: () => (p as unknown as { enter(r: Room): void }).enter({} as Room),
    cutShort: () => (arrive = null),
    getThere: () => { const a = arrive; arrive = null; a?.(); },
  };
}
const settle = () => new Promise((r) => setTimeout(r, 0));
const ray = new THREE.Raycaster();

beforeEach(() => {
  duck.at = { x: 30, z: 0 };
  duck.fed = 0;
});

describe('feeding a far duck', () => {
  it('works again after the walk was cut short, and feeds once', async () => {
    const t = setup();
    addDuckFeeding(t.p, t.hooks);
    t.p.tap(ray, null);
    await settle();
    t.cutShort();
    t.p.tap(ray, null);
    await settle();
    t.getThere();
    await settle();
    expect(t.api.feedDucks).toHaveBeenCalledTimes(1);
    expect(duck.fed).toBe(1);
  });

  it('a double tap beside the duck throws one handful', async () => {
    const t = setup();
    duck.at = { x: 0.5, z: 0 };
    addDuckFeeding(t.p, t.hooks);
    t.p.tap(ray, null);
    t.p.tap(ray, null);
    await settle();
    expect(t.api.feedDucks).toHaveBeenCalledTimes(1);
  });

  it('throws nothing when there is no way to the bank, or after leaving the park', async () => {
    const t = setup();
    addDuckFeeding(t.p, t.hooks);
    t.api.walk.mockResolvedValueOnce(null);
    t.p.tap(ray, null);
    await settle();
    expect(t.hooks.toast).toHaveBeenCalledTimes(1);
    t.p.tap(ray, null);
    await settle();
    t.leave();
    t.getThere();
    await settle();
    expect(t.api.feedDucks).not.toHaveBeenCalled();
  });

  it('leaves the tap to the fishing while a cast is on its way', async () => {
    const t = setup();
    addDuckFeeding(t.p, t.hooks);
    t.p.fishing = true;
    t.p.tap(ray, null);
    await settle();
    expect(t.base).toHaveBeenCalledTimes(1);
    expect(t.api.walk).not.toHaveBeenCalled();
  });
});

describe('skipping a stone', () => {
  it('works again after the walk to the pebbles was cut short', async () => {
    const t = setup();
    addPondJoys(t.p, t.hooks);
    t.enter();
    const at = new THREE.Raycaster(new THREE.Vector3(SKIP_PILE.x, 20, SKIP_PILE.z), new THREE.Vector3(0, -1, 0));
    t.me.pos = { x: (SKIP_STAND.x + 12) * U, y: SKIP_STAND.z * U };
    t.p.tap(at, null);
    await settle();
    t.cutShort();
    t.p.tap(at, null);
    await settle();
    t.getThere();
    await settle();
    expect(t.me.c.face).toHaveBeenCalledTimes(1);
  });
});
