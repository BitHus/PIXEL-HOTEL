import { BASE_CATCH_TYPES, newGrid, R_WATER, setCell } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { jumpParts } from './fishJumpPlan.ts';

it('skips puddles, then uses the colours of fish that can bite in small water', () => {
  const g = newGrid(2, 42, 16);
  const x = g.x0 + 2, z = g.z0 + 2;
  const at = { x, y: 3.8, z };
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) setCell(g, x + dx, 3, z + dz, R_WATER);
  expect(jumpParts(g, {}, at, 1)).toBeNull();
  setCell(g, x + 1, 3, z + 1, R_WATER);
  const allowed = BASE_CATCH_TYPES.filter(c => c.kind === 'fish' && c.rank === 'common').map(c => c.icon.colors.slice(0, 2).join());
  const seen = new Set<string>();
  for (let n = 0; n < 32; n++) {
    const colors = jumpParts(g, {}, at, n)!.slice(0, 2).map(p => p.pal).join();
    expect(allowed).toContain(colors);
    seen.add(colors);
  }
  expect(seen.size).toBeGreaterThan(1);
});
