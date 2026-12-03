// TESTER 2 DEC LATE part C: right column panels, menu, inventory drawer (swipe up / down), chat bar (?chat).
import { launch, newPlayer, hudDump, touch, VIEWS, log } from './_t2dec_lib.mjs';
const browser = await launch();
for (const [key, w, h] of VIEWS) {
  const { ctx, page, shot } = await newPlayer(browser, key, w, h);
  const close = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(700); };
  for (const [name, sel] of [['menu', 'Menu (M)'], ['worlds', 'Worlds'], ['catalog', 'Catalog'], ['build', 'Build (B)'], ['bag', 'Bag (I)']]) {
    const l = page.locator(`#ui .icon-btn[aria-label^="${sel}"], #ui .icon-btn[title^="${sel}"]`).first();
    if (!(await l.count())) { console.log(key, 'missing', sel); continue; }
    await l.tap({ timeout: 4000 }).catch((e) => console.log(key, 'tap fail', name, String(e).split('\n').slice(0, 5).join(' / ')));
    await page.waitForTimeout(1200);
    await shot(`30-${name}`);
    if (name === 'build') {
      console.log(key, 'build HUD\n ' + (await hudDump(page)).join('\n '));
      await l.tap({ timeout: 3000 }).catch(() => close());
      await page.waitForTimeout(600);
    } else await close();
  }
  await shot('31-closed-all');
  console.log(key, 'after closing HUD\n ' + (await hudDump(page)).join('\n '));
  const g = await page.locator('#ui .inv3d-handle').first().boundingBox();
  if (g) {
    const p = { x: g.x + g.width / 2, y: g.y + g.height / 2 };
    await touch(page, [p, { x: p.x, y: p.y - h * 0.4 }]);
    await page.waitForTimeout(900);
    await shot('32-inv-open');
    console.log(key, 'inv open', await page.evaluate(() => window.__ph3d.invDrawer.isOpen));
    const g2 = await page.locator('#ui .inv3d-handle').first().boundingBox();
    console.log(key, 'handle open at', JSON.stringify(g2));
    if (g2) {
      const q = { x: g2.x + g2.width / 2, y: g2.y + g2.height / 2 };
      await touch(page, [q, { x: q.x, y: Math.min(h - 2, q.y + h * 0.4) }]);
      await page.waitForTimeout(800);
      console.log(key, 'inv open after swipe down', await page.evaluate(() => window.__ph3d.invDrawer.isOpen));
      await shot('33-inv-closed');
    }
  } else console.log(key, 'no inv handle');
  await ctx.close();

  const c = await newPlayer(browser, key + 'c', w, h, '?e2e&chat');
  await c.page.evaluate(() => window.__ph3d.chatBus.post({ kind: 'say', who: 'Mira', text: 'Hi! Nice tavern, can I sit near the warm fire for a while?' }));
  await c.page.waitForTimeout(600);
  await c.shot('40-chat-closed');
  const dump = async (t) => console.log(key, t, '\n ' + (await hudDump(c.page)).filter((s) => /ch3d|rot3d|g2|hud3d-info|gems|orders/.test(s)).join('\n '));
  await dump('chat closed');
  const hb = await c.page.locator('#ui .ch3d-handle, #ui .ch3d-grab').first().boundingBox().catch(() => null);
  console.log(key, 'chat handle', JSON.stringify(hb));
  if (hb) {
    const p = { x: hb.x + hb.width / 2, y: hb.y + hb.height / 2 };
    await touch(c.page, [p, { x: p.x, y: p.y + h * 0.4 }]);
    await c.page.waitForTimeout(900);
    console.log(key, 'chat open', await c.page.evaluate(() => window.__ph3d.chatDrawer.isOpen));
    await c.shot('41-chat-open');
    await dump('chat open');
    const inp = c.page.locator('#ui .ch3d input:visible, #ui .ch3d textarea:visible').first();
    if (await inp.count()) {
      await inp.tap(); await inp.fill('hello from the tester with a fairly long line of text to wrap over two'); await inp.press('Enter');
      await c.page.waitForTimeout(700); await c.shot('42-chat-sent');
    } else console.log(key, 'no chat input visible');
    const pull = await c.page.locator('#ui .ch3d-pull, #ui .ch3d-grab').first().boundingBox().catch(() => null);
    if (pull) {
      const q = { x: pull.x + pull.width / 2, y: pull.y + pull.height / 2 };
      await touch(c.page, [q, { x: q.x, y: Math.max(1, q.y - h * 0.4) }]);
      await c.page.waitForTimeout(800);
    }
    console.log(key, 'chat open after swipe up', await c.page.evaluate(() => window.__ph3d.chatDrawer.isOpen), JSON.stringify(pull));
    await c.shot('43-chat-closed');
    // tap open, then open catalog while chat open
    await c.page.locator('#ui .ch3d-handle, #ui .ch3d-grab').first().tap();
    await c.page.waitForTimeout(600);
    await c.page.locator('#ui .icon-btn[aria-label^="Catalog"], #ui .icon-btn[title^="Catalog"]').first().tap({ timeout: 3000 }).catch((e) => console.log(key, 'catalog under chat', String(e).split('\n')[0]));
    await c.page.waitForTimeout(900);
    console.log(key, 'chat after catalog', await c.page.evaluate(() => window.__ph3d.chatDrawer.isOpen));
    await c.shot('44-chat-then-catalog');
  }
  await c.ctx.close();
}
await browser.close();
console.log('LOG\n' + [...new Set(log)].join('\n'));
