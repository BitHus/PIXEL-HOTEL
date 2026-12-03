// TESTER 2 DEC LATE part B: first view (avatar on screen?), serve one guest end to end by real taps, panels, bag, chat bar.
import { launch, newPlayer, hudDump, touch, VIEWS, log } from './_t2dec_lib.mjs';
const browser = await launch();
const only = process.argv[2];
for (const [key, w, h] of VIEWS.filter((v) => !only || v[0] === only)) {
  const { ctx, page, shot } = await newPlayer(browser, key, w, h);
  const where = () => page.evaluate(() => { const p = window.__ph3d.me.c.root.position; const a = window.__ph3d.rig.toScreen(p.clone()); const up = window.__ph3d.rig.toScreen(p.clone().setY(p.y + 1.2)); return { feet: [Math.round(a.x), Math.round(a.y)], head: [Math.round(up.x), Math.round(up.y)], room: window.__ph3d.me.c.pos }; });
  console.log(key, 'avatar first view', JSON.stringify(await where()));
  await page.waitForTimeout(6000);
  console.log(key, 'avatar after 6 s', JSON.stringify(await where()));
  await shot('20-first-6s');
  // wait for an order chip
  const chipSel = '#ui .orders-strip > *';
  await page.locator(chipSel).first().waitFor({ timeout: 90000 }).catch(() => console.log(key, 'no order in 90 s'));
  await page.waitForTimeout(500);
  await shot('21-order');
  const tavern = () => page.evaluate(() => { const v = window.__ph3d.tavern.store.view; return { guests: v.guests.map((g) => ({ id: g.id, phase: g.phase, order: g.order && (g.order.item ?? g.order.itemId), riddle: !!g.order?.riddle, stage: g.order?.stage })), tray: v.tray.length, q: v.serveQueue.length, gems: document.querySelector('#ui .hud3d-gems')?.textContent }; });
  console.log(key, 'tavern', JSON.stringify(await tavern()));
  console.log(key, 'strip', (await hudDump(page)).join('\n '));
  console.log(key, await page.evaluate(() => document.querySelector('#ui .orders-strip')?.outerHTML.slice(0, 700)));
  const chip = page.locator('#ui .orders-strip button, #ui .orders-strip > *').first();
  if (await chip.count()) {
    const t0 = Date.now();
    await chip.tap();
    await page.waitForTimeout(2500);
    await shot('22-after-chip');
    console.log(key, 'after chip', JSON.stringify(await tavern()), 'pourWaiting', await page.evaluate(() => window.__ph3d.tavern.pour.waiting));
    for (let i = 0; i < 20 && !(await page.evaluate(() => window.__ph3d.tavern.pour.waiting)); i++) await page.waitForTimeout(500);
    console.log(key, 'pour ready after ms', Date.now() - t0);
    await shot('23-pourready');
    // press and hold on free room space
    const x = w * 0.45, y = h * 0.5;
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    await page.waitForTimeout(550);
    await shot('24-pouring');
    await page.waitForTimeout(450);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(900);
    await shot('25-poured');
    console.log(key, 'poured', JSON.stringify(await tavern()));
    await chip.tap().catch(() => {});
    await page.waitForTimeout(3500);
    await shot('26-delivered');
    console.log(key, 'delivered', JSON.stringify(await tavern()));
    await page.waitForTimeout(42000);
    await shot('27-paid');
    console.log(key, 'paid', JSON.stringify(await tavern()), JSON.stringify(await where()));
  }
  console.log(key, 'drops', await page.evaluate(async () => JSON.stringify((await window.__ph3d.api.getRoom?.())?.drops ?? null)));
  await ctx.close();
}
await browser.close();
console.log('LOG\n' + [...new Set(log)].join('\n'));
