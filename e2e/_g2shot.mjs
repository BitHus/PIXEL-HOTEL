// GUIDE V2 look (C2): fresh 3D game, shots of the forced steps at 360x780 and 1280x800.
// Usage: node e2e/_g2shot.mjs <port> <outdir> [tag]   (dev server: npm run dev -w client -- --port <port>)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5199';
const out = process.argv[3] ?? 'test-results/g2';
const tag = process.argv[4] ?? 'a';
const url = `http://localhost:${port}/three.html?notitle&e2e`;

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, w, h] of [['phone', 360, 780], ['desk', 1280, 800]].filter(([n]) => !process.env.ONLY || process.env.ONLY === n)) {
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
  await page.waitForTimeout(4000);
  const S = (n) => page.screenshot({ path: `${out}/${tag}-${name}-${n}.png` });
  const card = () => page.evaluate(() => {
    const g = document.querySelector('#ui .g2');
    return g ? { text: g.querySelector('.g2-text')?.textContent, pct: g.querySelector('.g2-pct')?.textContent, dot: !g.querySelector('.g2-dot').hidden, hidden: g.hidden, open: g.classList.contains('open') } : null;
  });
  console.log(name, 'start', JSON.stringify(await card()));
  await S('01-step1-walk');
  await click('#ui .g2-btn');
  await S('02-card-open');
  console.log(name, 'open', JSON.stringify(await card()));
  await click('#ui .g2-btn');
  // Walk: tap the floor (a real tap on the canvas).
  const tap = async (x, y) => (name === 'phone' ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  await tap(w * 0.5, h * 0.55);
  await page.waitForTimeout(1500);
  console.log(name, 'after walk', JSON.stringify(await card()));
  await S('03-step2-punch');
  // Skip one step with a short tap.
  await click('#ui .g2-btn');
  await click('#ui .g2-skip');
  console.log(name, 'after skip one', JSON.stringify(await card()));
  await S('04-after-skip-one');
  // Hold Skip 800 ms: all forced steps.
  const sk = page.locator('#ui .g2-skip').first();
  if (await sk.isVisible()) {
    await sk.dispatchEvent('pointerdown');
    await page.waitForTimeout(900);
    await sk.dispatchEvent('pointerup');
    await page.waitForTimeout(800);
  }
  console.log(name, 'after skip all', JSON.stringify(await card()));
  await S('05-free-phase');
  console.log(name, 'gems/seeds', JSON.stringify(await page.evaluate(async () => { const g = window.__ph3d; const p = g?.api ? await g.api.getPlayer() : null; return p ? { gems: p.wallet.gems, mats: p.materials } : null; })));
  console.log(name, 'errors', JSON.stringify(errors.slice(0, 5)));
  await ctx.close();
}
await browser.close();
