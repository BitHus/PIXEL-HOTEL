// BLOCK ICONS in the real bag (24 Dec): blocks, rare blocks, wild finds and toys next to other items, bag open. 3 phone pixels per point.
// node e2e/tools/block-bag-look.mjs <port> <outdir> <tag>   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5437', out = 'tools/out/blockbag', tag = 'now'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const SETS = {
  mix: ['turnip', 'carrot', 'root_ale', 'copper_ore', 'pumpkin_pie', 'dirt', 'stone', 'planks', 'brick', 'cobblestone', 'glass', 'hay_bale', 'dirt_seed', 'stone_seed',
    'berry_bush', 'cattails', 'toy_door', 'campfire_block', 'plank_stairs', 'amber_block', 'quartz', 'sunstone', 'hearthstar', 'moonwell', 'sevenfold'],
  finds: ['wild_bush', 'berry_bush', 'clover_patch', 'wildflowers', 'golden_clover', 'reed_bundle', 'cattails', 'sea_pebbles', 'driftwood_log', 'pearl_shell',
    'pine_shrub', 'frost_fern', 'frosted_stone', 'ice_crystal', 'fairy_cap', 'toy_door', 'kick_ball', 'campfire_block', 'cinderheart', 'tarnwater', 'fernlight', 'aurora_glass', 'red_glass', 'plank_fence', 'window_pane'],
};
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: touch ? 3 : 1, hasTouch: touch, isMobile: touch })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  for (const [name, ids] of Object.entries(SETS)) {
    await page.evaluate(async (ids) => {
      const { api, tavern } = window.__ph3d;
      api.commit({ ...api.state, player: { ...api.state.player, materials: Object.fromEntries(ids.map((id) => [id, 3])) } });
      await tavern.store.refresh();
    }, ids);
    await page.keyboard.press('KeyI');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${tag}-${name}-${vw}.png` });
    await page.keyboard.press('KeyI');
    await page.waitForTimeout(500);
  }
  // the shop: every tab with block pictures (SHOPTABS=a,b)
  for (const tab of (process.env.SHOPTABS ?? 'blocks').split(',')) {
    await page.evaluate(() => window.__ph3d.panels.show('catalog'));
    await page.waitForTimeout(500);
    await page.evaluate((t) => window.dispatchEvent(new CustomEvent('catalog-tab', { detail: t })), tab);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${tag}-shop-${tab}-${vw}.png` });
  }
} finally {
  console.log('errors', JSON.stringify(errors.slice(0, 5)));
  await browser.close();
}
