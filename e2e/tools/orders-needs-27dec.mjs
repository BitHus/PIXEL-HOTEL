// The order card with the ingredients of a drink that runs out. node e2e/tools/orders-needs-27dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5461', out = 'tools/out/orders-needs'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
page.on('pageerror', (e) => console.log('PAGE', String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const s = api.state;
    const tap = s.items.find((i) => i.typeId === 'tap_stand');
    const materials = { ...s.player.materials, root_ale: 0, turnip: 1, potato: 5 };
    api.commit({ ...s, player: { ...s.player, materials }, tavern: { ...s.tavern, renown: 200, brews: [], taps: [{ standUid: tap.uid, slot: 0, drink: 'root_ale', mugs: 1 }] } });
  });
  await page.waitForSelector('.orders-chip', { timeout: 60000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${out}/new-360.png` });
  const info = () => page.evaluate(() => [...document.querySelectorAll('.orders-chip, .orders-needs .need')].map((n) => { const r = n.getBoundingClientRect(); return [n.className, n.getAttribute('aria-label'), r.x | 0, r.y | 0, r.width | 0, r.height | 0].join(' '); }));
  console.log(await info());
  await page.addStyleTag({ content: '#ui .orders-strip.ev .orders-chip.has-needs{--card-w:50px!important}#ui .orders-strip.ev .orders-chip.has-needs .orders-needs{display:none!important}' });
  await page.screenshot({ path: `${out}/old-360.png` });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => document.head.lastElementChild.remove());
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/new-1280.png` });
  console.log(await info());
} catch (e) {
  console.log(String(e));
  await page.screenshot({ path: `${out}/fail.png` });
}
await browser.close();
