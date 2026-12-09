// SEED PIPS 9 DEC: the bag's Seeds tab with food seeds, block seeds, spliced seeds and a sapling (412 x 915).
// node e2e/tools/seed-bag-9dec.mjs [port=5375] -> docs/art-sheets/seeds-9dec/bag-seeds-412.png
import { chromium } from 'playwright';
import { fileURLToPath } from 'url';
const port = process.argv[2] || '5375';
const OUT = fileURLToPath(new URL('../../docs/art-sheets/seeds-9dec', import.meta.url));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
await page.goto(`http://localhost:${port}/three.html?e2e`);
await wait(4000);
if (await page.getByLabel('Display name').count()) {
  await page.getByLabel('Display name').fill('Tess');
  await page.getByText('Next: your room').click();
  await page.getByText('Open my tavern').click();
}
await wait(6000);
await page.waitForFunction(() => !!window.__ph3d, null, { timeout: 60000 });
await page.evaluate(() => window.__ph3d.realm.enter()).catch(() => {});
await wait(5000);
await page.evaluate(() => window.__ph3d.realm.e2e.arrivalSkip?.());
await wait(800);
const ids = ['turnip_seed', 'carrot_seed', 'pumpkin_seed', 'dirt_seed', 'clay_seed', 'planks_seed', 'stone_seed', 'brick_seed', 'thatch_seed', 'glass_seed', 'lantern_block_seed', 'mossy_stone_seed', 'frost_brick_seed', 'copper_plate_seed', 'cinder_block_seed', 'quartz_seed', 'lava_glass_seed', 'obsidian_seed', 'gilded_chair_seed', 'moonmilk_porter_seed', 'heartwood_throne_seed', 'oak_sapling'];
await page.evaluate(async (ids) => {
  const api = window.__ph3d.api;
  const m = api.state.player.materials;
  ids.forEach((id, i) => (m[id] = 3 + i));
  api.commit?.(api.state);
}, ids);
await page.evaluate(async () => { await window.__ph3d.inventory.refresh(); window.__ph3d.inventory.drawer.open(); });
await wait(1200);
await page.locator('[role=tab]').filter({ hasText: 'Seeds' }).first().click({ timeout: 5000, force: true }).catch((e) => console.log('tab', String(e).slice(0, 120)));
await wait(800);
console.log(await page.evaluate(() => [...document.querySelectorAll('.inv3d-group')].map((e) => e.textContent)));
await page.screenshot({ path: `${OUT}/bag-seeds-412.png`, scale: 'css' });
await b.close();
