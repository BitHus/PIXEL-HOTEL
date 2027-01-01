import { expect, it } from 'vitest';
import { realmKit } from './testKit.ts';
import { realmSaplingProblem, realmTreePlantProblem, wildTreesOf } from './trees.ts';
import { R_STONE, setCell } from './grid.ts';

it('checks tree spacing and the entire sapling column before showing a valid target', () => {
  const { s, g, ground, body } = realmKit();
  const wild = wildTreesOf(s.realm)[0]!;
  const near = { x: wild.x + 1, y: wild.y, z: wild.z };
  const check = (host: typeof ground) => {
    const preview = realmSaplingProblem(s.realm, g, host, 'oak_sapling', 10, body, 0);
    expect(preview).toBe(realmTreePlantProblem(s, g, host, 'oak_sapling', 10, body));
    return preview;
  };
  expect(check(near)).toBe('tree_space');
  expect(check(ground)).toBeNull();
  setCell(g, ground.x, ground.y + 2, ground.z, R_STONE);
  expect(check(ground)).toBe('taken');
});
