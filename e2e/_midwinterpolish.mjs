// MIDWINTER LIGHTS polish look: ?season=midwinter, tavern (table candles, guests, lantern string on the wall), realm (falling snow).
// Usage: PW_CHROME=<chrome> node e2e/_midwinterpolish.mjs <port> <outdir>   (dev server: npx vite --port <port> in client/)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5190';
const out = process.argv[3] ?? 'test-results/midwinter';
const url = `http://localhost:${port}/three.html?notitle&e2e&season=midwinter`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = 0;
const check = (name, ok, extra = '') => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`);
  if (!ok) failed++;
};
for (const [name, w, h] of [['p412', 412, 915], ['p360', 360, 780]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('ph3d:effects', 'full'));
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
  await page.waitForTimeout(3500);
  // Put a lantern string on the tavern's back wall (a gift through the debug API when it exists) and let guests in.
  const info = await page.evaluate(async () => {
    const ph = window.__ph3d;
    return { keys: Object.keys(ph), candle: ph.scene?.getObjectByName?.('midwinter-table-candles')?.children.length ?? null };
  });
  console.log(name, JSON.stringify(info));
  await page.screenshot({ path: `${out}/${name}-tavern.png` });
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('.hud3d-col button[title^="Worlds"]')?.click());
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${name}-worlds.png` });
  await page.getByText('Build and dig your own land').first().dispatchEvent('click', {}, { timeout: 5000 });
  await page.waitForTimeout(3500);
  const snow = await page.evaluate(() => {
    const r = window.__ph3d.realm;
    return { active: r.active, season: r.e2e.season() };
  });
  check(`${name} realm active`, snow.active);
  check(`${name} flakes on`, snow.season.flakes, JSON.stringify(snow.season.snow));
  await page.screenshot({ path: `${out}/${name}-realm.png` });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${name}-realm2.png` });
  check(`${name} 0 console errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
