// Renown look (K1 slice 4): fresh 3D game, renown 1600 in the save, the bar's Menu panel, the Renown panel, Collect. Usage: PW_CHROMIUM=... node e2e/_renownshot.mjs <port> <outdir>
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5189';
const out = process.argv[3] ?? '.';
const url = `http://localhost:${port}/three.html?notitle&e2e`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone', deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const click = async (sel) => {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3000);
  const keys = await page.evaluate(() => {
    const ks = Object.keys(localStorage);
    for (const k of ks) {
      try {
        const v = JSON.parse(localStorage.getItem(k));
        if (v && v.state && v.state.tavern) {
          v.state.tavern.renown = 1600;
          localStorage.setItem(k, JSON.stringify(v));
        }
      } catch {}
    }
    return ks;
  });
  console.log(name, 'keys', keys.join(','));
  await page.reload();
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${out}/renown-${name}-0-toast.png` });
  const toast = await page.evaluate(() => document.querySelector('#ui .toast')?.textContent ?? null);
  console.log(name, 'toast', toast);
  await page.evaluate(() => window.__ph3d.tavern.panels.openMenu());
  await page.waitForTimeout(1200);
  console.log(name, 'row', await page.evaluate(() => document.querySelector('#ui .renown-row')?.textContent ?? null));
  await page.screenshot({ path: `${out}/renown-${name}-1-menu.png` });
  await click('#ui .renown-row');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/renown-${name}-2-panel.png` });
  console.log(name, 'panel', await page.evaluate(() => document.querySelector('#ui .renown-panel')?.textContent ?? null));
  await click('#ui .renown-pending button');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/renown-${name}-3-collected.png` });
  console.log(name, 'after collect', await page.evaluate(() => document.querySelector('#ui .renown-head')?.textContent ?? null));
  console.log(name, 'errors', JSON.stringify(errors.slice(0, 5)));
  await ctx.close();
}
await browser.close();
