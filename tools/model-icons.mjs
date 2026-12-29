// BAG PICTURES IN ONE GO: starts its own little server, bakes the icons of these models on the graphics card (e2e/tools/icon-bake.mjs --live: 32 px pixel
// art with a dark rim, plus the 64 px one), stops the server, and lays them out beside known good ones to judge.
//   npm run model-icons -- <furniture id> ...      or      --spec=art-src/models/colour-sets.json [set ...]      --sheet = only the picture, no baking
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';
import { waitForTurn } from './queue.mjs';
import { OUT, readArgs, ROOT } from './shot-lib.mjs';

const { flags, names } = readArgs(['spec', 'sheet']);
const ids = flags.spec ? Object.entries(JSON.parse(readFileSync(resolve(ROOT, flags.spec), 'utf8')).sets).filter(([s]) => !names.length || names.includes(s)).flatMap(([, s]) => Object.keys(s.pieces)) : names;
if (!ids.length) {
  console.log('npm run model-icons -- <furniture id> ... | --spec=<spec.json> [set ...]');
  process.exit(2);
}
if (!flags.sheet) waitForTurn();
const at = Date.now();
let code = 0;
if (!flags.sheet) {
  const vite = await createServer({ root: resolve(ROOT, 'client'), logLevel: 'error', server: { port: 5620, hmr: false } });
  await vite.listen();
  code = await new Promise((done) => {
    spawn(process.execPath, ['e2e/tools/icon-bake.mjs', '--live', '--set=furniture', `--ids=${ids.join(',')}`, String(new URL(vite.resolvedUrls.local[0]).port)], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, PB_GPU: '1' } }).on('close', done);
  });
  await vite.close();
}
const icon = (id) => resolve(ROOT, `client/src/assets/sprites/icons/${id}.png`);
const lost = ids.filter((id) => !existsSync(icon(id)));
if (lost.length) console.log('NO ICON:', lost.join(' '));
// The first row is what they have to match.
const good = ['barrel', 'bakehouse_loaf', 'lodge_mug', 'lodge_bear', 'armoury_helm', 'alchemy_flask', 'alchemy_raven', 'parlour_chair'].filter((id) => existsSync(icon(id)));
const file = resolve(OUT, `icons-${ids[0]}.png`);
spawnSync(process.execPath, ['tools/icon-contact.mjs', file, '4', ...[...good, ...ids.filter((id) => !lost.includes(id))].map(icon)], { cwd: ROOT, stdio: 'inherit' });
console.log(`${ids.length} icons, ${((Date.now() - at) / 1000).toFixed(0)} s\n${file}   (first row = known good ones)`);
process.exit(code || (lost.length ? 1 : 0));
