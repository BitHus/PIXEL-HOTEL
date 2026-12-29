import { readFileSync } from 'node:fs';
import { glob } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Three projects. Loading the modules costs more than twice the tests themselves (29 Dec: 55% import, 28% tests), so:
//   'kept'  = test files that change nothing global: they run after each other in one worker that keeps the loaded modules.
//   'fast'  = every other *.test.ts (mocks, spies, fake timers, globals, browser storage): each file its own fresh worker.
//   'slow'  = *.slow.test.ts (full-open fuzz), on at most 2 workers so it does not starve the rest.
// A file is sorted by what it contains (FRESH below); a file that must start fresh for another reason says `// @fresh-worker` + why.
// VITEST_ISOLATE=1 gives every file a fresh worker, the old way (CI does this). `npm run test:fast` skips slow.
// Speed measurements are *.bench.ts (npm run bench), never part of npm test.
const root = dirname(fileURLToPath(import.meta.url));
const FRESH = /@fresh-worker|\bvi\b|globalThis|\bglobal\b|process\.|localStorage|sessionStorage|setRecipesOn|saveStorage|\bdocument\b|\bwindow\b|\bnavigator\b|\.prototype\.\w+ *=|Math\.random *=|Date\.now *=/;

const include = ['shared/**/*.test.ts', 'server/**/*.test.ts', 'client/**/*.test.ts'];
const never = ['**/node_modules/**', '**/*.slow.test.ts'];
const kept: string[] = [];
if (!process.env.VITEST_ISOLATE) {
  for await (const f of glob(['shared/src/**/*.test.ts', 'client/**/*.test.ts'], { cwd: root, exclude: ['**/node_modules/**', '**/*.slow.test.ts', '**/dist/**'] })) {
    if (!FRESH.test(readFileSync(`${root}/${f}`, 'utf8'))) kept.push(f.replaceAll('\\', '/'));
  }
}

export default defineConfig({
  test: {
    testTimeout: 30_000,
    hookTimeout: 30_000,
    setupFiles: ['./vitest.setup.ts'],
    projects: [
      ...(kept.length ? [{ extends: true as const, test: { name: 'kept', include: kept, isolate: false, env: { VITEST_KEPT: '1' } } }] : []),
      { extends: true, test: { name: 'fast', include, exclude: [...never, ...kept] } },
      { extends: true, test: { name: 'slow', include: include.map((g) => g.replace('.test.ts', '.slow.test.ts')), maxWorkers: 2, testTimeout: 120_000, sequence: { groupOrder: 1 } } },
    ],
  },
});
