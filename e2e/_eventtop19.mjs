// BIG-ALL-6 look check: ?season=midwinter, the Midwinter card (prizes first), the Menu (event tile first), the Catalog hub event tile.
// Usage: node e2e/_eventtop19.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5219';
const out = process.argv[3] ?? 'test-results/eventtop';
const url = `http://localhost:${port}/three.html?notitle&e2e&season=midwinter&stage=0`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['p412', 412, 915], ['p360', 360, 780]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  const open = page.locator('button:has-text("Open my tavern")').first();
  if (await open.count()) await open.dispatchEvent('click');
  await page.waitForTimeout(4000);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('pb-hub-event', { detail: 'midwinter' })));
  await page.waitForTimeout(1200);
  const card = await page.evaluate(() => {
    const body = document.querySelector('.midwinter-panel');
    const kids = body ? [...body.querySelectorAll('.mw-top, .mw-reward, .mw-stall, .mw-tasks, .mw-intro')].map((e) => e.className.split(' ').pop()) : [];
    return { top: document.querySelector('.mw-top')?.textContent ?? null, order: kids };
  });
  console.log(name, 'card', JSON.stringify(card));
  await page.screenshot({ path: `${out}/${name}-card.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.hud3d-menu, button[aria-label="Menu"], button[title^="Menu"]')?.click());
  await page.waitForTimeout(800);
  const menu = await page.evaluate(() => [...document.querySelectorAll('.gm3d-grid > button')].filter((b) => b.style.display !== 'none').sort((a, b) => Number(a.style.order) - Number(b.style.order)).slice(0, 3).map((b) => b.textContent));
  console.log(name, 'menu first', JSON.stringify(menu));
  await page.screenshot({ path: `${out}/${name}-menu.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('.hud3d-col button[title^="Catalog"], button[aria-label^="Catalog"]')?.click());
  await page.waitForTimeout(1200);
  const hub = await page.evaluate(() => document.querySelector('.hub-tile.hub-accent')?.textContent ?? null);
  console.log(name, 'hub accent', JSON.stringify(hub));
  await page.screenshot({ path: `${out}/${name}-hub.png` });
  console.log(name, 'errors', errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
