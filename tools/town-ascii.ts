// TM6 TOWN CITY helper (docs/PLAN-TOWN-CITY.md): prints the town's cell map from the data (shared townMap.ts / square.ts) and checks
// that every stall front, door, pin and exit is reachable from the arrival. Run: npx tsx tools/town-ascii.ts
import {
  BUILD_CELL, isCanalWater, onBridge, onPlaza, onStreet, SQUARE_H, SQUARE_W, squareArrival, squareGrid, squarePath, squareScene, squareLookup, STALLS, STALL_D, STALL_W, stallFront, stallYard, TOWN, townPins, townExits, exitWalk, folkStops, districtAt,
} from '../shared/src/index.ts';

const g: string[][] = Array.from({ length: SQUARE_H }, (_r, r) =>
  Array.from({ length: SQUARE_W }, (_c, c) => (isCanalWater(c, r) ? '~' : onBridge(c, r) ? '=' : onStreet(c, r) ? ':' : onPlaza(c, r) ? 'o' : ({ cobble: '.', setts: ',', quay: '_', straw: '"', brick: '+' } as Record<string, string>)[districtAt(c, r)?.ground ?? 'cobble']!)),
);
const problems: string[] = [];
const put = (c: number, r: number, ch: string, what: string): void => {
  if (c < 0 || r < 0 || c >= SQUARE_W || r >= SQUARE_H) return void problems.push(`${what} off the town at ${c},${r}`);
  const was = g[r]![c]!;
  if (/[A-Za-np-z0-9#@*%&]/.test(was)) problems.push(`${what} overlaps '${was}' at ${c},${r}`);
  if (was === '~' && ch !== '~') problems.push(`${what} in the water at ${c},${r}`);
  if ((was === ':' || was === '=') && ch !== 'x') problems.push(`${what} on a street at ${c},${r}`);
  g[r]![c] = ch;
};
TOWN.buildings.forEach((b, i) => {
  const ch = b.typeId === 'town_tavern' ? 'T' : 'ABCDEFGHIJKLMNOPQRSUVWXYZ'[i % 25]!;
  for (let dc = 0; dc < b.w; dc++) for (let dr = 0; dr < b.d; dr++) put(b.col + dc, b.row + dr, ch, b.name);
});
STALLS.forEach((s, i) => {
  for (let dc = 0; dc < STALL_W; dc++) for (let dr = 0; dr < STALL_D; dr++) put(s.cell.c + dc, s.cell.r + dr, String(i % 10), s.id);
  const y = stallYard(s);
  if (y) for (let dr = 0; dr < 2; dr++) put(y.c, y.r + dr, '%', `${s.id} yard`);
});
for (const p of TOWN.props) for (let dc = 0; dc < (p.w ?? 1); dc++) for (let dr = 0; dr < (p.d ?? 1); dr++) put(p.col + dc, p.row + dr, p.kind === 'planter' ? '@' : '&', p.kind);
const sc = squareScene();
for (const it of sc.items) {
  if (!['square_fountain', 'square_board', 'bench', 'square_bed', 'square_bed_long', 'square_lamp'].includes(it.typeId)) continue;
  const t = squareLookup(it.typeId);
  const c0 = Math.round((it.x - t.w / 2) / BUILD_CELL);
  const r0 = Math.round((it.y - t.d) / BUILD_CELL);
  for (let dc = 0; dc < t.w / BUILD_CELL; dc++) for (let dr = 0; dr < t.d / BUILD_CELL; dr++) g[r0 + dr]![c0 + dc] = it.typeId === 'square_fountain' ? '#' : it.typeId === 'square_lamp' ? '!' : it.typeId === 'bench' ? 'b' : it.typeId === 'square_board' ? 'n' : '*';
}
const grid = squareGrid(sc);
const from = squareArrival();
const want: [string, { x: number; y: number }][] = [
  ...STALLS.map((s) => [`stall ${s.id}`, stallFront(s.id)!] as [string, { x: number; y: number }]),
  ...townPins().map((p) => [`pin ${p.id}`, p.walkTo] as [string, { x: number; y: number }]),
  ...townExits(TOWN.exits, true).map((e) => [`exit ${e.id}`, exitWalk(e)!] as [string, { x: number; y: number }]),
  ...folkStops().map((s, i) => [`stop ${i}`, s.at] as [string, { x: number; y: number }]),
  ...TOWN.standers.flatMap((s) => s.cells.map((c, i) => [`stander ${s.id}/${i}`, { x: (c[0] + 0.5) * BUILD_CELL, y: (c[1] + 0.5) * BUILD_CELL }] as [string, { x: number; y: number }])),
];
for (const [what, to] of want) {
  if (!to) continue;
  const c = Math.floor(to.x / BUILD_CELL);
  const r = Math.floor(to.y / BUILD_CELL);
  if (grid.blocked[r * grid.cols + c]) problems.push(`${what}: its cell ${c},${r} is blocked`);
  else if (!squarePath(sc, from, to, grid)) problems.push(`${what}: no way from the arrival to ${c},${r}`);
}
// Unreachable free cells (pockets).
let pockets = 0;
for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) {
  if (grid.blocked[r * grid.cols + c]) continue;
  if (!squarePath(sc, from, { x: (c + 0.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL }, grid)) { pockets++; if (g[r]![c] !== '~') g[r]![c] = '?'; }
}
console.log('     ' + Array.from({ length: SQUARE_W }, (_v, c) => (c % 10 === 0 ? String(c / 10) : ' ')).join(''));
console.log('     ' + Array.from({ length: SQUARE_W }, (_v, c) => String(c % 10)).join(''));
g.forEach((row, r) => console.log(String(r).padStart(3) + '  ' + row.join('')));
console.log(`houses ${TOWN.buildings.length}, props ${TOWN.props.length}, pockets ${pockets}`);
console.log(problems.length ? problems.join('\n') : 'OK: everything reachable, nothing overlaps');
