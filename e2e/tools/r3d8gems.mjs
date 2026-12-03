// GEM STACKS + MAGNET (coder, 2 Dec): phone shots (360x780) of denomination gems in the crypt (a "boss" pile of 620 = 500 + 100 + 4 x 5,
// and a chest-size 137) lying beyond the pull radius, then inside it (flying in), then gone (bag total checked); MODE=mine the same in the
// dig mine. Usage: node e2e/tools/r3d8gems.mjs <port> <outdir>   (dev server: npm run dev -w client -- --port <port>; chromium from PW_CHROME)
import { chromium } from 'playwright';

const port = process.argv[2] ?? '5391';
const out = process.argv[3] ?? 'r3d8-shots';
const url = `http://localhost:${port}/three.html?notitle&e2e`;

const browser = await chromium.launch({ ...(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {}), args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const place of ['crypt', 'mine']) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(url);
  await page.waitForTimeout(2500);
  const S = (n) => page.screenshot({ path: `${out}/${place}-${n}.png` });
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
  if (place === 'mine') await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
  else await page.evaluate(() => { void window.__ph3d.crypt.askEnter(); });
  await page.waitForTimeout(800);
  await click('.confirm-yes');
  await page.waitForTimeout(2500);
  // Two piles beyond the pull radius (lying, bobbing): the boss-size and the chest-size split, to the right of the avatar.
  const before = await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    const p = run.player;
    p.hp = p.maxHp = 999;
    run.enemies.length = 0;
    const boss = [500, 100, 5, 5, 5, 5];
    const chest = [100, 25, 5, 5, 1, 1];
    const at = (i, n, cx, cy) => ({ x: cx + Math.cos((i / n) * 6.28) * 10, y: cy + Math.sin((i / n) * 6.28) * 10 });
    let id = 9000;
    for (const [list, dx, dy] of [[boss, 150, -20], [chest, 150, 40]]) {
      list.forEach((qty, i) => run.pickups.push({ id: id++, ...at(i, list.length, p.x + dx, p.y + dy), qty, bornMs: run.timeMs }));
    }
    return { gems: run.bag.gems, piles: run.pickups.length };
  });
  // Close-up first: the same piles held near the avatar (pickup delay pushed far ahead), to see the five looks side by side.
  await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    const p = run.player;
    window.__r3d8 = run.pickups.filter((g) => g.id >= 9000).map((g) => ({ id: g.id, x: g.x, y: g.y }));
    for (const g of run.pickups) if (g.id >= 9000) {
      g.x = p.x + (g.x - p.x) * 0.38;
      g.y = p.y + (g.y - p.y) * 0.9 + 34;
      g.bornMs = run.timeMs + 1e9;
    }
  });
  await page.waitForTimeout(700);
  await S('0-closeup');
  await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    for (const s of window.__r3d8) {
      const g = run.pickups.find((x) => x.id === s.id);
      if (g) Object.assign(g, { x: s.x, y: s.y, bornMs: run.timeMs });
    }
  });
  await page.waitForTimeout(600);
  await S('1-lying');
  // Pull them inside the radius: they fly in on the magnet (start slow, arc, speed up, shrink, pop).
  await page.evaluate(() => {
    const run = window.__ph3d.api.state.run;
    const p = run.player;
    for (const g of run.pickups) if (g.id >= 9000) g.x = p.x + (g.x - p.x) * 0.55;
  });
  await page.waitForTimeout(120);
  await S('2-flying');
  await page.waitForTimeout(250);
  await S('3-arriving');
  await page.waitForTimeout(1500);
  await S('4-collected');
  const after = await page.evaluate(() => ({ gems: window.__ph3d.api.state.run.bag.gems, piles: window.__ph3d.api.state.run.pickups.filter((g) => g.id >= 9000).length }));
  console.log(place, JSON.stringify({ before, after, gained: after.gems - before.gems, expect: 620 + 137, errors: errors.slice(0, 5) }));
  await ctx.close();
}
await browser.close();
