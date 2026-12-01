import { defineConfig } from 'vitest/config';

// Two projects (docs/REVIEW-CODE-HEALTH.md section 4): 'fast' = every *.test.ts, 'slow' = *.slow.test.ts (full-open fuzz),
// run on at most 2 workers so it does not starve the fast files. `npm test` runs both; `npm run test:fast` skips slow.
// Speed measurements are *.bench.ts (npm run bench), never part of npm test.
const include = ['shared/**/*.test.ts', 'server/**/*.test.ts', 'client/**/*.test.ts'];

export default defineConfig({
  test: {
    testTimeout: 30_000,
    hookTimeout: 30_000,
    setupFiles: ['./vitest.setup.ts'],
    projects: [
      { extends: true, test: { name: 'fast', include, exclude: ['**/node_modules/**', '**/*.slow.test.ts'] } },
      { extends: true, test: { name: 'slow', include: include.map((g) => g.replace('.test.ts', '.slow.test.ts')), maxWorkers: 2, testTimeout: 120_000, sequence: { groupOrder: 1 } } },
    ],
  },
});
