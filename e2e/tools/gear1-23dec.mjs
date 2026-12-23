// SAVE 72 look: a SAVE 71 game loads with all its things, the forge shows the free sword, the bag, hand / armor / hotbar through the API survive
// a reload, and the crypt opens as before. node e2e/tools/gear1-23dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4797', out = 'tools/out/gear1'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const S = (n) => page.screenshot({ path: `${out}/${n}.png` });
  const url = `http://127.0.0.1:${port}/three.html?e2e&stage=0`;
  const ready = async () => { await page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 }); await page.waitForTimeout(2500); };
  await page.goto(url, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await name.waitFor({ timeout: 90000 }).catch(() => {});
  if (await name.count()) {
    await name.fill('Robin');
    for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) { await page.getByText(t).first().click().catch(() => {}); await page.waitForTimeout(900); }
  }
  await ready();
  const facts = () => page.evaluate(() => { const s = window.__ph3d.api.state; return { gear: s.player.gear, equipped: s.player.equipped, hotbar: s.hotbar, gems: s.player.wallet.gems, items: s.items.length, created: s.playerCreated }; });
  console.log('NEW', JSON.stringify(await facts()));
  await page.evaluate(() => window.__ph3d.api.save());
  // The same game as a SAVE 71 from before the tools, with a forged pickaxe and armor. Written on a page without the game, so its own
  // save on leaving cannot replace it.
  const key = await page.evaluate(() => Object.keys(localStorage).find((k) => /72$/.test(k)));
  const text = await page.evaluate((k) => localStorage.getItem(k), key);
  const file = JSON.parse(text);
  file.version = 71;
  delete file.state.player.equipped;
  delete file.state.player.toolsInPlay;
  file.state.player.gear = ['steel_pickaxe', 'iron_armor'];
  await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: 'x' }));
  await page.goto(`http://127.0.0.1:${port}/blank.html`);
  await page.evaluate(([k, t]) => { localStorage.removeItem(k); localStorage.setItem(k.replace(/72$/, '71'), t); }, [key, JSON.stringify(file)]);
  await page.goto(url);
  await ready();
  const cont = page.getByText('Continue', { exact: false });
  if (await cont.count()) { await cont.first().click().catch(() => {}); await page.waitForTimeout(2500); }
  console.log('FROM 71', JSON.stringify(await facts()));
  await S('1-loaded');
  console.log('API', JSON.stringify(await page.evaluate(async () => { const a = window.__ph3d.api; return [await a.holdTool('rod'), await a.setArmor({ on: false }), (await a.toolToHotbar('rod'))?.hotbar, await a.holdTool('hoe')]; })));
  await page.evaluate(() => window.__ph3d.api.save());
  await page.goto(url);
  await ready();
  if (await cont.count()) { await cont.first().click().catch(() => {}); await page.waitForTimeout(2500); }
  console.log('RELOAD', JSON.stringify(await facts()));
  await page.evaluate(async () => { document.querySelector('#ui').classList.add('bag-used'); await window.__ph3d.inventory.refresh(); window.__ph3d.invDrawer.open(); });
  await page.waitForTimeout(900);
  await S('2-bag');
  await page.getByRole('tab', { name: /tools/i }).first().click({ timeout: 3000 }).catch(() => console.log('no tools tab'));
  await page.waitForTimeout(500);
  await S('3-tools');
  await page.evaluate(() => window.__ph3d.invDrawer.close());
  await page.evaluate(async () => { const a = window.__ph3d.api; a.commit({ ...a.state, player: { ...a.state.player, gear: ['iron_armor'] } }); await window.__ph3d.inventory.refresh(); window.dispatchEvent(new Event('forge-open')); });
  await page.waitForTimeout(1200);
  await S('4-forge');
  await page.getByRole('button', { name: 'Take' }).first().click({ timeout: 3000 }).catch(() => console.log('no Take button'));
  await page.waitForTimeout(800);
  await S('5-taken');
  console.log('TAKEN', JSON.stringify((await facts()).gear));
  const run = await page.evaluate(async () => { const r = await window.__ph3d.api.dungeonStart(); return r && [r.player.attackMin, r.player.attackMax, r.player.damageReduction]; });
  console.log('CRYPT', JSON.stringify(run), 'ERRORS', JSON.stringify(errors));
} finally {
  await browser.close();
}
