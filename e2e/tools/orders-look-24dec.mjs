// The small item icons in the game (order marks over guests, order cards, bag) at a phone's own pixel density. node e2e/tools/orders-look-24dec.mjs <port> <outdir> (VP, DPR)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5417', out = 'tools/out/orders-look'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const dpr = Number(process.env.DPR ?? 3);
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr, hasTouch: vw < 1000, isMobile: vw < 1000 })).newPage();
page.on('pageerror', (e) => console.log('PAGE', String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const shot = (n) => page.screenshot({ path: `${out}/${n}-${vw}.png` });
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const s = api.state;
    const tap = s.items.find((i) => i.typeId === 'tap_stand');
    const bag = { potato_stew: 3, grilled_perch: 2, berry_pudding: 1, onion_tart: 1, root_ale: 2, briar_beer: 1, sweetmead: 1, miners_pasty: 1 };
    const player = s.player.materials ? { ...s.player, materials: { ...s.player.materials, ...bag } } : s.player;
    api.commit({ ...s, player, tavern: { ...s.tavern, taps: [{ standUid: tap.uid, slot: 0, drink: 'root_ale', mugs: 6 }] } });
  });
  await page.waitForFunction(() => window.__ph3d.api.state.tavern.guests.some((g) => g.phase === 'order' && g.order), null, { timeout: 100000 });
  await page.waitForTimeout(1500);
  await shot('orders');
  console.log(await page.evaluate(() => JSON.stringify([...document.querySelectorAll('.wm-order img, .orders-chip > img, .orders-mug')].filter((n) => n.offsetParent).map((n) => [n.className, n.src.split('/').pop().slice(0, 30), n.getBoundingClientRect().width.toFixed(2)]))));
  const bag = page.getByRole('button', { name: /^(bag|inventory)/i }).first();
  await bag.click({ timeout: 4000 }).catch((e) => console.log('bag', String(e).slice(0, 120)));
  await page.waitForTimeout(900);
  await shot('bag');
} catch (e) {
  console.log(String(e));
  await shot('fail');
}
await browser.close();
