// Artist: a row of room blocks in the tavern (block texture check), shot in the real 3D game at 360x780 (night).
// Usage: node e2e/tools/block-room.mjs <outPrefix> [port]. Places through the real GameAPI (placeItem), saves, reloads, shoots.
import { chromium } from 'playwright';
const out = process.argv[2];
const port = process.argv[3] ?? '5391';
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
const open = async () => {
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if ((await nm.count()) && (await nm.isVisible())) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(5000);
};
await open();
const res = await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const ids = ['dirt', 'planks', 'stone', 'brick', 'clay', 'mossy_stone', 'sandstone', 'thatch', 'rich_soil', 'marble', 'obsidian', 'hay_bale'];
  const log = [];
  for (let k = 0; k < ids.length; k++) {
    a.state.player.materials[ids[k]] = 3;
    const c = 8 + (k % 6); const r = 9 + Math.floor(k / 6) * 2;
    let ok; try { const x = await a.placeBlock(c, r, ids[k]); ok = x && (x.ok ?? x.problem ?? true); } catch (e) { ok = 'ERR' + e; }
    log.push(ids[k] + ':' + JSON.stringify(ok));
  }
  a.save?.(); a.flushSave?.();
  return log;
});
console.log(res.join(' '));
await page.waitForTimeout(800);
await open();
await page.evaluate(() => window.__ph3d.stage.setNight(false));
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}-day.png` });
await page.evaluate(() => window.__ph3d.stage.setNight(true));
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}-night.png` });
console.log('errors', errors.length, errors.slice(0, 4).join(' | '));
await browser.close();
