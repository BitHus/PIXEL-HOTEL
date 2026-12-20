// Run from npm so the same package manager and PATH are inherited on Windows.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { stripVTControlCharacters } from 'node:util';
import { availableParallelism } from 'node:os';
// Leave space for the editor and other worktrees during the geometry tests.
process.env.VITEST_MAX_WORKERS ??= String(Math.min(6, availableParallelism()));
const steps = [
  ['Tests, types en build', process.env.npm_execpath, 'run', 'check'],
  ['Bedienen', 'tools/studio-play.mjs'],
  ['Juwelen', 'e2e/tools/studio-plinth.mjs'],
  ['Brouwen', 'e2e/tools/dry-play.mjs'],
  ['Stamgasten', 'e2e/tools/tonight-play.mjs'],
  ['Vondsten', 'e2e/tools/find-play.mjs'],
  ['Wandstukken', 'e2e/tools/cabinet-play.mjs'],
  ['Prijzen', 'e2e/tools/prize-play.mjs'],
  ['Uitbreiden', 'e2e/tools/levels-play.mjs'],
  ['Tuin op touch', 'e2e/tools/garden-play.mjs', 'touch'],
  ['Tuin op desktop', 'e2e/tools/garden-play.mjs', 'desktop'],
  ['Haard', 'e2e/tools/hearth-play.mjs'],
];
if (!process.env.npm_execpath) throw Error('Run npm run studio:check');
mkdirSync('tools/out/team', {recursive:true});
let passed = '';
function report(note) {
  writeFileSync('tools/out/team/check.json', JSON.stringify({note:passed + note, time:Date.now()}));
}
for (const [label,...args] of steps) {
  report(label + ' gestart');
  const code = await new Promise((resolve,reject) => {
    const child = spawn(process.execPath,args,{stdio:['ignore','pipe','inherit']});
    child.stdout.on('data', chunk => {
      process.stdout.write(chunk);
      const text = stripVTControlCharacters(chunk.toString());
      const tests = text.match(/Tests\s+(\d+) passed/);
      if (tests) passed = tests[1] + ' tests OK | ';
      if (text.includes('> typecheck')) report('Typecontrole');
      if (text.includes('> build')) report('Build');
      if (/^(phone|desktop|ready|idle|busy|320 |1024 )/m.test(text)) report(label + ' / ' + text.trim().split('\n')[0].slice(0,55));
    });
    child.on('error',reject);
    child.on('close',resolve);
  });
  if (code !== 0) {
    report(label + ' mislukt');
    process.exitCode = 1;
    break;
  }
}
if (!process.exitCode) report('Build en ' + (steps.length - 1) + ' speeltests OK');
