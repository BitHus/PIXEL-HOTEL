// From the repo root: node art-src/fish-30dec/check-tipper.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const git = (...args) => execFileSync('git', args, { maxBuffer: 16 << 20 });
const models = 'client/src/assets/models';
const fish = models + '/fish/';
const paths = [
  'art-src/fish-30dec/sheet/big_tipper.png',
  fish + 'big_tipper.glb',
  'client/src/assets/sprites/icons/big_tipper.png',
  'client/src/assets/sprites/icons/bigcatch_big_tipper.png',
];
const work = mkdtempSync(join(tmpdir(), 'fish-rebuild-'));
try {
  const source = join(work, 'original');
  mkdirSync(join(source, 'small'), { recursive: true });
  mkdirSync(join(work, fish, 'small'), { recursive: true });
  const inputs = git('ls-tree', '-r', '--name-only', 'c59579391', fish).toString().trim().split('\n');
  assert.ok(inputs.includes(fish + 'big_tipper.glb'));
  for (const path of inputs) {
    writeFileSync(join(source, path.slice(fish.length)), git('show', 'c59579391:' + path));
  }
  writeFileSync(join(source, 'stall.glb'), git('show', 'c59579391:' + models + '/fish-stall.glb'));

  const before = paths.map(path => {
    const bytes = readFileSync(path);
    assert.ok(bytes.equals(git('show', 'claude/bundel-30dec:' + path)), 'Changed before rebuild: ' + path);
    const file = join(work, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
    utimesSync(file, 1000000000, 1000000000);
    return { file, bytes, mtime: statSync(file).mtimeMs };
  });
  execFileSync(process.execPath, [resolve('art-src/fish-30dec/round.mjs'), source], { cwd: work, stdio: 'inherit' });
  assert.ok(!readFileSync(join(work, fish, 'mudfin.glb')).equals(readFileSync(join(source, 'mudfin.glb'))));
  for (const { file, bytes, mtime } of before) {
    assert.ok(readFileSync(file).equals(bytes), 'Changed by rebuild: ' + file);
    assert.equal(statSync(file).mtimeMs, mtime, 'Rewritten by rebuild: ' + file);
  }
  console.log('Mudfin rebuilt. All four Big tipper files match claude/bundel-30dec byte for byte and were untouched.');
} finally {
  rmSync(work, { recursive: true, force: true });
}
