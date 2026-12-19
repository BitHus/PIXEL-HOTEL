// DEV: BIG-TOWN-0 stall signs look check. Starts Vite, opens client/three-town.html (software WebGL) at phone 412 x 915 and PC,
// saves PNGs under docs/art-sheets/stall-signs-20dec/<tag>-<name>.png and prints the renderer's calls / triangles per shot.
// Run: node e2e/tools/stall-signs-20dec.mjs before|after   (TOWN_CHROME = a chromium executable if Playwright's own is not found)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? 'after';
const PORT = 5783;
const OUT = 'docs/art-sheets/stall-signs-20dec';
mkdirSync(OUT, { recursive: true });
const SHOTS = [
  // name, size, at (cells), yaw (deg), zoom, season
  ['north-phone', [412, 915], [23, 9], 45, 1.05, null],
  ['east-phone', [412, 915], [31, 12], 45, 1.05, null],
  ['south-phone', [412, 915], [20, 26], 45, 1.05, null],
  ['canal-phone', [412, 915], [11, 25], 45, 1.05, null],
  ['plaza-phone', [412, 915], [24, 20], 45, 1.05, null],
  ['close-phone', [412, 915], [10, 25], 45, 2.0, null],
  ['back-phone', [412, 915], [16, 12], 225, 1.05, null],
  ['winter-phone', [412, 915], [23, 9], 45, 1.05, 'midwinter'],
  ['stalls-north-pc', [1280, 720], [23, 9], 45, 1.25, null],
  ['stalls-south-pc', [1280, 720], [22, 27], 45, 1.25, null],
];
const only = process.argv[3]?.split(',');

const vite = spawn('npx', ['vite', 'client', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], shell: true });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('vite did not start')), 90_000);
  vite.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(t); res(); } });
  vite.stderr.on('data', (d) => process.stderr.write(d));
});
const browser = await chromium.launch({ executablePath: process.env.TOWN_CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const [name, size, at, yaw, zoom, season] of SHOTS) {
    if (only && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
    page.on('pageerror', (e) => console.error('page error', name, e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.error('console', name, m.text()); });
    await page.goto(`http://localhost:${PORT}/three-town.html?at=${at.join(',')}&yaw=${yaw}&zoom=${zoom}${season ? `&season=${season}` : ''}`);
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
  setTimeout(() => process.exit(0), 800);
}
