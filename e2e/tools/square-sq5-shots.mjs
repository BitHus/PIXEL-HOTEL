// DEV: SQ5 YOUR TAVERN'S FRONT before / after shots (docs/PLAN-SQUARE-POLISH.md SQ5): the town preview page (client/three-town.html) at
// phone size 412 x 915 on its own dev-server port 5302, PNGs under docs/art-sheets/square-sq5/<tag>-<name>.png.
// Run: node e2e/tools/square-sq5-shots.mjs before|after [name,name]   (TOWN_CHROME = a Chromium path; default = Playwright's own)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? 'after';
const PORT = 5302;
const SHOTS = [
  // name, size, at (cells), yaw (deg), zoom, extra query
  ['tavern-phone', [412, 915], [36, 3], 45, 1.3, ''],
  ['tavern-near-phone', [412, 915], [36, 3], 20, 2.2, ''],
  ['tavern-front-phone', [412, 915], [36, 3], 0, 1.6, ''],
  ['tavern-wide-phone', [412, 915], [33, 7], 45, 1.05, ''],
  ['tavern-dusk-phone', [412, 915], [36, 3], 45, 1.3, '&night=1'],
  ['tavern-closed-phone', [412, 915], [35, 3], 45, 1.6, '&closed=1&night=1'],
  ['tavern-smoke-phone', [412, 915], [38, 2], 45, 1.4, '&run=3'],
  // The game's stage starts at NIGHT (core/stage.ts setNight(true)): the square is mostly seen like this.
  ['tavern-night-front-phone', [412, 915], [36, 3], 0, 1.6, '&night=1'],
  ['tavern-night-near-phone', [412, 915], [36, 3], 20, 2.2, '&night=1'],
  ['tavern-night-wide-phone', [412, 915], [33, 7], 45, 1.05, '&night=1'],
  ['tavern-winter-phone', [412, 915], [36, 3], 45, 1.3, '&season=midwinter'],
]
const only = process.argv[3]?.split(',');
mkdirSync('docs/art-sheets/square-sq5', { recursive: true });

const vite = spawn('npx', ['vite', 'client', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], shell: true });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('vite did not start')), 60_000);
  vite.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(t); res(); } });
  vite.stderr.on('data', (d) => process.stderr.write(d));
});
const browser = await chromium.launch({
  ...(process.env.TOWN_CHROME ? { executablePath: process.env.TOWN_CHROME } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  for (const [name, size, at, yaw, zoom, extra] of SHOTS) {
    if (only && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
    page.on('pageerror', (e) => console.error('page error', name, e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.error('console', name, m.text()); });
    await page.goto(`http://localhost:${PORT}/three-town.html?at=${at.join(',')}&yaw=${yaw}&zoom=${zoom}${extra}`);
    await page.waitForFunction(() => document.title === 'town-ready', null, { timeout: 180_000 });
    await page.waitForTimeout(300);
    const info = await page.evaluate(() => window.__town.info());
    await page.screenshot({ path: `docs/art-sheets/square-sq5/${tag}-${name}.png` });
    console.log(name, 'calls', info.calls, 'tris', info.triangles);
    await page.close();
  }
} finally {
  await browser.close();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F']);
  else vite.kill();
  setTimeout(() => process.exit(0), 500);
}
