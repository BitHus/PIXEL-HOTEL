// TESTER 2 DEC LATE part F: why is the avatar off screen? Samples the avatar's screen x at the start, then skips the first-steps guide
// and repeats a stick walk and a door trip (?world=one) to separate first-view framing from the guide peek.
import { launch, newPlayer, hudDump, touch, VIEWS, log } from './_t2dec_lib.mjs';
const browser = await launch();
for (const [key, w, h] of VIEWS) {
  const { ctx, page, shot } = await newPlayer(browser, key + 'f', w, h, '?e2e&world=one');
  const screen = () => page.evaluate(() => { const p = window.__ph3d.me.c.root.position; const a = window.__ph3d.rig.toScreen(p.clone().setY(p.y + 0.6)); return [Math.round(a.x), Math.round(a.y), 'pos', Math.round(window.__ph3d.me.c.pos.x), Math.round(window.__ph3d.me.c.pos.y)].join(' '); });
  const stick = async (dx, dy, ms) => { const o = { x: 100, y: h - 220 }; await touch(page, [o, { x: o.x + dx, y: o.y + dy }], { steps: 4, holdMs: ms }); };
  const trip = async (tag) => {
    await page.evaluate(() => void window.__ph3d.places.useDoor('tavern_to_garden'));
    await page.waitForTimeout(2000);
    await page.evaluate(() => void window.__ph3d.places.backToTavern());
    await page.waitForTimeout(150);
    const early = await screen();
    await page.waitForTimeout(2500);
    console.log(key, tag, 'door return: early', early, '| settled', await screen());
    await shot(`${tag}-return`);
  };
  console.log(key, 'guide ON start', await screen());
  await stick(0, -55, 700); await page.waitForTimeout(1500);
  console.log(key, 'guide ON after stick up', await screen()); await shot('70-guideon-stick');
  await trip('71-guideon');
  // skip the guide through its own buttons
  await page.locator('#ui .g2-btn').first().tap();
  await page.waitForTimeout(700);
  await shot('72-guide-card');
  const btns = await page.evaluate(() => [...document.querySelectorAll('#ui button')].filter((b) => b.getBoundingClientRect().width > 0 && /skip|hide|stop|off/i.test(b.textContent + b.title)).map((b) => b.textContent.trim() + '|' + b.className));
  console.log(key, 'guide buttons', JSON.stringify(btns));
  for (let i = 0; i < 20; i++) {
    const s = page.locator('#ui button:visible').filter({ hasText: /^skip( all| guide| the guide)?$/i }).first();
    if (!(await s.count())) break;
    await s.tap(); await page.waitForTimeout(400);
    const yes = page.locator('#ui button:visible').filter({ hasText: /^(yes|skip all|ok)/i }).first();
    if (await yes.count()) { await yes.tap(); await page.waitForTimeout(300); }
  }
  await shot('73-after-skip');
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  await stick(-55, 0, 700); await page.waitForTimeout(1500);
  console.log(key, 'guide OFF? after stick left', await screen());
  await stick(55, 0, 900); await page.waitForTimeout(1500);
  console.log(key, 'guide OFF? after stick right', await screen()); await shot('74-skip-stick');
  await trip('75-guideoff');
  await ctx.close();
}
await browser.close();
console.log('LOG\n' + [...new Set(log)].join('\n'));
