// DEV: TOWN WALL 18 Dec: shots of the town preview (client/three-town.html) at 412 x 915, port 5391 (copy of square-orbit-shots.mjs).
// Run: node e2e/tools/town-wall-shots.mjs <tag> name:c,r:yaw:zoom[:extra] ...   PNGs docs/art-sheets/town-wall-18dec/raw/<tag>-<name>.png
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? 'after';
const PORT = 5391;
const OUT = 'docs/art-sheets/town-wall-18dec/raw';
const SHOTS = process.argv.slice(3).map((a) => { const [n, at, yaw, zoom, extra = ''] = a.split(':'); return [n, at.split(',').map(Number), Number(yaw), Number(zoom), extra]; });
const only = null;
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
