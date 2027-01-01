import { expect, it } from 'vitest';
import { decodeRealm } from './codec.ts';
import { kindOf } from './grid.ts';
import { placeRealmBlock, realmPlaceProblem, writeRealmCell } from './place.ts';
import { realmKit } from './testKit.ts';
import { undoRealmLine } from './undo.ts';

const up = [0, 1, 0] as const;

it('refuses a half slab under an existing stone in both preview and placement, but allows a full block', () => {
  const { s, g, ground } = realmKit({ granite_slab: 1, stone: 1 });
  const gap = { ...ground, y: ground.y + 1 };
  const state = { ...s, realm: writeRealmCell(s.realm, g, { ...gap, y: gap.y + 1 }, 'stone') };
  expect(realmPlaceProblem(state.realm, g, gap, null, 0, 'granite_slab')).toBe('stairs');
  expect(placeRealmBlock(state, g, { ...ground, n: up }, 'granite_slab', 100, null)).toEqual({ ok: false, problem: 'stairs' });
  expect(kindOf(g, gap.x, gap.y, gap.z)).toBe('air');
  expect(state.player.materials.granite_slab).toBe(1);
  expect(placeRealmBlock(state, g, { ...ground, n: up }, 'stone', 200, null).ok).toBe(true);
});

it('undo restores the lava and air of a mixed line and returns each stone just once', () => {
  const { s, g, ground } = realmKit({ stone: 2 });
  const { x, z } = ground;
  const y = ground.y + 1;
  const state = { ...s, realm: writeRealmCell(s.realm, g, { x, y, z }, 'lava') };
  const first = placeRealmBlock(state, g, { ...ground, n: up }, 'stone', 100, null);
  if (!first.ok) throw new Error(first.problem);
  const second = placeRealmBlock(first.state, g, { ...ground, x: x + 1, n: up }, 'stone', 200, null);
  if (!second.ok) throw new Error(second.problem);
  const cells = [first.cell, second.cell];
  const undo = undoRealmLine(second.state, g, cells, 'stone', 300);
  expect(undo.returned).toBe(2);
  expect(undo.state.player.materials.stone).toBe(2);
  for (const grid of [g, decodeRealm(undo.state.realm)]) {
    expect(kindOf(grid, x, y, z)).toBe('lava');
    expect(kindOf(grid, x + 1, y, z)).toBe('air');
  }
  expect(undoRealmLine(undo.state, g, cells, 'stone', 400).returned).toBe(0);
});
