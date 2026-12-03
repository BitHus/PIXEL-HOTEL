// TESTER 2 DEC LATE part I: sample the realm avatar every 100 ms during single stick pulses from the arrival spot (jump / teleport check).
import { launch, newPlayer, touch, VIEWS, log } from './_t2dec_lib.mjs';
const browser = await launch();
for (const [key, w, h] of VIEWS) {
  const { ctx, page, shot } = await newPlayer(browser, key + 'i', w, h, '?e2e&world=one');
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(4000);
  for (let i = 0; i < 4; i++) {
    if (!(await page.evaluate(() => window.__ph3d.realm.active))) { await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden')); await page.waitForTimeout(3000); }
    const a = await page.evaluate(() => JSON.stringify(window.__ph3d.realm.e2e.feet));
    const o = { x: 100, y: h - 220 };
    const [n, dx, dy] = [['right', 60, 0], ['up', 0, -60], ['right', 60, 0], ['down', 0, 60]][i];
    await touch(page, [o, { x: o.x + dx, y: o.y + dy }], { steps: 3, holdMs: 250 });
    await page.waitForTimeout(1200);
    console.log(key, 'arrive', a, 'stick', n, '0.3 s -> realm still active', await page.evaluate(() => window.__ph3d.realm.active), await page.evaluate(() => JSON.stringify(window.__ph3d.realm.e2e.feet)));
    await page.evaluate(() => window.__ph3d.realm.active && window.__ph3d.places.backToTavern());
    await page.waitForTimeout(1500);
  }
  await ctx.close();
}
await browser.close();
console.log('LOG\n' + [...new Set(log)].join('\n'));
