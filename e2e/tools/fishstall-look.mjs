// DEV: the fish stall in the park from four sides, phone and wide, close and in play, with the doll at the counter; plus triangles and draw calls.
// Usage: PORT=5963 OUT=<dir> [Q=&hour=12] node e2e/tools/fishstall-look.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5963';
const OUT = process.env.OUT ?? 'test-results/fishstall';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  for (const size of [{ w: 360, h: 780, k: 2 }, { w: 1000, h: 800, k: 1 }].filter((s) => !process.env.ONLY || String(s.w) === process.env.ONLY)) {
    const page = await (await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.k === 2, deviceScaleFactor: size.k })).newPage();
    page.on('pageerror', (e) => console.error('pageerror', e.message));
    page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
    if (process.env.SUMMER) await page.clock.install({ time: new Date(process.env.SUMMER) });
    await page.routeWebSocket(/.*/, (ws) => { if (ws.url().includes(`:${PORT}`)) ws.connectToServer(); });
    await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0${process.env.Q ?? ''}`, { timeout: 120000 });
    const go = page.locator('button:has-text("Open my tavern")').first();
    await go.waitFor({ timeout: 120000 });
    const name = page.locator('input[type="text"], input:not([type])').first();
    if (await name.count()) await name.fill('Tess');
    await go.dispatchEvent('click');
    await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => window.__ph3d.places.enterPark());
    await page.waitForTimeout(6000);
    await page.evaluate(() => window.__ph3d.fishmonger.open());
    await page.waitForSelector('.fishmonger:not([hidden])', { timeout: 30000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1500);
    await page.addStyleTag({ content: process.env.UI ? '' : '#ui, .hud, body > *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
    // `close`: the stall fills the picture; play: the view a player has. Four quarter turns (0 = the counter's front).
    const turn = async (tag, close) => {
      for (const deg of [0, 90, 180, 270]) {
        await page.evaluate(({ deg, close, w, h }) => {
          const { rig } = window.__ph3d, V = rig.camera.position.constructor;
          rig.faceYaw((deg * Math.PI) / 180);
          if (close) window.__hold = setInterval(() => rig.frame([[19.8, 0, 2.7], [24.2, 0, 2.7], [19.8, 0, 5.9], [24.2, 0, 5.9], [20, 2.8, 3], [23, 2.8, 3]].map((p) => new V(...p)), { x: 20, y: 20, w: w - 40, h: h - 40 }, 6), 16);
        }, { deg, close, ...size });
        await page.waitForTimeout(1300);
        await page.screenshot({ path: `${OUT}/${size.w}-${tag}-${deg}.png` });
        await page.evaluate(() => clearInterval(window.__hold));
      }
    };
    await turn('play');
    console.log(size.w, JSON.stringify(await page.evaluate(() => {
      const { stage } = window.__ph3d;
      const st = stage.scene.getObjectByName('fishmonger');
      let tris = 0, calls = 0;
      st?.traverse((o) => { if (o.isMesh) { calls++; tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } });
      return { tris, calls, scene: stage.renderer?.info?.render };
    })));
    if (size.w > 600) await turn('close', true);
    await page.context().close();
  }
} finally {
  await browser.close();
}
