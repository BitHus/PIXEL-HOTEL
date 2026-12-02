// W2 tavern front headless check (temp). Usage: node e2e/_r3d7.mjs <port>
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5217';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h, touch] of [['p', 360, 780, true], ['d', 1280, 800, false]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&world=one`);
  await page.waitForTimeout(2500);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.dispatchEvent('click');
    await page.waitForTimeout(700);
  }
  await page.waitForTimeout(3000);
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(3000);
  const r = await page.evaluate(async () => {
    const rl = window.__ph3d.realm;
    const f = rl.e2e.front;
    await new Promise((r) => setTimeout(r, 600));
    const on = rl.stats();
    if (f) f.visible = false;
    await new Promise((r) => setTimeout(r, 600));
    const off = rl.stats();
    if (f) f.visible = true;
    await new Promise((r) => setTimeout(r, 300));
    return { active: rl.active, front: !!f, cell: rl.e2e.cell, feet: rl.e2e.feet, portal: rl.e2e.portal, on: on.calls, off: off.calls };
  });
  console.log(name, JSON.stringify(r), 'errors', errors.length, errors.slice(0, 3).join(' | '));
  await page.screenshot({ path: `r3d7-shots/${name}-front.png` });
  await ctx.close();
}
await browser.close();
