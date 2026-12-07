// DEV: SQ4 CASTLE FRONT before / after shots (docs/PLAN-SQUARE-POLISH.md SQ4): the town preview page (client/three-town.html) at phone size
// 412 x 915, day and night, plus the real game's first view on the square; own dev-server port 5309. PNGs under
// docs/art-sheets/square-sq4/<tag>-<name>.png.   Run: node e2e/tools/square-sq4-shots.mjs before|after [name,name]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? 'after';
const PORT = 5309;
const OUT = 'docs/art-sheets/square-sq4';
const VIEWS = [
  // name, at (cells), yaw (deg), zoom
  ['gate', [24, 7], 0, 1.15],
  ['wide', [24, 12], 0, 0.75],
  ['angle', [26, 5], 35, 1.4],
  ['guest-wing', [19, 3], -20, 1.0],
  ['castle', [23, 2], 0, 0.85],
  ['castle-wide', [22, 6], 15, 0.6],
  ['winter', [22, 6], 15, 0.6, '&season=midwinter'],
];
const SHOTS = VIEWS.flatMap(([n, at, yaw, zoom, q = '']) => [[`${n}-day`, at, yaw, zoom, q], [`${n}-night`, at, yaw, zoom, `${q}&night=1`]]);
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
  if (!only || only.includes('arrival')) {
    // The real game: a fresh player lands on the square by the arch (SQ2 first view looks north at the castle).
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('page error arrival', e.message));
    await page.goto(`http://localhost:${PORT}/three.html?e2e`);
    await page.getByLabel('Display name').fill('Tess', { timeout: 120_000 });
    await page.getByText('Next: your room').click();
    await page.getByText('Open my tavern').click();
    await page.waitForTimeout(9000);
    await page.screenshot({ path: `${OUT}/${tag}-arrival-game.png` });
    console.log('arrival', JSON.stringify(await page.evaluate(() => ({ zoom: window.__ph3d.rig.camera.zoom, room: window.__ph3d.view.room.id }))));
    await ctx.close();
  }
} finally {
  await browser.close();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F']);
  else vite.kill();
  setTimeout(() => process.exit(0), 500);
}
