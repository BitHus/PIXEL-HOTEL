// Which test files belong to a change? Prints them, one per line (used by tools/quick-check.sh). Usage: node tools/quick-check-pick.mjs <commit>
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path/posix';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean);
const tests = git('ls-files', '-co', '--exclude-standard', 'shared', 'client', 'server').filter((f) => f.endsWith('.test.ts') && !f.endsWith('.slow.test.ts') && existsSync(f));
const changed = [...new Set([...git('diff', '--name-only', process.argv[2]), ...git('ls-files', '-o', '--exclude-standard')])].filter((f) => /^(shared|client|server|tools)\//.test(f));

// ALWAYS: guards on data, files on disk and budgets. An import graph does not lead to them, and they turned red only at the full check.
const GUARD_NAME = /(Budget|Tris|Heights?|heights)\.test\.ts$|\/(furniture\w*|freePlace|placeEveryPiece|placing|wallHook|rackSets|showpieces|geometryCheck|scaleRules|oneSkin|icon\w*|familyIcons|spriteAssets|trophies|lastTableCap|save|saveIds|texts)\.test\.ts$/;
const GUARD_TEXT = /\bFURNITURE\b|readFileSync|readdirSync/;

const own = changed.filter((f) => !f.endsWith('.test.ts')).map((f) => ({ dir: dirname(f), stem: basename(f).replace(/\.\w+$/, ''), quoted: `/${basename(f)}'` }));
const isChanged = new Set(changed);
const picked = tests.filter((t) => {
  if (isChanged.has(t) || GUARD_NAME.test(t)) return true;
  const text = readFileSync(t, 'utf8');
  const dir = dirname(t), name = basename(t);
  // The file's own test (door.ts: door.test.ts, doorSwing.test.ts) and every test that names the file.
  return GUARD_TEXT.test(text) || own.some((o) => (o.dir === dir && name.startsWith(o.stem)) || text.includes(o.quoted));
});
console.error(`changed files: ${changed.length} | test files: ${picked.length} of ${tests.length}`);
console.log(picked.join('\n'));
