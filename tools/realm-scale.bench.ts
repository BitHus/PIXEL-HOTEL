/// <reference types="vite/client" />
// PERF 17 DEC: how the land scales (npm run bench:realm, a plain tsx script; not part of npm test). Builds a STRESS LAND through the
// real rules and GameAPI (thousands of placed blocks, hundreds of plants), then times one punch, a held punch run, a planted row and a
// save write, split into the rule, the API (commit) and the save text. Numbers are desktop-node milliseconds: a mid phone is 4-6x slower.
// Usage: tsx tools/realm-scale.bench.ts [blocks per column, default 2]
import {
  applyChange,
  createNewPlayer,
  getCell,
  isSolid,
  saveKey,
  seededRng,
  toSaveText,
  type GameState,
  type RealmCell,
} from '@pixel-hotel/shared';
import { LocalGameAPI } from '../client/src/api/localGameAPI.ts';
import { realmApi } from '../client/src/api/realmApi.ts';
import type { SaveStorage } from '../client/src/api/saveStorage.ts';

const layers = Number(process.argv[2] ?? 2);
let t = 1_000_000;
const clock = (): number => t;

/** Storage that counts writes, their size and their time (the browser's localStorage.setItem is slower still: it encodes UTF-16). */
const stats = { writes: 0, bytes: 0, ms: 0 };
const data = new Map<string, string>();
const storage: SaveStorage = {
  get: (k) => data.get(k) ?? null,
  set: (k, v) => {
    const a = performance.now();
    data.set(k, v.slice(0)); // a copy, like the browser storage does
    stats.ms += performance.now() - a;
    stats.writes++;
    stats.bytes += v.length;
    return true;
  },
  remove: (k) => void data.delete(k),
};

const n0 = createNewPlayer(undefined, 0);
const s0: GameState = {
  ...applyChange(n0, { reason: 'debug', materials: { stone: 60_000, dirt: 20_000, dirt_seed: 4_000 } }, 0)!,
  playerCreated: true,
};
data.set(saveKey(), toSaveText(s0, 0));
const { api } = LocalGameAPI.open(storage, clock, seededRng(7));
await api.enterRealm();
const h = api as unknown as Parameters<typeof realmApi.grid>[0];

function top(x: number, z: number): number {
  const g = realmApi.grid(h);
  for (let y = g.h - 2; y > 0; y--) if (isSolid(g, x, y, z) && getCell(g, x, y + 1, z) === 0) return y;
  return -1;
}
const stand = (x: number, y: number, z: number): void => {
  h.realmBody = { x: x + 1.5, y, z: z + 0.5 };
};

// ---- build the stress land: `layers` stone blocks on every column of the island (one GameAPI place each) ----
const g0 = realmApi.grid(h);
const cols: { x: number; z: number }[] = [];
for (let z = g0.z0 + 2; z < g0.z0 + g0.size - 2; z++) for (let x = g0.x0 + 2; x < g0.x0 + g0.size - 2; x++) cols.push({ x, z });
let placed = 0;
const land: { x: number; z: number }[] = [];
const buildStart = performance.now();
for (let l = 0; l < layers; l++)
  for (const c of cols) {
    const y = top(c.x, c.z);
    if (y < 1 || y >= g0.h - 3) continue;
    stand(c.x, y + 1, c.z);
    t += 50;
    const r = await api.realmPlace({ x: c.x, y, z: c.z, n: [0, 1, 0] }, l === layers - 1 ? 'dirt' : 'stone');
    if (r.kind === "placed") { placed++; if (l === 0) land.push(c); }
  }
const buildMs = performance.now() - buildStart;

// ---- plants: dirt seeds on every 3rd dirt top ----
let planted = 0;
for (const c of cols) {
  if ((c.x + c.z) % 3 !== 0) continue;
  const y = top(c.x, c.z);
  if (y < 1) continue;
  stand(c.x, y + 1, c.z);
  t += 50;
  const r = await api.realmPlant({ x: c.x, y, z: c.z }, 'dirt_seed' as never, false);
  if (r.kind === 'planted') planted++;
}

const state = api.snapshot();
const text = toSaveText(state, t);
console.log(`stress land: ${placed} blocks placed, ${planted} plants, ${Object.keys(state.realm.chunks).length} chunks, save ${(text.length / 1024).toFixed(0)} KB, ledger ${state.ledger?.length ?? '-'} entries`);
console.log(`  building it: ${(buildMs / Math.max(1, placed)).toFixed(2)} ms per place through the API`);

// ---- one save write ----
function timeIt(n: number, fn: () => void): number {
  const a = performance.now();
  for (let i = 0; i < n; i++) fn();
  return (performance.now() - a) / n;
}
console.log(`  toSaveText (JSON.stringify of the whole state): ${timeIt(30, () => toSaveText((h as unknown as { state: GameState }).state, t)).toFixed(2)} ms`);

// ---- a held punch run: 40 punches at the beat over fresh blocks (each: rule + commit) ----
async function punchRun(n: number): Promise<{ perHit: number; writes: number; bytes: number; saveMs: number }> {
  const w0 = { ...stats };
  let hits = 0;
  const kinds: Record<string, number> = {};
  const a = performance.now();
  for (const c of land.filter((_, i) => i % 7 === 0).slice(0, n)) {
    const y = top(c.x, c.z);
    if (y < 1 || (h as unknown as { state: GameState }).state.realm.plants[`${c.x},${y},${c.z}`]) { kinds["skip" + y] = (kinds["skip" + y] ?? 0) + 1; continue; }
    stand(c.x, y + 1, c.z);
    for (let k = 0; k < 8; k++) {
      t += 400;
      const r = await api.realmHit({ x: c.x, y, z: c.z });
      hits++;
      kinds[r.kind] = (kinds[r.kind] ?? 0) + 1;
      if (r.kind === "refused") kinds[r.problem] = (kinds[r.problem] ?? 0) + 1;
      if (r.kind === 'broken' || r.kind === 'refused') break;
    }
  }
  const ms = performance.now() - a;
  console.log("  punch results", JSON.stringify(kinds));
  return { perHit: ms / Math.max(1, hits), writes: stats.writes - w0.writes, bytes: stats.bytes - w0.bytes, saveMs: stats.ms - w0.ms };
}
const run = await punchRun(40);
console.log(`  held punch run: ${run.perHit.toFixed(2)} ms per hit through the API (rule + commit), ${run.writes} save writes, ${(run.bytes / 1024 / 1024).toFixed(1)} MB written`);
api.flushSave();
console.log(`  peak frame cost of one punch on a 4-6x slower phone: about ${(run.perHit * 4).toFixed(0)}-${(run.perHit * 6).toFixed(0)} ms`);
const parts = Object.entries(api.snapshot() as unknown as Record<string, unknown>).map(([k, v]) => [k, JSON.stringify(v)?.length ?? 0] as const).sort((a, b) => b[1] - a[1]).slice(0, 6);
console.log('  biggest save parts (KB):', parts.map(([k, n]) => `${k} ${(n / 1024).toFixed(0)}`).join(', '));
const rp = Object.entries(api.snapshot().realm as unknown as Record<string, unknown>).map(([k, v]) => [k, JSON.stringify(v)?.length ?? 0] as const).sort((a, b) => b[1] - a[1]).slice(0, 5);
console.log('  realm parts (KB):', rp.map(([k, n]) => `${k} ${(n / 1024).toFixed(0)}`).join(', '));
if (process.argv[3]) {
  api.flushSave();
  const { writeFileSync } = await import('node:fs');
  writeFileSync(process.argv[3], toSaveText((h as unknown as { state: GameState }).state, t));
  console.log(`  stress save written to ${process.argv[3]}`);
}
