import { expect, it } from 'vitest';
import { Group } from 'three';
import { placeRealmBlock, standable } from '@pixel-hotel/shared';
import { emptyGrid, realmKit } from '../../../../shared/src/realm/testKit.ts';
import type { ToastAction } from '../../ui/toast.ts';
import { crossNext, gardenPosts, type BuildSite } from './crossNext.ts';
import { crossPosts3d } from './crossPosts3d.ts';

const bricks = { from: 'splice', item: 'brick', qty: 2 } as const;

it('waits for the chosen block and consent, then each real placement consumes one block and fills one ghost', () => {
  const { s, g, body } = realmKit({ brick: 2 });
  const site: BuildSite = { grid: g, realm: s.realm, body, tool: null };
  const parent = new Group();
  const actions: ToastAction[] = [];
  const guide = crossPosts3d(parent, () => site, (_, a) => { if (a) actions.push(a); });
  guide.offer('brick');
  guide.update();
  expect(actions).toHaveLength(0);
  site.tool = 'brick';
  guide.update();
  expect(parent.children).toHaveLength(0);
  actions[0]!.run();
  guide.update();
  const visible = () => parent.children.filter(c => c.visible);
  expect(visible()).toHaveLength(2);
  const [a, b] = visible().map(c => c.position);
  const gap = a!.clone().lerp(b!, 0.5).floor();
  expect(a!.distanceTo(b!)).toBe(2);
  expect(standable(g, gap.x, gap.y, gap.z)).toBe(true);
  let state = s;
  for (const [i, ghost] of visible().entries()) {
    const { x, y, z } = ghost.position.clone().floor();
    const result = placeRealmBlock(state, g, { x, y: y - 1, z, n: [0, 1, 0] }, 'brick', 100 * (i + 1), body);
    if (!result.ok) throw Error(result.problem);
    state = result.state;
    site.realm = state.realm;
    guide.update();
    expect(visible()).toHaveLength(1 - i);
    expect(state.player.materials.brick ?? 0).toBe((s.player.materials.brick ?? 0) - i - 1);
  }
});

it('avoids unsupported posts and discards an old offer on leaving the land', () => {
  const { s, g, body } = realmKit();
  const site = { grid: g, realm: s.realm, body, tool: 'clay' };
  expect(gardenPosts({ ...site, grid: emptyGrid() })).toBeNull();
  const parent = new Group();
  const actions: ToastAction[] = [];
  const guide = crossPosts3d(parent, () => site, (_, a) => { if (a) actions.push(a); });
  guide.offer('clay');
  guide.update();
  site.grid = emptyGrid();
  actions[0]!.run();
  expect(actions[1]?.label).toBe('Try here');
  site.grid = g;
  guide.clear();
  actions[1]!.run();
  guide.update();
  expect(parent.children).toHaveLength(0);
});

it('offers the two bridge posts from a clay and stone harvest even without a bonus seed', () => {
  expect(crossNext([bricks], new Set())).toEqual({ item: 'brick', text: '2 bricks for posts' });
  expect(crossNext([{ ...bricks, item: 'brick_seed', qty: 1 }, bricks], new Set())?.item).toBe('brick');
});

it('skips other sources, seed-only pickups, single bonuses and previous offers', () => {
  expect(crossNext([], new Set())).toBeNull();
  expect(crossNext([{ ...bricks, from: 'block_break' }, { ...bricks, from: 'harvest' }, { ...bricks, from: 'drop' },
    { ...bricks, qty: 1 }, { ...bricks, item: 'brick_seed' }], new Set())).toBeNull();
  expect(crossNext([bricks], new Set(['brick']))).toBeNull();
  expect(crossNext([bricks, { ...bricks, item: 'clay', qty: 4 }], new Set(['brick']))?.text).toBe('4 clay blocks');
  expect(crossNext([{ ...bricks, item: 'mossy_stone' }], new Set())?.text).toBe('2 mossy stones');
});

it('adds separate pickups from the same cross material in this tick and counts merged piles once', () => {
  expect(crossNext([bricks, { ...bricks, qty: 3 }, { ...bricks, from: 'block_break' }, { ...bricks, item: 'clay' }], new Set())?.text)
    .toBe('5 bricks for posts');
  expect(crossNext([{ ...bricks, qty: 4 }], new Set())?.text).toBe('4 bricks for posts');
});
