// Speed of floor generation (npm run bench, a plain tsx script: vitest 5 has no bench API here). Not part of npm test:
// wall-clock numbers depend on the machine. The deterministic guard is the work budget in layout.test.ts.
import { generateFloor } from '../shared/src/dungeon/generate.ts';

const t0 = performance.now();
let worst = 0;
for (let seed = 1; seed <= 300; seed++) {
  const t = performance.now();
  generateFloor(seed, 1 + (seed % 3), 2);
  worst = Math.max(worst, performance.now() - t);
}
console.log(`generateFloor: ${((performance.now() - t0) / 300).toFixed(1)} ms average, ${worst.toFixed(1)} ms worst (300 seeds, round 2)`);
