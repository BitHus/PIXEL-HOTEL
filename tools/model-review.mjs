// LOOK AT NEW MODELS IN ONE GO (client/src/three/shots/reviewSheet.ts): per model the real doll beside it, 0 / 90 / 180 / 270 degrees in tavern light,
// its true colours in neutral light, and the old model when there was one. Six models a picture; sizes against scaleRules.ts.
//   npm run model-review -- barrel oven            these furniture ids
//   npm run model-review -- --spec=art-src/models/colour-sets.json [set ...]      everything of a model-import spec
//   ... --old=<commit>|none (default HEAD)   --check (also the geometry check: holes, flicker, floating)   --out=<dir>
// Exit code 1 = a size outside its rule or a page error.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { waitForTurn } from './queue.mjs';
import { oldTree, OUT, png, readArgs, ROOT, run, shotsPage } from './shot-lib.mjs';

const { flags, names } = readArgs(['spec', 'old', 'check', 'out']);
const ids = flags.spec ? Object.entries(JSON.parse(readFileSync(resolve(ROOT, flags.spec), 'utf8')).sets).filter(([s]) => !names.length || names.includes(s)).flatMap(([, s]) => Object.keys(s.pieces)) : names;
if (!ids.length) {
  console.log('npm run model-review -- <furniture id> ... | --spec=<spec.json> [set ...]');
  process.exit(2);
}
waitForTurn();
const at = Date.now();
await run(async () => {
  const dir = flags.out ? resolve(flags.out) : OUT;
  mkdirSync(dir, { recursive: true });
  const ref = flags.old ?? 'HEAD';
  const known = (id) => spawnSync('git', ['grep', '-qE', `"id": ?"${id}"`, ref, '--', 'shared/data'], { cwd: ROOT }).status === 0;
  const were = ref === 'none' ? [] : ids.filter(known);
  const old = new Map();
  const p = await shotsPage();
  if (were.length) {
    const sha = execFileSync('git', ['rev-parse', '--short', ref], { cwd: ROOT, encoding: 'utf8' }).trim();
    const q = await shotsPage(oldTree(sha));
    (await q.call('reviewOld', were)).forEach((x, i) => old.set(were[i], x));
    await q.page.close();
  }
  let bad = 0;
  for (let i = 0; i < ids.length; i += 6) {
    const part = ids.slice(i, i + 6);
    const { url, rows } = await p.call('reviewSheet', part, part.map((id) => old.get(id) ?? null), ref);
    const file = resolve(dir, `review-${part[0]}.png`);
    writeFileSync(file, png(url));
    for (const r of rows) {
      if (r.fault) bad++;
      console.log(`${r.fault ? 'FAULT' : r.rule ? 'ok   ' : '     '} ${r.id.padEnd(24)} ${r.dolls.toFixed(2)} dolls | w ${r.w.toFixed(2)} d ${r.d.toFixed(2)} h ${r.h.toFixed(2)} | ${Math.round(r.tris)} triangles, ${r.calls} parts ${r.fault}`);
    }
    console.log(file);
  }
  if (p.errors.length) console.log('page errors:', p.errors.slice(0, 3).join(' | '));
  console.log(`${ids.length} models, ${((Date.now() - at) / 1000).toFixed(0)} s`);
  if (flags.check) spawnSync(process.execPath, [resolve(ROOT, 'tools/model-check.mjs'), ...ids.map((id) => `furniture:${id}`)], { cwd: ROOT, stdio: 'inherit' });
  return p.errors.length || bad ? 1 : 0;
});
