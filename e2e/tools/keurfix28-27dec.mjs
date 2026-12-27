// Small fixes 27 Dec at 360 x 780: wardrobe with wings, taken rows of the level card, level news beside a guest's order.
//   node e2e/tools/keurfix28-27dec.mjs <port> <outDir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5481', out = 'tools/out/keurfix28'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE', String(e).slice(0, 300)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 120000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(3000);
  // The wardrobe, wings on.
  await page.evaluate(() => {
    const { api, panels } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, wardrobe: { ...s.player.wardrobe, moth_wings: 1 } } });
    panels.toggle('wardrobe');
  });
  await wait(1500);
  await page.locator('.wd3d [data-id="moth_wings"]').first().click();
  await wait(1200);
  await page.evaluate(() => window.__ph3d.panels.toggle('wardrobe'));
  await wait(600);
  await page.evaluate(() => window.__ph3d.panels.toggle('wardrobe'));
  await wait(1500);
  await shot('1-kast-open');
  await wait(9000);
  await shot('1-kast-na-10s');
  await page.setViewportSize({ width: 1280, height: 800 });
  await wait(1500);
  await shot('1-kast-pc');
  await page.setViewportSize({ width: 360, height: 780 });
  await wait(800);
  await page.evaluate(() => window.__ph3d.panels.toggle('wardrobe'));
  // An order, then a level while it waits.
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const s = api.state;
    const tap = s.items.find((i) => i.typeId === 'tap_stand');
    api.commit({ ...s, tavern: { ...s.tavern, renown: 200, brews: [], taps: [{ standUid: tap.uid, slot: 0, drink: 'root_ale', mugs: 3 }] } });
  });
  await page.waitForSelector('.orders-strip:not([hidden]) .orders-chip', { timeout: 90000 });
  const look = () => page.evaluate(() => {
    const vis = (s) => [...document.querySelectorAll(s)].some((e) => e.checkVisibility({ visibilityProperty: true }) && e.getClientRects().length > 0);
    return { toast: vis('.toast:not([hidden])') && document.querySelector('.toast').textContent, orders: vis('.orders-strip .orders-chip') };
  });
  await page.evaluate(async () => {
    const { api, inventory } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, level: 12, xp: 4000 } });
    await inventory.refresh?.();
  });
  for (let i = 0, last = ''; i < 120; i++) {
    const l = await look();
    const k = JSON.stringify(l);
    if (k !== last) { console.log(`${(i * 0.25).toFixed(2)} s`, k); if (l.toast) await wait(500); await shot(`2-${/^Level/.test(l.toast || '') ? 'level' : `moment-${i}`}`); }
    if (l.toast && l.orders) console.log('  BOTH');
    last = k;
    await wait(250);
  }
  await page.evaluate(async () => { const { api, panels } = window.__ph3d; await api.claimLevelGifts(); panels.show('level'); });
  await wait(1200);
  const all = page.locator('.lvl-more').first();
  if (await all.count()) await all.click();
  await wait(500);
  const taken = page.locator('.lvl-row.taken').nth(1);
  if (await taken.count()) await taken.scrollIntoViewIfNeeded();
  await wait(500);
  await shot('4-gehaald');
} finally {
  await browser.close();
}
