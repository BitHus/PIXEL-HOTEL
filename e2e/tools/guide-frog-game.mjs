// DEV: the guide frog in the game: the title, a new game's first minute (he comes and speaks) and his face in the guide card.
// Usage: PORT=5963 OUT=<dir> [VP=360x780] [HOUR=21] node e2e/tools/guide-frog-game.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5963', OUT = process.env.OUT ?? 'test-results/guidefrog';
const [w, h] = (process.env.VP ?? '360x780').split('x').map(Number);
const q = process.env.HOUR ? `&hour=${process.env.HOUR}` : '';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, deviceScaleFactor: w < 600 ? 2 : 1 })).newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.routeWebSocket(/.*/, (ws) => { if (ws.url().includes(`:${PORT}`)) ws.connectToServer(); });
  const shot = (n) => page.screenshot({ path: `${OUT}/${w}-${n}.png` });
  await page.goto(`http://localhost:${PORT}/three.html?stage=0${q}`, { timeout: 120000 });
  await page.waitForTimeout(9000);
  await shot('title');
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&story=1${q}`, { timeout: 120000 });
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 120000 });
  const name = page.locator('input[type="text"], input:not([type])').first();
  if (await name.count()) await name.fill('Tess');
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
  for (let i = 0; i < 14; i++) {
    await page.waitForTimeout(1500);
    const s = await page.evaluate(() => { const f = window.__ph3d.stage.scene.getObjectByName('guide-frog'); return f?.visible ? [f.position.x, f.position.y, f.position.z, f.rotation.y] : null; });
    console.log(i, JSON.stringify(s));
    if (i % 2 === 0 || i === 13) await shot(`game-${i}`);
    if (s && i > 2) {
      await page.evaluate(({ s: [x, y, z, r], w, h }) => {
        const { rig } = window.__ph3d, V = rig.camera.position.constructor;
        rig.faceYaw(r);
        const pts = [-0.6, 0.6].flatMap((a) => [0, 1.15].flatMap((b) => [-0.4, 0.4].map((c) => new V(x + a, y + b, z + c))));
        window.__hold = setInterval(() => rig.frame(pts, { x: 20, y: h * 0.2, w: w - 40, h: h * 0.5 }, 9), 16);
      }, { s, w, h });
      await page.waitForTimeout(1300);
      await shot('close');
      break;
    }
  }
} finally { await browser.close(); }
