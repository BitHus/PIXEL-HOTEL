import { expect, it } from 'vitest';
import { turnFacing } from '@pixel-hotel/shared';
import { turnLabel } from './ghost3d.ts';

it('labels the new orientation of an existing block', () => {
  expect(turnLabel({ kind: 'stairs', facing: turnFacing('oak_stairs', 3) })).toBe('Stairs rise north');
  expect(turnLabel({ kind: 'pane', facing: turnFacing('window_pane', 0) })).toBe('Pane north-south');
  expect(turnLabel({ kind: 'fence', facing: turnFacing('plank_fence', 1) })).toBe('Fence east-west');
});
