// shots: visual regression for the BUILT 3D client (client/dist). Serves dist with vite preview on a private
// port (in-process, closed at the end), opens ONE chromium (swiftshader GL, one tab at a time), walks a fixed
// list of states per viewport, screenshots them and compares with the baselines in e2e/baselines/ (git-ignored:
// baselines are per machine, GPU/fonts differ). Diff images + the new shots of failing states go to r-diffs/.
//
// Usage: node tools/shots/run.mjs [--update] [--only a,b] [--vp p,l,d] [--max-diff 0.02] [--threshold 0.12] [--port 4791] [--build]
//   --update      write the current shots as the new baselines (no compare)
//   --only        only states whose name contains one of these words (e.g. --only bag,crypt)
//   --vp          viewports: p = 360x780 touch, l = 780x360 touch, d = 1280x800 mouse (default all)
//   --max-diff    a state FAILS when more than this share of its pixels differ (default 0.02 = 2%)
//   --threshold   pixelmatch colour threshold per pixel, 0..1 (default 0.12)
//   --port        preview port (default 4791)
//   --build       run `npm run build` first (otherwise client/dist must exist)
// Exit 0 = all pass (or --update), 1 = a state failed or errored, 2 = setup failed.
// The game is animated (guests, idle sway), so the default thresholds allow small noise; Math.random is seeded.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { STATES, VIEWPORTS } from './states.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = path.join(ROOT, 'e2e/baselines');
const DIFF = path.join(ROOT, 'r-diffs');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
if (args.includes('--help') || args.includes('-h')) {
  const src = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
  console.log(src.slice(0, src.findIndex((l) => !l.startsWith('//'))).map((l) => l.slice(3)).join('\n'));
  process.exit(0);
}
const update = args.includes('--update');
const only = opt('--only', '').split(',').filter(Boolean);
const vps = opt('--vp', 'p,l,d').split(',');
const maxDiff = Number(opt('--max-diff', '0.02'));
const threshold = Number(opt('--threshold', '0.12'));
const port = Number(opt('--port', '4791'));

if (args.includes('--build') && spawnSync('npm run build', { cwd: ROOT, shell: true, stdio: 'inherit' }).status !== 0) process.exit(2);
if (!fs.existsSync(path.join(ROOT, 'client/dist/index.html'))) { console.error('shots: client/dist missing: run npm run build (or pass --build)'); process.exit(2); }
fs.mkdirSync(BASE, { recursive: true });
fs.mkdirSync(DIFF, { recursive: true });

// Late imports: only needed past --help.
const { preview } = await import('vite');
const { chromium } = await import('@playwright/test');
const server = await preview({ root: path.join(ROOT, 'client'), configFile: path.join(ROOT, 'client/vite.config.ts'), logLevel: 'warn', preview: { port, strictPort: true, host: '127.0.0.1', open: false } });
const url = `http://127.0.0.1:${port}/index.html`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });

/** Compare one shot with its baseline; returns a result row. */
function compare(name, buf) {
  const file = path.join(BASE, `${name}.png`);
  if (update || !fs.existsSync(file)) { fs.writeFileSync(file, buf); return { name, status: update ? 'UPDATED' : 'NEW' }; }
  const a = PNG.sync.read(fs.readFileSync(file));
  const b = PNG.sync.read(buf);
  if (a.width !== b.width || a.height !== b.height) { fs.writeFileSync(path.join(DIFF, `${name}.actual.png`), buf); return { name, status: 'FAIL', note: `size ${a.width}x${a.height} -> ${b.width}x${b.height}` }; }
  const out = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, out.data, a.width, a.height, { threshold });
  const ratio = n / (a.width * a.height);
  const ok = ratio <= maxDiff;
  if (!ok) { fs.writeFileSync(path.join(DIFF, `${name}.diff.png`), PNG.sync.write(out)); fs.writeFileSync(path.join(DIFF, `${name}.actual.png`), buf); }
  return { name, status: ok ? 'pass' : 'FAIL', note: `${(ratio * 100).toFixed(2)}% (${n} px)` };
}

const rows = [];
try {
  for (const vp of vps) {
    const [w, h, touch] = VIEWPORTS[vp] ?? [];
    if (!w) { console.error(`unknown viewport ${vp}`); continue; }
    for (const st of STATES) {
      if (only.length && !only.some((o) => st.name.includes(o))) continue;
      const name = `${st.name}-${vp}`;
      // A fresh context per state (empty localStorage); still one browser and one tab at a time.
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
      await ctx.addInitScript(() => { let s = 12345; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await page.routeWebSocket(/.*/, () => {}); // no cloud / server sockets
      try {
        await st.run(page, url, { touch });
        const row = compare(name, await page.screenshot());
        if (errors.length) row.note = `${row.note ?? ''} console errors ${errors.length}: ${errors[0].slice(0, 80)}`;
        rows.push(row);
      } catch (e) {
        rows.push({ name, status: 'ERROR', note: String(e.message ?? e).split('\n')[0].slice(0, 120) });
      }
      console.log(`${rows.at(-1).status.padEnd(7)} ${name.padEnd(22)} ${rows.at(-1).note ?? ''}`);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
const bad = rows.filter((r) => r.status === 'FAIL' || r.status === 'ERROR');
console.log(`\nshots: ${rows.length} states, ${bad.length} failed/errored, max-diff ${maxDiff}, threshold ${threshold}`);
if (bad.length) console.log(`diff images: ${DIFF}`);
process.exit(bad.length && !update ? 1 : 0);
