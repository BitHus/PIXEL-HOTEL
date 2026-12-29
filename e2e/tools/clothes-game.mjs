// Outfits on the player doll in the real tavern on a phone (360 x 780), one camera for every shot: front, side and back, walking and chopping.
//   node e2e/tools/clothes-game.mjs <port> <outDir> ['{"fool":{"top":"motley_doublet","hat":"jester_cap"}}']  (own outfits in place of the four below)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port, out, own] = process.argv.slice(2);
let SETS = {
  miner: { top: 'padded_mine_coat', bottoms: 'baggy', back: 'keg_pack', face: 'dust_goggles', shoesStyle: 'leather_boots' },
  grower: { top: 'long_sleeve', bottoms: 'shorts', back: 'seed_basket', face: 'kerchief_mask', shoesStyle: 'pointed_shoes' },
  pearl: { top: 'tunic', bottoms: 'trousers', back: 'pearlscale_mantle', face: 'moon_mask', shoesStyle: 'steel_sabatons' },
  bell: { top: 'long_sleeve', bottoms: 'bell_skirt', outer: 'cloak', face: 'spectacles', hand: 'tankard' },
};
SETS.miner = { ...SETS.miner, top: 'vest', outer: 'padded_mine_coat' };
if (own) SETS = JSON.parse(own);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, (ws) => ws.close());
  await ctx.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=13`, { timeout: 120000 });
  const name = page.getByLabel('Display name');
  await Promise.race([name.waitFor({ timeout: 90000 }), page.waitForFunction(() => window.__ph3d?.api, null, { timeout: 90000 })]).catch(() => {});
  if (await name.count()) {
    await name.fill('Robin');
    for (const t of ['Next: your room', 'Open my tavern']) if (await page.getByText(t).count()) {
      await page.getByText(t).first().click().catch(() => {});
      await wait(900);
    }
  }
  await page.waitForFunction(() => window.__ph3d?.me, null, { timeout: 90000 });
  await wait(6000);
  for (const [id, wear] of Object.entries(SETS)) {
    await page.evaluate((w) => {
      const c = window.__ph3d.me.c;
      const base = (window.__baseLook ??= { ...c.look });
      c.setLook({ ...base, hat: undefined, outer: undefined, back: undefined, hand: undefined, face: undefined, ...w });
      c.pos = { x: 9 * 32, y: 12.5 * 32 };
    }, wear);
    for (const [n, a] of [['front', 0.25], ['side', 0.75], ['back', 1.25]]) {
      await page.evaluate((k) => window.__ph3d.me.c.face(k * Math.PI), a);
      await wait(900);
      await page.screenshot({ path: `${out}/${id}-${n}.png` });
    }
    await page.evaluate(() => { const c = window.__ph3d.me.c; c.face(Math.PI / 4); c.hold('pickaxe'); c.strike(1500); });
    await wait(450);
    await page.screenshot({ path: `${out}/${id}-chop.png` });
    await wait(1800);
    await page.evaluate(() => window.__ph3d.me.c.hold(null));
  }
  console.log('errors', errors);
} finally {
  await browser.close();
}
