// verify-snapshot: run `npm run check` on a COMMITTED state, away from other workers' half-done edits.
// It makes a temp git worktree of <ref> (default HEAD), gives it node_modules, runs the check there,
// prints exit code + test count + typecheck errors, and removes the worktree again.
//
// node_modules: a real folder in the worktree whose entries are junctions/symlinks to the main tree's
// entries (fast, no install). Two exceptions: @pixel-hotel/* (the npm workspace links) point at the
// WORKTREE's own client/shared/server, and .vite* caches are left out so nothing is written into the
// main tree. If linking fails (or --ci), it runs `npm ci` in the worktree instead (slow, needs network).
//
// Usage: node tools/verify-snapshot.mjs [ref] [--ci] [--keep] [--quiet] [--script <npm script>]
//   ref        commit, branch or tag to check (default HEAD)
//   --ci       skip linking, run `npm ci` in the worktree
//   --keep     keep the worktree afterwards (path is printed)
//   --quiet    do not stream the check's output, only the summary (full log is still saved)
//   --script   npm script to run instead of `check` (e.g. test, typecheck)
// Exit code = the check's exit code (2 = setup failed).
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  const src = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
  console.log(src.slice(0, src.findIndex((l) => !l.startsWith('//'))).map((l) => l.slice(3)).join('\n'));
  process.exit(0);
}
const flag = (f) => args.includes(f);
const scriptAt = args.indexOf('--script');
const script = scriptAt >= 0 ? args[scriptAt + 1] : 'check';
const ref = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--script') ?? 'HEAD';
const WS = ['client', 'shared', 'server']; // npm workspaces (root package.json)

const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8' });
const sha = git('rev-parse', '--short', `${ref}^{commit}`);
if (sha.status !== 0) { console.error(`verify-snapshot: unknown ref '${ref}'`); process.exit(2); }
const short = sha.stdout.trim();
const dir = path.join(os.tmpdir(), `ph-snap-${short}-${process.pid}`);
const log = path.join(os.tmpdir(), `ph-snap-${short}-${process.pid}.log`);

function cleanup() {
  if (flag('--keep')) { console.log(`worktree kept: ${dir}`); return; }
  // Remove the link folder first so git never walks into the main tree's node_modules.
  try { fs.rmSync(path.join(dir, 'node_modules'), { recursive: true, force: true }); } catch {}
  const r = git('worktree', 'remove', '--force', dir);
  if (r.status !== 0) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} git('worktree', 'prune'); }
}

// One link (junction on Windows: no admin rights needed; works for folders only, files are copied).
function link(target, at) {
  const st = fs.statSync(target);
  if (st.isDirectory()) fs.symlinkSync(target, at, process.platform === 'win32' ? 'junction' : 'dir');
  else fs.copyFileSync(target, at);
}

function linkModules() {
  const src = path.join(ROOT, 'node_modules');
  const dst = path.join(dir, 'node_modules');
  fs.mkdirSync(dst);
  for (const name of fs.readdirSync(src)) {
    if (name.startsWith('.vite')) continue; // caches: let the worktree make its own
    if (name === '@pixel-hotel') {
      fs.mkdirSync(path.join(dst, name));
      for (const ws of WS) if (fs.existsSync(path.join(dir, ws))) link(path.join(dir, ws), path.join(dst, name, ws));
      continue;
    }
    link(path.join(src, name), path.join(dst, name));
  }
}

function run(cmd, cmdArgs, cwd) {
  return new Promise((resolve) => {
    const out = fs.createWriteStream(log, { flags: 'a' });
    let text = '';
    const p = spawn([cmd, ...cmdArgs].join(' '), { cwd, shell: true, env: { ...process.env, FORCE_COLOR: '0', CI: '1' } });
    const eat = (d) => { const s = d.toString(); text += s; out.write(s); if (!flag('--quiet')) process.stdout.write(s); };
    p.stdout.on('data', eat);
    p.stderr.on('data', eat);
    p.on('close', (code) => { out.end(); resolve({ code: code ?? 1, text }); });
  });
}

console.log(`verify-snapshot: ${ref} (${short}) -> ${dir}`);
const add = git('worktree', 'add', '--detach', dir, short);
if (add.status !== 0) { console.error(add.stderr); process.exit(2); }
process.on('SIGINT', () => { cleanup(); process.exit(130); });

let code = 2;
try {
  let linked = false;
  if (!flag('--ci')) {
    try { linkModules(); linked = true; } catch (e) { console.warn(`linking node_modules failed (${e.message}); falling back to npm ci`); fs.rmSync(path.join(dir, 'node_modules'), { recursive: true, force: true }); }
  }
  if (!linked) {
    const ci = await run('npm', ['ci', '--no-audit', '--no-fund'], dir);
    if (ci.code !== 0) throw new Error('npm ci failed');
  }
  const t0 = Date.now();
  const r = await run('npm', ['run', script], dir);
  code = r.code;
  // Summary: vitest "Tests  N passed (M)", tsc "error TSxxxx", vite "built in".
  const tests = r.text.match(/^\s*Tests\s+(.+)$/m)?.[1]?.trim() ?? 'not run';
  const files = r.text.match(/^\s*Test Files\s+(.+)$/m)?.[1]?.trim() ?? '-';
  const tsErrors = r.text.split('\n').filter((l) => /error TS\d+/.test(l));
  const built = /built in/.test(r.text);
  console.log('\n==== verify-snapshot summary ====');
  console.log(`ref        ${ref} (${short})`);
  console.log(`script     npm run ${script}  ->  exit ${code}  (${Math.round((Date.now() - t0) / 1000)} s)`);
  console.log(`tests      ${tests}   files ${files}`);
  console.log(`typecheck  ${tsErrors.length} error(s)${tsErrors.length ? '\n  ' + tsErrors.slice(0, 20).map((l) => l.trim()).join('\n  ') : ''}`);
  console.log(`build      ${built ? 'ok' : 'not reached / failed'}`);
  console.log(`log        ${log}`);
  console.log(code === 0 ? 'GREEN' : 'RED');
} catch (e) {
  console.error(`verify-snapshot: ${e.message}`);
} finally {
  cleanup();
}
process.exit(code);
