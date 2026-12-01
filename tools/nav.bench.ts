// Speed of the A* path finder on the biggest room (npm run bench, a plain tsx script). Not part of npm test.
import { buildNavGrid, findPath } from '../shared/src/nav.ts';
import { createRoom } from '../shared/src/room.ts';

const big = createRoom(2, 'hotel', 3, 1); // 26 x 18 cells
const blockers = Array.from({ length: 12 }, (_, i) => ({ x: 64 + i * 64, y: i % 2 ? 0 : 128, w: 32, h: 448 }));
const grid = buildNavGrid(big, blockers);

const t0 = performance.now();
for (let i = 0; i < 200; i++) findPath(grid, { x: 20, y: 300 }, { x: 810, y: 300 });
console.log(`findPath across the biggest room: ${((performance.now() - t0) / 200).toFixed(2)} ms average`);
