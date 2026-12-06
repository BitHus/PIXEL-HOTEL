// DEV: SQ2 FIRST VIEW + CAMERA shots (docs/PLAN-SQUARE-POLISH.md SQ2): a fresh game in the real 3D page lands on the castle square;
// shots of the first view and of the furthest zoom-out, at 412 x 915 and 360 x 780, on its own dev-server port (5301).
// PNGs under docs/art-sheets/square-sq2/<tag>-<name>.png.  Run: node e2e/tools/square-sq2-shots.mjs before|after
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? 'after';
const PORT = 5301;
const SIZES = [
  ['412', [412, 915]],
  ['360', [360, 780]],
];
mkdirSync('docs/art-sheets/square-sq2', { recursive: true });

const vite = spawn('npx', ['vite', 'client', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'], shell: true });
await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('vite did not start')), 60_000);
  vite.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(t); res(); } });
  vite.stderr.on('data', (d) => process.stderr.write(d));
});
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const [name, size] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.error('page error', name, e.message));
    await page.goto(`http://localhost:${PORT}/three.html?e2e`);
    await page.getByLabel('Display name').fill('Tess', { timeout: 120_000 });
    await page.getByText('Next: your room').click();
    await page.getByText('Open my tavern').click();
    await page.waitForTimeout(9000);
    const info = () => page.evaluate(() => {
      const P = window.__ph3d;
      const at = P.me.c.root.position;
      const V = at.constructor;
      const me = P.rig.toScreen(new V(at.x, 0.9, at.z));
      const ptr = document.querySelector('.guide-pointer');
      return { zoom: P.rig.camera.zoom, yaw: P.rig.yaw, me, edge: ptr?.classList.contains('edge') && ptr.classList.contains('on'), room: P.view.room.id };
    });
    console.log(name, 'arrival', JSON.stringify(await info()));
    await page.screenshot({ path: `docs/art-sheets/square-sq2/${tag}-arrival-${name}.png` });
    // Zoom out as far as the camera lets you (the rig's own zoom, like many pinch steps).
    await page.evaluate(() => { const P = window.__ph3d; for (let i = 0; i < 30; i++) P.rig.zoomBy(0.8); });
    await page.waitForTimeout(800);
    console.log(name, 'zoomed out', JSON.stringify(await info()));
    await page.screenshot({ path: `docs/art-sheets/square-sq2/${tag}-zoomout-${name}.png` });
    // One stick walk north (the first guide step): the guide then leads to the tavern door (its mark, or the edge arrow).
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1, radiusX: 8, radiusY: 8 })) });
    const H = size[1];
    await touch('touchStart', [{ x: 60, y: H * 0.82 }]);
    for (let i = 1; i <= 10; i++) {
      await touch('touchMove', [{ x: 60, y: H * 0.82 - (H * 0.1 * i) / 10 }]);
      await page.waitForTimeout(150);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(3000);
    console.log(name, 'walked', JSON.stringify(await info()));
    await page.screenshot({ path: `docs/art-sheets/square-sq2/${tag}-walked-${name}.png` });
    await ctx.close();
  }
} finally {
  await browser.close();
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(vite.pid), '/T', '/F']);
  else vite.kill();
  setTimeout(() => process.exit(0), 500);
}
