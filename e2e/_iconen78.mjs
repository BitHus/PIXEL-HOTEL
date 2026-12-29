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
await page.locator('.hud3d-top button, .hud3d-info button').last().click({ force: true }).catch(() => {});
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/menu.png` });
for (const n of ['catalog', 'skills', 'book', 'workshop', 'quests']) {
  await page.evaluate((k) => { const p = window.__ph3d.panels; p.close(); p.show(k); }, n);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${n}.png` });
}
await b.close();
