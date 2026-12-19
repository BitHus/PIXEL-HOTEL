// 19 DEC C seam words shot: enter the cave mine, make the next depth today's iron seam, go deeper (arrival line), then leave
// (the card's 'Tomorrow: ...' line). npx tsx e2e/_seam19c.mts <port> <outdir>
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
    run.enemies = [];
    run.seam = { day: 0, depth: run.floor + 1, kind: 'iron' };
    run.status = 'exit_choice';
    return true;
  });
  console.log(w, 'mine', ok);
  if (!ok) {
    await ctx.close();
    continue;
  }
  await page.waitForTimeout(800);
  await page.locator('.run-deeper').first().dispatchEvent('click').catch(() => console.log('no deeper button'));
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${out}/seam-arrive-${w}.png` });
  const toasts = await page.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map((e) => e.textContent).filter(Boolean));
  console.log(w, 'arrive toasts', JSON.stringify(toasts));
  await page.evaluate(() => {
    const run = (window as any).__ph3d.api.state.run;
    run.status = 'exit_choice';
  });
  await page.waitForTimeout(800);
  await page.locator('.confirm-yes').first().dispatchEvent('click').catch(() => console.log('no leave button'));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/seam-result-${w}.png` });
  const card = await page.evaluate(() => [...document.querySelectorAll('.ui-panel, [class*="result"]')].map((e) => e.textContent).filter(Boolean).slice(0, 3));
  console.log(w, 'card', JSON.stringify(card).slice(0, 900));
  await ctx.close();
}
console.log('errors', errors.length, errors.slice(0, 3));
await browser.close();
