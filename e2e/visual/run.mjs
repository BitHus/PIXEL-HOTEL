// P4 SCREENSHOT TEST (CI + local): fixed screens of the BUILT 3D client at 412x915, compared with the baselines committed in
// e2e/visual/baselines/. Screens: tavern first view, open bag, realm spawn, open menu, castle square (?square=1).
// Deterministic as far as a WebGL game can be: seeded Math.random, a fixed calendar day (the clock is FIXED_START and only steps once a minute), CSS animations/transitions off, software GL (swiftshader), one fresh context per screen.
// Small noise (a swaying guest, antialiasing) is ignored: a pixel counts only when it differs by more than --threshold
// (pixelmatch, 0..1) and a screen fails only when more than --max-diff of its pixels differ.
//
// Usage: node e2e/visual/run.mjs [--update] [--only a,b] [--max-diff 0.01] [--threshold 0.15] [--port 4792] [--build]
//   --update  write the shots as the new baselines (npm run visual:update)
// Failing screens: <name>.actual.png + <name>.diff.png in e2e/visual/diffs/ (CI uploads that folder as an artifact).
// Exit 0 = all pass (or --update), 1 = a screen failed or errored, 2 = setup failed.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BASE = path.join(ROOT, 'e2e/visual/baselines');
const DIFF = path.join(ROOT, 'e2e/visual/diffs');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const update = args.includes('--update');
const only = opt('--only', '').split(',').filter(Boolean);
const maxDiff = Number(opt('--max-diff', '0.01'));
const threshold = Number(opt('--threshold', '0.15'));
const port = Number(opt('--port', '4792'));
const VIEW = { width: 412, height: 915 };
const FIXED_START = Date.UTC(2026, 5, 10, 12, 0, 0); // a plain summer day: no Midwinter look, no weekend special

if (args.includes('--build') && spawnSync('npm run build', { cwd: ROOT, shell: true, stdio: 'inherit' }).status !== 0) process.exit(2);
if (!fs.existsSync(path.join(ROOT, 'client/dist/index.html'))) { console.error('visual: client/dist missing: run npm run build (or pass --build)'); process.exit(2); }
fs.mkdirSync(BASE, { recursive: true });
fs.rmSync(DIFF, { recursive: true, force: true });

const { preview } = await import('vite');
const { chromium } = await import('@playwright/test');
const server = await preview({ root: path.join(ROOT, 'client'), configFile: path.join(ROOT, 'client/vite.config.ts'), logLevel: 'warn', preview: { port, strictPort: true, host: '127.0.0.1', open: false } });
const url = `http://127.0.0.1:${port}/index.html`;
// One fresh browser per screen: software GL leaks enough that a shared browser crashes after a few WebGL pages.
const launch = () => chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--force-color-profile=srgb'] });

const wait = (page, ms) => page.waitForTimeout(ms);
async function clickAny(page, sels, ms = 600) {
  for (const s of sels) {
    const l = page.locator(s).first();
    if (await l.count()) { await l.dispatchEvent('click'); await wait(page, ms); return; }
  }
  throw new Error(`none of: ${sels.join(' | ')}`);
}
async function newGame(page, query = '') {
  await page.goto(`${url}?notitle&e2e${query}`);
  await wait(page, 2500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await clickAny(page, ['button:has-text("Next: your room")'], 700).catch(() => {});
  await clickAny(page, ['button:has-text("Open my tavern")'], 700).catch(() => {});
  await wait(page, 5000);
}

const SCREENS = [
  { name: 'tavern', run: (page) => newGame(page) },
  {
    name: 'bag',
    run: async (page) => { await newGame(page); await page.evaluate(() => window.__ph3d.invDrawer.open()); await wait(page, 800); },
  },
  {
    name: 'realm',
    run: async (page) => {
      await newGame(page, '&world=one');
      await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
      await wait(page, 4500);
    },
  },
  { name: 'menu', run: async (page) => { await newGame(page); await clickAny(page, ['#ui button[aria-label^="Menu"]', '#ui button[aria-label^="More"]']); await wait(page, 500); } },
  {
    name: 'square',
    run: async (page) => {
      await newGame(page, '&square=1');
      await page.evaluate(() => void window.__ph3d.places.square()?.enter());
      await wait(page, 4500);
    },
  },
];

function compare(name, buf) {
  const file = path.join(BASE, `${name}.png`);
  if (update || !fs.existsSync(file)) { fs.writeFileSync(file, buf); return { name, status: update ? 'UPDATED' : 'NEW' }; }
  const a = PNG.sync.read(fs.readFileSync(file));
  const b = PNG.sync.read(buf);
  fs.mkdirSync(DIFF, { recursive: true });
  if (a.width !== b.width || a.height !== b.height) {
    fs.writeFileSync(path.join(DIFF, `${name}.actual.png`), buf);
    return { name, status: 'FAIL', note: `size ${a.width}x${a.height} -> ${b.width}x${b.height}` };
  }
  const out = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, out.data, a.width, a.height, { threshold });
  const ratio = n / (a.width * a.height);
  const ok = ratio <= maxDiff;
  if (!ok) { fs.writeFileSync(path.join(DIFF, `${name}.diff.png`), PNG.sync.write(out)); fs.writeFileSync(path.join(DIFF, `${name}.actual.png`), buf); }
  return { name, status: ok ? 'pass' : 'FAIL', note: `${(ratio * 100).toFixed(3)}% (${n} px)` };
}

const rows = [];
try {
  for (const sc of SCREENS) {
    if (only.length && !only.some((o) => sc.name.includes(o))) continue;
    for (let attempt = 1; attempt <= 3; attempt++) {
    const browser = await launch();
    const ctx = await browser.newContext({ viewport: VIEW, hasTouch: true, isMobile: true, deviceScaleFactor: 1, reducedMotion: 'reduce', timezoneId: 'UTC', locale: 'en-US' });
    await ctx.addInitScript((start) => {
      let s = 12345;
      Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const Real = Date;
      const base = Real.now();
      // Stepped by whole minutes: the new-game realm seed reads the clock, so the first minute of a page must give one value.
      const now = () => start + Math.floor((Real.now() - base) / 60000) * 60000;
      class FixedDate extends Real {
        constructor(...a) { if (a.length === 0) super(now()); else super(...a); }
        static now() { return now(); }
      }
      globalThis.Date = FixedDate;
      document.addEventListener('DOMContentLoaded', () => {
        const st = document.createElement('style');
        st.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}';
        document.head.appendChild(st);
      });
    }, FIXED_START);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.routeWebSocket(/.*/, () => {});
    try {
      await sc.run(page);
      const row = compare(sc.name, await page.screenshot());
      if (errors.length) row.note = `${row.note ?? ''} console errors ${errors.length}: ${errors[0].slice(0, 80)}`;
      rows.push(row);
    } catch (e) {
      rows.push({ name: sc.name, status: 'ERROR', note: String(e.message ?? e).split('\n')[0].slice(0, 120) });
    }
    console.log(`${rows.at(-1).status.padEnd(7)} ${sc.name.padEnd(8)} ${rows.at(-1).note ?? ''}`);
    await ctx.close().catch(() => {});
    await browser.close().catch(() => {});
    if (rows.at(-1).status !== 'ERROR' || !/closed/.test(rows.at(-1).note) || attempt === 3) break;
    rows.pop(); // the browser died (software GL under load): run the screen again
    }
  }
} finally {
  await server.close();
}
const bad = rows.filter((r) => r.status === 'FAIL' || r.status === 'ERROR');
console.log(`\nvisual: ${rows.length} screens, ${bad.length} failed, max-diff ${maxDiff}, threshold ${threshold}`);
if (bad.length && !update) console.log(`diff images: ${DIFF}`);
process.exit(bad.length && !update ? 1 : 0);
