// DEV: SQ6 GROUND + LIGHT GRADE before / after shots (docs/PLAN-SQUARE-POLISH.md SQ6): the town preview page (client/three-town.html) at
// phone size 412 x 915 by hour (dawn, day, dusk, night) and Midwinter (day + night), two views each; own dev-server port 5346.
// PNGs under docs/art-sheets/square-sq6/<tag>-<view>-<time>.png and the calls / triangles per shot on stdout.
// Run: node e2e/tools/square-sq6-shots.mjs before|after [view-time,view-time]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? 'after';
const PORT = 5346;
const OUT = 'docs/art-sheets/square-sq6';
const VIEWS = [
  // name, at (cells), yaw (deg), zoom
  ['plaza', [24, 24], 0, 0.9],
  ['quarter', [15, 13], 30, 1.2],
];
const TIMES = [
  ['dawn', '&hour=6.8'],
  ['day', '&hour=12.5'],
  ['dusk', '&hour=19.6'],
  ['night', '&night=1&hour=23'],
  ['midwinter', '&season=midwinter&hour=12.5'],
  ['midwinter-night', '&season=midwinter&night=1&hour=23'],
  // SQ6 season tints (the plain town's year; the main shots use the real date).
  ['spring', '&tseason=spring&hour=12.5'],
  ['summer', '&tseason=summer&hour=12.5'],
  ['autumn', '&tseason=autumn&hour=12.5'],
];
const SHOTS = VIEWS.flatMap(([n, at, yaw, zoom]) => TIMES.map(([t, q]) => [`${n}-${t}`, at, yaw, zoom, q]));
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
    await page.goto(`http://localhost:${PORT}/three-town.html?at=${at.join(',')}&yaw=${yaw}&zoom=${zoom}${extra}`);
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
