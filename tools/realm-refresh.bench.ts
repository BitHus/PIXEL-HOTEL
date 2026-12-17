/// <reference types="vite/client" />
// LAND HOLD PERF (17 Dec): what realm3d refresh() scans after ONE hit, place or plant. Before: toys and rare blocks rescanned the whole
// grid; after: only the changed chunks (client/src/three/realm/chunkScan.ts). A plain tsx script (not part of npm test), desktop-node ms;
// a mid phone is 4-6x slower. Usage: npx tsx tools/realm-refresh.bench.ts
import { changedChunks, createNewPlayer, kindIndex, realmPiecesStanding, realmToyAt, saveKey, seededRng, setCell, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from '../client/src/api/localGameAPI.ts';
import { realmApi } from '../client/src/api/realmApi.ts';
import type { SaveStorage } from '../client/src/api/saveStorage.ts';
import { chunkAreas, gridArea, type ColumnArea } from '../client/src/three/realm/chunkScan.ts';
import { realmRareSpots, realmRareSpotsChanged } from '../client/src/three/realm/realmRares.ts';

const data = new Map<string, string>();
const storage: SaveStorage = { get: (k) => data.get(k) ?? null, set: (k, v) => (data.set(k, v), true), remove: (k) => void data.delete(k) };
const s0: GameState = { ...createNewPlayer(undefined, 0), playerCreated: true };
data.set(saveKey(), toSaveText(s0, 0));
const { api } = LocalGameAPI.open(storage, () => 1_000_000, seededRng(7));
await api.enterRealm();
const g = realmApi.grid(api as unknown as Parameters<typeof realmApi.grid>[0]);
// A lived-in land: a lantern (a toy and a rare block) and a few rare blocks, so neither scan is skipped by its palette check.
const cx = g.x0 + (g.size >> 1);
const cz = g.z0 + (g.size >> 1);
setCell(g, cx, 20, cz, kindIndex(g, 'lantern_block'));
for (let i = 0; i < 6; i++) setCell(g, cx + i * 5 - 12, 21, cz + i * 3 - 8, kindIndex(g, 'marble'));

function toyScan(areas: readonly ColumnArea[]): number {
  let n = 0;
  for (const a of areas) for (let z = a.z0; z < a.z1; z++) for (let x = a.x0; x < a.x1; x++) for (let y = 1; y < g.h; y++) if (realmToyAt(g, x, y, z)) n++;
  return n;
}
function timeIt(n: number, fn: () => void): number {
  for (let i = 0; i < 3; i++) fn();
  const a = performance.now();
  for (let i = 0; i < n; i++) fn();
  return (performance.now() - a) / n;
}
const hit = { x: cx + 3, y: 20, z: cz + 2 };
const changed = changedChunks(hit);
const full = realmRareSpots(g);
console.log(`land gen ${g.gen}, ${g.size} x ${g.size} columns x ${g.h} high; one hit touches ${changed.length} chunk(s)`);
const toyFull = timeIt(30, () => toyScan([gridArea(g)]));
const toyChunk = timeIt(300, () => toyScan(chunkAreas(g, changed)));
const rareFull = timeIt(30, () => realmRareSpots(g));
const rareChunk = timeIt(300, () => realmRareSpotsChanged(full, g, changed));
const pieces = timeIt(30, () => realmPiecesStanding(g));
console.log(`  toys scan:        whole grid ${toyFull.toFixed(2)} ms  -> changed chunks ${toyChunk.toFixed(3)} ms`);
console.log(`  rare blocks scan: whole grid ${rareFull.toFixed(2)} ms  -> changed chunks ${rareChunk.toFixed(3)} ms`);
console.log(`  per hit, toys + rares: ${(toyFull + rareFull).toFixed(2)} ms -> ${(toyChunk + rareChunk).toFixed(3)} ms (phone 4-6x)`);
console.log(`  unchanged (signature compare after): pieces standing ${pieces.toFixed(2)} ms`);
