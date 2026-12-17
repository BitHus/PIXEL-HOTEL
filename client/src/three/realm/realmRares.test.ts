import fc from 'fast-check';
import { changedChunks, kindIndex, newGrid, R_AIR, REALM_MAX, setCell } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { chunkAreas } from './chunkScan.ts';
import { realmRareSpots, realmRareSpotsChanged } from './realmRares.ts';

it('LAND HOLD PERF: the changed-chunk rescan gives the same rare spots, in the same order, as a full scan', () => {
  fc.assert(
    fc.property(
      fc.array(fc.record({ x: fc.nat(63), y: fc.integer({ min: 1, max: 6 }), z: fc.nat(63), rare: fc.boolean(), air: fc.boolean() }), { minLength: 1, maxLength: 30 }),
      (edits) => {
        const g = newGrid(1, 1, REALM_MAX);
        // a few rare blocks to start from (some buried in stone, some open)
        for (const [x, z] of [[g.x0 + 3, g.z0 + 3], [g.x0 + 17, g.z0 + 9], [g.x0 + 31, g.z0 + 32]] as const) {
          setCell(g, x, 2, z, kindIndex(g, 'marble'));
          setCell(g, x, 3, z, kindIndex(g, 'stone'));
        }
        let spots = realmRareSpots(g);
        expect(spots.length).toBeGreaterThan(0); // marble is a rare block with an open side
        for (const e of edits) {
          const cell = { x: g.x0 + (e.x % g.size), y: e.y, z: g.z0 + (e.z % g.size) };
          setCell(g, cell.x, cell.y, cell.z, e.air ? R_AIR : kindIndex(g, e.rare ? 'marble' : 'stone'));
          spots = realmRareSpotsChanged(spots, g, changedChunks(cell));
          expect(spots).toEqual(realmRareSpots(g));
        }
      },
    ),
    { numRuns: 40 },
  );
});

it('chunkAreas clips to the grid and lists a chunk once', () => {
  const g = { x0: 0, z0: 0, size: 40 };
  expect(chunkAreas(g, [{ cx: 0, cz: 0 }, { cx: 0, cz: 0 }, { cx: -1, cz: 0 }])).toHaveLength(1);
  const [a] = chunkAreas(g, [{ cx: 2, cz: 2 }]);
  expect(a!.x1).toBeLessThanOrEqual(40);
  expect(a!.x0).toBeLessThan(a!.x1);
});
