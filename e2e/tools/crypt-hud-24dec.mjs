// The crypt HUD in the real game: calm, hurt, bag open, boss bar. node e2e/tools/crypt-hud-24dec.mjs <port> <outdir>  (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5931', out = 'tools/out/crypt-hud'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const shot = (n) => page.screenshot({ path: `${out}/${n}-${vw}.png` });
try {
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
  await page.evaluate(() => { const { api } = window.__ph3d, s = api.state; api.commit({ ...s, player: { ...s.player, staged: false, level: 20 } }); });
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  for (let i = 0; i < 2; i++) { await page.waitForTimeout(1000); const y = page.locator('.confirm-yes').first(); if (await y.count()) await y.dispatchEvent('click'); }
  await page.waitForFunction(() => window.__ph3d.crypt.active, null, { timeout: 20000 });
  await page.waitForTimeout(5000);
  await shot('calm');
  // The looks of a hurt bar and a boss, set on the HUD's own parts (no rules).
  await page.evaluate(() => { document.querySelector('.crypt3d-hp').classList.add('low'); for (const k of ['fill', 'lag']) document.querySelector(`.crypt3d-hp-${k}`).style.width = '24%'; const b = document.querySelector('.crypt3d-boss'); b.style.cssText = 'display: block !important'; b.querySelector('.crypt3d-boss-name').textContent = 'Bone King'; b.querySelector('.crypt3d-boss-fill').style.width = '64%'; });
  await page.waitForTimeout(500);
  await shot('boss');
  await page.locator('.run-bag-pill:visible').click();
  await page.waitForTimeout(400);
  await shot('bag');
  console.log('parts', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.crypt3d-hp-row,.crypt3d-boss,.crypt3d-floor,.run-bag-pill,.fb3d-btn,.run3d-corner,.run-drawer')].filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return [e.className.slice(0, 30), ...[r.left, r.top, r.right, r.bottom].map(Math.round)]; }))));
} finally {
  console.log('errors', JSON.stringify(errors));
  await browser.close();
}
