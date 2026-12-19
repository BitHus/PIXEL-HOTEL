// TESTER 19 DEC ROUND 3 fixes: a lean look at 412x915 (Workshop Craft button + jewel line, square arrival, precious ask on the land).
// node e2e/tools/r3-check-19dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5287';
const out = process.argv[3] ?? 'r3-shots';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0&hour=12`, { timeout: 240000, waitUntil: 'domcontentloaded' });
await page.waitForTimeout(4000);
const nm = page.locator('input[type="text"], input:not([type])').first();
if (await nm.count()) await nm.fill('Tess');
for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
  const l = page.locator(sel).first();
  if (await l.count()) await l.click().catch(() => {});
  await page.waitForTimeout(900);
}
await page.waitForFunction(() => !!window.__ph3d && window.__ph3d.view?.room?.kind === 'shop', null, { timeout: 90000 });
await page.waitForTimeout(3000);
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
// Jewel materials into the bag (test save only).
await page.evaluate(async () => {
  const a = window.__ph3d.api;
  const p = a.state.player;
  a.state = { ...a.state, player: { ...p, materials: { ...p.materials, crystal: 100, coal: 40, gilded_terracotta: 6, tarnwater: 2 } } };
  await window.__ph3d.inventory.refresh();
});
await page.waitForTimeout(500);
await page.evaluate(() => window.dispatchEvent(new Event('forge-open')));
await page.waitForTimeout(800);
await page.locator('button[aria-label="Carpentry"]').first().click();
await page.waitForTimeout(800);
const row = page.locator('.catalog-row', { hasText: 'Cinderheart' }).first();
console.log('cinderheart rows:', await row.count());
if (await row.count()) await row.scrollIntoViewIfNeeded();
await page.waitForTimeout(400);
await shot('m3-carpentry');
const craft = row.locator('.btn.primary').first();
console.log('primary craft buttons:', await page.locator('.workshop-panel .catalog-row .btn.primary').count());
if (await craft.count()) await craft.click();
await page.waitForTimeout(1500);
await shot('m4-crafted');
console.log('said:', await page.locator('.workshop-said').allTextContents());
await page.keyboard.press('Escape');
await page.waitForTimeout(600);
await page.evaluate(() => window.__ph3d.places.square().enter());
await page.waitForFunction(() => window.__ph3d.places.square().inSquare, null, { timeout: 30000 });
await page.waitForTimeout(3500);
await shot('m6-square');
console.log('errors:', errors.length ? errors.join('\n') : 'none');
await browser.close();
