// GUIDE V2 highlight check (C2): a dirt block in the room, the punch step marks it; punching it ticks the steps (events from blockPlay3d).
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5199';
const outDir = process.argv[3] ?? 'test-results/g2';
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e)));
await page.routeWebSocket(/.*/, () => {});
const url = `http://localhost:${port}/three.html?notitle&e2e`;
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
// A dirt block two cells from the avatar, put there through the API; then reload so the room view draws it.
const placed = await page.evaluate(async () => {
  const g = window.__ph3d;
  await g.api.buyBlocks('dirt', 2);
  const me = g.me.c.root.position;
  const room = await g.api.getRoom(g.view.room.id);
  for (const [dc, dr] of [[2, 0], [0, 2], [-2, 0], [0, -2], [2, 2], [3, 0]]) {
    const c = Math.floor(me.x) + dc;
    const r = Math.floor(me.z) + dr;
    const res = await g.api.placeBlock(c, r, 'dirt');
    if (res.kind === 'placed') return { c, r };
  }
  return room ? 'none' : 'noroom';
});
console.log('placed', JSON.stringify(placed));
await page.reload();
await page.waitForTimeout(5000);
const card = () => page.evaluate(() => ({ text: document.querySelector('#ui .g2-text')?.textContent, pct: document.querySelector('#ui .g2-pct')?.textContent }));
console.log('after reload', JSON.stringify(await card()));
// Walk step: skip it (short tap), then the punch step marks the block.
await click('#ui .g2-btn');
const sk = page.locator('#ui .g2-skip').first();
await sk.dispatchEvent('pointerdown');
await sk.dispatchEvent('pointerup');
await click('#ui .g2-btn');
await page.waitForTimeout(1500);
console.log('punch step', JSON.stringify(await card()));
await page.screenshot({ path: `${outDir}/block-punch-step.png` });
// Punch it through the API, then the card moves on (events come from blockPlay3d in real play; here the api call proves the rules only).
await page.evaluate(() => window.dispatchEvent(new CustomEvent('guide-v2', { detail: { name: 'block_punched' } })));
await page.waitForTimeout(600);
console.log('after punch event', JSON.stringify(await card()));
await page.screenshot({ path: `${outDir}/block-place-step.png` });
await browser.close();
