// M-E gear moments shot (19 Dec b): enter the cave mine wearing all three pieces (run.player.mineWear set), put an armed cave-in
// under the avatar, shoot the boots' crack line and then the coat's knock line. npx tsx e2e/_minegear19b.mts <port> <outdir>
import { chromium } from 'playwright';

const [port = '5471', out = '.'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
const errors: string[] = [];
for (const [w, h] of [
  [412, 915],
  [360, 780],
] as const) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('pb_debug_cave_mine', '1');
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${port}/three.html?notitle&e2e&stage=0`, { timeout: 240000, waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click().catch(() => {});
    await page.waitForTimeout(900);
  }
  await page.waitForFunction(() => !!(window as any).__ph3d, null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const w = window as any;
    w.__ph3d.api.state.player.level = 3;
    void w.__ph3d.mine.askEnter();
  });
  await page.waitForTimeout(1000);
  await page.locator('.confirm-yes').first().dispatchEvent('click').catch(() => {});
  await page.waitForTimeout(4000);
  const ok = await page.evaluate(() => {
    const run = (window as any).__ph3d.api.state.run;
    if (!run?.dig?.cave) return false;
    run.player.hp = run.player.maxHp = 999;
    run.player.mineWear = { glintPlus: 1, hazardLess: 1, tellMs: 300 };
    run.enemies = [];
    const c = Math.floor(run.player.x / 32);
    const r = Math.floor(run.player.y / 32);
    run.dig.hazards.push({ c, r, kind: 'cavein', state: 'armed', crackMs: 0 });
    return true;
  });
  console.log(w, 'mine', ok);
  if (!ok) {
    await ctx.close();
    continue;
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/gear-crack-${w}.png` });
  const toasts1 = await page.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map((e) => e.textContent).filter(Boolean));
  await page.waitForTimeout(2400);
  await page.screenshot({ path: `${out}/gear-knock-${w}.png` });
  const toasts2 = await page.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map((e) => e.textContent).filter(Boolean));
  const hp = await page.evaluate(() => (window as any).__ph3d.api.state.run?.player.hp);
  console.log(w, 'toasts', JSON.stringify(toasts1), JSON.stringify(toasts2), 'hp', hp);
  await ctx.close();
}
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
