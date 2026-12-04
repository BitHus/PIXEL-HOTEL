// DEV: headless render sheets of the town (docs/PLAN-TOWN-CITY.md): starts the Vite dev server, opens client/three-town.html in
// Chromium (software WebGL) and saves PNGs under docs/art-sheets/town-city-<name>.png.
// Run: node e2e/tools/town-shots.mjs [tag] [name,name]   (TOWN_RUN=9 lets the town live 9 s first: bubbles)   (PLAYWRIGHT_BROWSERS_PATH must point at the browsers)
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? 'r1';
const PORT = 5731;
const SHOTS = [
  // name, size, at (cells), yaw (deg), zoom, season, fade (avatar cell)
  ['arrival-phone', [360, 780], [24, 31], 45, 1.05, null, null],
  ['plaza-phone', [360, 780], [24, 21], 45, 1.05, null, null],
  ['plaza-pc', [1280, 720], [24, 19], 45, 1.0, null, null],
  ['canal-pc', [1280, 720], [8, 20], 45, 1.0, null, null],
  ['east-pc', [1280, 720], [40, 17], 45, 1.0, null, null],
  ['craft-phone', [360, 780], [16, 9], 45, 1.05, null, null],
  ['overview', [1280, 720], [24, 18], 45, 0.36, null, null],
  ['corner-far', [1280, 720], [47, 35], 135, 0.36, null, null],
  ['back-view', [1280, 720], [24, 12], 225, 0.8, null, null],
  ['fade-south', [1280, 720], [34, 30], 45, 1.0, null, [34, 30]],
  ['winter-plaza', [1280, 720], [24, 19], 45, 0.8, 'midwinter', null],
  // The four critic spots (phone 412 x 915 and PC): plaza, market street, canal + bridge, the town's edge looking OUTWARD.
  ['spot-plaza-phone', [412, 915], [24, 20], 45, 1.05, null, null],
  ['spot-plaza-pc', [1280, 720], [24, 19], 45, 1.0, null, null],
  ['spot-market-phone', [412, 915], [31, 10], 45, 1.05, null, null],
  ['spot-market-pc', [1280, 720], [31, 10], 45, 1.0, null, null],
  ['spot-canal-phone', [412, 915], [8, 21], 45, 1.05, null, null],
  ['spot-canal-pc', [1280, 720], [8, 21], 45, 1.0, null, null],
  ['spot-edge-phone', [412, 915], [46, 34], 225, 0.35, null, null],
  ['spot-edge-pc', [1280, 720], [46, 34], 225, 0.35, null, null],
  ['spot-edge-west-pc', [1280, 720], [1, 22], 315, 0.35, null, null],
  ['spot-gate-phone', [412, 915], [24, 32], 45, 1.05, null, null],
  ['spot-dyers-pc', [1280, 720], [42, 21], 45, 1.0, null, null],
  ['stall-ne', [1280, 720], [30, 10], 45, 1.7, null, null],
  ['stall-nw', [1280, 720], [15, 9], 45, 1.7, null, null],
  ['stall-sw', [1280, 720], [14, 26], 45, 1.7, null, null],
  ['stall-se', [1280, 720], [29, 26], 45, 1.7, null, null],
  ['roofs', [1280, 720], [40, 24], 45, 1.3, null, null],
  ['fish', [1280, 720], [9.5, 22.5], 45, 1.8, null, null],
  ['spot-winter-phone', [412, 915], [24, 20], 45, 1.05, 'midwinter', null],
];
const only = process.argv[3]?.split(',');

const vite = spawn('npx', ['vite', 'client', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('vite did not start')), 60_000);
  vite.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(t); res(); } });
  vite.stderr.on('data', (d) => process.stderr.write(d));
});
const exe = process.env.TOWN_CHROME ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const [name, size, at, yaw, zoom, season, fade] of SHOTS) {
    if (only && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
    page.on('pageerror', (e) => console.error('page error', name, e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.error('console', name, m.text()); });
    const run = process.env.TOWN_RUN ? `&run=${process.env.TOWN_RUN}` : '';
    const url = `http://localhost:${PORT}/three-town.html?at=${at.join(',')}&yaw=${yaw}&zoom=${zoom}${season ? `&season=${season}` : ''}${fade ? `&fade=${fade.join(',')}` : ''}${run}`;
    await page.goto(url);
    await page.waitForFunction(() => document.title === 'town-ready', null, { timeout: 120_000 });
    await page.waitForTimeout(300);
    const info = await page.evaluate(() => window.__town.info());
    await page.screenshot({ path: `docs/art-sheets/town-city-${tag}-${name}.png` });
    console.log(name, 'calls', info.calls, 'tris', info.triangles);
    await page.close();
  }
} finally {
  await browser.close();
  vite.kill();
  spawn('pkill', ['-f', 'vite client --port ' + PORT]);
  setTimeout(() => process.exit(0), 500);
}
