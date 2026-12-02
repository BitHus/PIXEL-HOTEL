// GUIDE V2 C3 look: skip the forced steps, shots of the pinned button and the open card. Usage: node e2e/tools/g2c3.mjs <port> <outdir>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5190';
const out = process.argv[3] ?? 'test-results/g2';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: name === 'phone' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
  await page.waitForTimeout(2500);
  const click = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) await l.dispatchEvent('click'); await page.waitForTimeout(600); };
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  await click('button:has-text("Next: your room")');
  await click('button:has-text("Open my tavern")');
  await page.waitForTimeout(3500);
  const st = () => page.evaluate(() => { const g = document.querySelector('#ui .g2'); return g && { cls: g.className, dot: !g.querySelector('.g2-dot').hidden, pct: g.querySelector('.g2-pct').textContent, w: g.offsetWidth }; });
  console.log(name, 'forced', JSON.stringify(await st()));
  await click('#ui .g2-btn');
  for (let i = 0; i < 4; i++) {
    await page.locator('#ui .g2-skip').dispatchEvent('pointerdown');
    await page.locator('#ui .g2-skip').dispatchEvent('pointerup');
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(800);
  console.log(name, 'after skipAll', JSON.stringify(await st()));
  await page.screenshot({ path: `${out}/c3-${name}-pinned.png` });
  await click('#ui .g2-btn');
  console.log(name, 'opened', JSON.stringify(await st()));
  await page.screenshot({ path: `${out}/c3-${name}-open.png` });
  await click('#ui .g2-step.now');
  console.log(name, 'picked', JSON.stringify(await st()));
  await page.screenshot({ path: `${out}/c3-${name}-picked.png` });
  console.log(name, 'errors', errors);
  await ctx.close();
}
await browser.close();
