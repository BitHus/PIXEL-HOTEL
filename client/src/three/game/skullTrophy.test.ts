import { addSeen, enemyKey } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { pickRackLine, skullTrophyLine } from './skullTrophy.ts';

it('reads only Bone King victories and points to the next unlock without changing progress', () => {
  const other = addSeen({}, enemyKey('skeleton'), 20, 1);
  expect(skullTrophyLine(other)).toBe('Your Bone King wins: 0. 1 more for Knight helm.');
  const king = (n: number) => skullTrophyLine(Object.freeze(addSeen(other, enemyKey('bone_king'), n, 2)));
  expect(king(1)).toContain('2 more for Ember torch');
  expect(king(3)).toContain('2 more for Dusk wings');
  expect(king(5)).toBe('Your Bone King wins: 5. The crown fears you.');
});

it('counts visits to the next mine wearable and stops promising rewards once both are earned', () => {
  expect(pickRackLine(9)).toBe('Your mine visits: 9. 1 more for Miner lamp cap.');
  expect(pickRackLine(10)).toBe('Your mine visits: 10. 15 more for Ore hod.');
  expect(pickRackLine(25)).toBe('Your mine visits: 25. You know every seam.');
});
