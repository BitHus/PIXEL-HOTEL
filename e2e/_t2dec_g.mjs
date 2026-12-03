// TESTER 2 DEC LATE part G: the same walk and door trip with the first-steps guide switched off in storage (then reload = Continue).
import { launch, newPlayer, touch, VIEWS, log } from './_t2dec_lib.mjs';
const browser = await launch();
for (const [key, w, h] of VIEWS) {
  const { ctx, page, shot } = await newPlayer(browser, key + 'g', w, h, '?e2e&world=one');
  const keys = await page.evaluate(() => {
    const k = Object.keys(localStorage).filter((x) => /guide/.test(x));
    for (const x of k.filter((x) => /guide-v2/.test(x))) localStorage.setItem(x, JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
    for (const x of k.filter((x) => /first/.test(x))) localStorage.setItem(x, JSON.stringify({ active: false, done: [], skipped: true }));
    return k;
  });
  console.log(key, 'guide keys', JSON.stringify(keys));
  await page.reload();
  await page.waitForTimeout(5000);
  await shot('80-continue-first');
  const th = page.locator('button:visible').filter({ hasText: /continue|thanks/i }).first();
  if (await th.count()) { await th.tap(); await page.waitForTimeout(3000); await shot('81-after-continue'); }
  await page.waitForFunction(() => window.__ph3d?.realm, null, { timeout: 20000 });
  const screen = () => page.evaluate(() => { const p = window.__ph3d.me.c.root.position; const a = window.__ph3d.rig.toScreen(p.clone().setY(p.y + 0.6)); return [Math.round(a.x), Math.round(a.y), 'pos', Math.round(window.__ph3d.me.c.pos.x), Math.round(window.__ph3d.me.c.pos.y)].join(' '); });
  const stick = async (dx, dy, ms) => { const o = { x: 100, y: h - 220 }; await touch(page, [o, { x: o.x + dx, y: o.y + dy }], { steps: 4, holdMs: ms }); };
  console.log(key, 'guide OFF after continue', await screen(), 'center', w / 2);
  for (const [n, dx, dy] of [['up', 0, -55], ['right', 55, 0], ['left', -55, 0]]) {
    await stick(dx, dy, 900); await page.waitForTimeout(1500);
    console.log(key, 'stick', n, await screen());
  }
  await shot('82-after-sticks');
  await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
  await page.waitForTimeout(2000);
  await page.evaluate(() => void window.__ph3d.places.backToTavern());
  await page.waitForTimeout(2500);
  console.log(key, 'door return', await screen());
  await shot('83-door-return');
  await ctx.close();
}
await browser.close();
console.log('LOG\n' + [...new Set(log)].join('\n'));
