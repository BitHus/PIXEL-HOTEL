// Two taps on a duck: the first starts a walk, the second (now near) feeds. The first walk's arrival must not feed or cast again.
import type * as THREE from 'three';
import { Raycaster } from 'three';
import type { Point } from '@pixel-hotel/shared';
import { expect, it, vi } from 'vitest';
import type { Place3d } from '../game/places3d.ts';
import { U } from '../kit.ts';
import { addDuckFeeding, type DuckFeedHooks } from './duckFeed3d.ts';

vi.mock('../audio/audio3d.ts', () => ({ audio3d: { sfx() {} } }));
vi.mock('./parkLife3d.ts', () => ({ activeParkLife: () => ({ pickDuck: () => ({ x: 20, z: 0 }), feed() {} }) }));
const settle = () => new Promise((r) => setTimeout(r, 0));

it('feeding from near forgets the earlier walk', async () => {
  const me = { pos: { x: 0, y: 0 }, follow: (_: readonly Point[], there: () => void) => void (arrive = there) };
  let arrive = (): void => {};
  const feedDucks = vi.fn(async () => 'barley');
  const place = { tap: vi.fn(() => true), leave() {} } as unknown as Place3d;
  addDuckFeeding(place, { api: { feedDucks, walk: async () => [{ x: 0, y: 0 }, { x: 9, y: 0 }] }, me, toast() {}, afterChange() {} } as unknown as DuckFeedHooks);
  const tap = (): boolean => place.tap(new Raycaster() as THREE.Raycaster, null) as boolean;
  tap();
  await settle();
  me.pos.x = 20 * U; // walked up, not quite at the end of the path
  tap();
  await settle();
  expect(feedDucks).toHaveBeenCalledTimes(1);
  arrive();
  await settle();
  expect(feedDucks).toHaveBeenCalledTimes(1);
});
