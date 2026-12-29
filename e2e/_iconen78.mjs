// The panels that show the button pictures, on a phone (360x780). node e2e/_iconen78.mjs <base url> <out dir>
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
await ctx.routeWebSocket(/.*/, (ws) => ws.close());
await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`${base}/three.html?e2e&stage=0&hour=12`, { timeout: 180000 });
await page.getByLabel('Display name').fill('Robin', { timeout: 100000 });
await page.getByText('Open my tavern').first().dispatchEvent('click');
await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 100000 });
await page.waitForTimeout(4000);
const give = 'pinewarm_cider emberroot_toddy riverbank_cordial bramble_hop beet_stew pepper_pot puddocks_stew stormwhisker_stew grilled_perch shiner_glaze root_ale barley_bitter briar_beer pumpkin_stout ember_stout frost_cider carrot_cider golden_hive_ale root_pot_beet root_pot_carrot root_pot_leek root_pot_onion root_pot_potato root_pot_turnip carp_stew barley_broth bone_broth root_roast_beet root_roast_carrot root_roast_leek root_roast_onion root_roast_potato emberroot_roast fish_pie_mudfin fish_pie_reed_minnow fish_pie_pebble_perch fish_pie_silver_dace fish_pie_moss_catfish root_ale_aged root_ale_vintage root_ale_reserve plum_wine_aged plum_wine_vintage plum_wine_reserve'.split(' ');
await page.locator('.hud3d-top button, .hud3d-info button').last().click({ force: true }).catch(() => {});
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/menu.png` });
for (const n of ['catalog', 'skills', 'book', 'workshop', 'quests']) {
  await page.evaluate((k) => { const p = window.__ph3d.panels; p.close(); p.show(k); }, n);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${n}.png` });
}
await page.evaluate((ids) => { const a = window.__ph3d.api, s = a.state; a.commit({ ...s, player: { ...s.player, materials: { ...s.player.materials, ...Object.fromEntries(ids.map((i) => [i, 3])) } } }); window.__ph3d.panels.close(); }, give);
await page.waitForTimeout(500);
await page.evaluate(() => window.__ph3d.panels.show('bag'));
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/bag.png` });
await page.evaluate(() => { window.__ph3d.panels.close(); window.__ph3d.invDrawer.open?.(); });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/drawer.png` });
await page.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 99999; });
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/drawer2.png` });
await b.close();
