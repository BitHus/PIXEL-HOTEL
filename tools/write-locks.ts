// SPLICE TREE LOCKS (docs/PLAN-SPLICE-TREE.md 2.6): writes the two content locks the tests read (shared/src/contentLocks.test.ts).
//   npx tsx tools/write-locks.ts
// APPEND ONLY: an id or a pair already in a lock is never rewritten (the test fails if the game changes it); only NEW ids and NEW
// pairs are added. Run it after a content wave ships, never to "fix" a failing lock test.
//   shared/data/locks/blockIds.lock.json: every block id ever shipped -> "rank|seedId".
//   shared/data/locks/splice.lock.json: every pair of splice-able seeds -> its result ("" = nothing happens).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { BLOCK_TYPES } from '../shared/src/blockTypes.ts';
import { allSeedIds, isSpliceable } from '../shared/src/seeds.ts';
import { pairKey } from '../shared/src/spliceData.ts';
import { spliceResult } from '../shared/src/spliceRule.ts';

const DIR = 'shared/data/locks';
mkdirSync(DIR, { recursive: true });

function merge(file: string, fresh: Record<string, string>): number {
  const path = `${DIR}/${file}`;
  const old = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>) : {};
  let added = 0;
  const out: Record<string, string> = { ...old };
  for (const [k, v] of Object.entries(fresh)) {
    if (k in out) continue;
    out[k] = v;
    added++;
  }
  const keys = Object.keys(out).sort();
  writeFileSync(path, `{\n${keys.map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(out[k])}`).join(',\n')}\n}\n`);
  return added;
}

const ids: Record<string, string> = {};
for (const b of BLOCK_TYPES) ids[b.id] = `${b.rank}|${b.seedId ?? ''}`;

const pairs: Record<string, string> = {};
const seeds = allSeedIds().filter(isSpliceable);
for (let i = 0; i < seeds.length; i++) {
  for (let j = i + 1; j < seeds.length; j++) pairs[pairKey(seeds[i]!, seeds[j]!)] = spliceResult(seeds[i]!, seeds[j]!) ?? '';
}

console.log(`blockIds: +${merge('blockIds.lock.json', ids)}  splice pairs: +${merge('splice.lock.json', pairs)}`);
