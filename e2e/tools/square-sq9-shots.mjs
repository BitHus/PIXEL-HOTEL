// DEV: SQ9 PLAZA LIFE BY THE HOUR shots (docs/PLAN-SQUARE-POLISH.md SQ9): the town preview page (client/three-town.html) at phone size
// 412 x 915 by hour (morning, midday, evening, night), two views (the plaza, the castle gate); own dev-server port 5367.
// PNGs under docs/art-sheets/square-sq9/<tag>-<view>-<time>.png and the calls / triangles per shot on stdout.
// Run: node e2e/tools/square-sq9-shots.mjs before|after [view-time,view-time]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? 'after';
const PORT = 5367;
const OUT = 'docs/art-sheets/square-sq9';
const VIEWS = [
  // name, at (cells), yaw (deg), zoom, extra query (the arch: looking south from inside, the avatar's fade cell by the gate)
  ['plaza', [24, 22], 0, 1.0],
  ['gate', [24, 5], 0, 1.3],
  ['south', [23, 28], 20, 2.0],
  ['arch', [24, 31], 180, 1.6, '&fade=24,33'],
];
const TIMES = [
  ['morning', '&hour=7.5'],
  ['midday', '&hour=12.5'],
  ['evening', '&hour=19.6'],
  ['night', '&night=1&hour=23'],
];
const SHOTS = VIEWS.flatMap(([n, at, yaw, zoom, vq = '']) => TIMES.map(([t, q]) => [`${n}-${t}`, at, yaw, zoom, q + vq]));
const only = process.argv[3]?.split(',');
mkdirSync(OUT, { recursive: true });

const vite = spawn('npx', ['vite', 'client', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], shell: true });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('vite did not start')), 60_000);
  vite.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(t); res(); } });
  vite.stderr.on('data', (d) => process.stderr.write(d));
});
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const [name, at, yaw, zoom, extra] of SHOTS) {
    if (only && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 412, height: 915 } });
    page.on('pageerror', (e) => console.error('page error', name, e.message));
    await page.goto(`http://localhost:${PORT}/three-town.html?at=${at.join(',')}&yaw=${yaw}&zoom=${zoom}&run=4${extra}`);
    await page.waitForFunction(() => document.title === 'town-ready', null, { timeout: 180_000 });
    await page.waitForTimeout(300);
    const info = await page.evaluate(() => window.__town.info());
    await page.screenshot({ path: `${OUT}/${tag}-${name}.png` });
    console.log(name, 'calls', info.calls, 'tris', info.triangles);
    await page.close();
  }
} finally {
  await browser.close();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F']);
  else vite.kill();
  setTimeout(() => process.exit(0), 500);
}
