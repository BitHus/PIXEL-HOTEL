// The ground models of fx/lootShapes.ts in the real game, 360 x 780: the items are dropped from the bag in the tavern. node e2e/tools/loot-shapes-02jan.mjs <out folder> [old]   (old = with the shapes from before)
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { resolve } from 'node:path';

const out = process.argv[2];
const vite = await createServer({ root: resolve('client'), configFile: resolve('client/vite.config.ts'), logLevel: 'error', server: { host: '127.0.0.1', port: 5640, hmr: false, watch: null } });
await vite.listen();
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  const old = process.argv[3] === 'old';
  if (old) await page.route(/fx\/lootShapes\.ts/, (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const lootModel = () => null; export const LOOT_MODEL_IDS = [];' }));
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${vite.resolvedUrls.local[0]}three.html?e2e&stage=0`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) await name.fill('Robin');
  for (const t of ['Next: your room', 'Open my tavern']) {
    const l = page.locator(`button:has-text("${t}")`).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 }).catch(async (e) => { await page.screenshot({ path: `${out}/spel-vast.png` }); console.log(errors); throw e; });
  await page.waitForTimeout(3000);
  const res = await page.evaluate(async (items) => {
    const g = window.__ph3d;
    const a = g.api;
    const inner = a.state ?? a.inner?.state;
    const log = { keys: Object.keys(a).slice(0, 40), has: !!inner };
    if (!inner) return log;
    log.res = [];
    const me = a.avatarNow();
    for (const [i, id] of items.entries()) {
      inner.player.materials[id] = 3;
      log.res.push(!!(await a.dropItem(id, 1)));
      const path = await a.walk({ x: me.x + (i % 2 ? 0 : 50), y: me.y - 44 * (i + 1) });
      if (path) g.me.follow(path, null, false);
      await new Promise((r) => setTimeout(r, 3000));
    }
    log.drops = g.roomDrops?.drops.map((d) => d.item);
    return log;
  }, (process.env.ITEMS ?? 'gem,wood,cloth,bone').split(','));
  console.log(JSON.stringify(res));
  await page.waitForTimeout(1500);
  for (let i = 0; i < 2; i++) {
    await page.screenshot({ path: `${out}/spel-${old ? 'oud' : 'nieuw'}-${i}.png` });
    await page.waitForTimeout(900);
  }
  console.log('errors', errors.slice(0, 4));
} finally {
  await browser.close();
  await vite.close();
}
