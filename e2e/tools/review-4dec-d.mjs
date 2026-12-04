// REVIEW 4 DEC, part D: the letter, crypt run, mine run (the confirm's Enter button sits UNDER the letter chip at 412 px: clicked by event), PC panel.
import { boot, buttons, launch, snap } from './review-4dec-lib.mjs';
const only = process.argv[2] ?? '';
const b = await launch();
const yes = async (page) => page.evaluate(() => { const y = [...document.querySelectorAll('#ui button')].find((x) => x.offsetParent && /^(Enter|Go)/.test(x.textContent.trim())); y?.click(); return y?.textContent ?? null; });
const go = async (name, fn, opts = {}) => {
  if (only && only !== name) return;
  const { page, errors, ctx } = await boot(b, opts);
  try { await fn(page); } catch (e) { console.log(name, 'FAILED', String(e).slice(0, 300)); }
  console.log(name, 'errors', errors.slice(0, 3).join(' | ').slice(0, 300));
  await ctx.close();
};
await go('crypt', async (page) => {
  await page.evaluate(() => void window.__ph3d.crypt.askEnter());
  await page.waitForTimeout(900);
  console.log('yes', await yes(page));
  await snap(page, '34-crypt-run', 7000);
  console.log('crypt', await page.evaluate(() => window.__ph3d.crypt.active), JSON.stringify(await buttons(page)));
  // walk a little: hold right on the keyboard has no effect on touch; use the stick zone drag
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: 700 }] });
  await page.waitForTimeout(100);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 140, y: 670 }] });
  await snap(page, '34b-crypt-stick', 2500);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});
await go('mine', async (page) => {
  await page.evaluate(() => { window.__ph3d.api.state.player.level = 3; void window.__ph3d.mine.askEnter(); });
  await page.waitForTimeout(900);
  console.log('yes', await yes(page));
  await snap(page, '35-mine-run', 7000);
  console.log('mine', await page.evaluate(() => window.__ph3d.mine.active), JSON.stringify(await buttons(page)));
});
await go('letter', async (page) => {
  const l = page.locator('#ui button:visible, #ui [role="button"]:visible').filter({ hasText: /letter/i }).first();
  console.log('letter chip', await l.count());
  await page.evaluate(() => { const e = [...document.querySelectorAll('#ui *')].find((x) => x.offsetParent && /A letter!/.test(x.textContent) && x.children.length < 4); (e?.closest('button') ?? e)?.click(); });
  await snap(page, '40-letter-open', 1500);
});
await go('pc', async (page) => {
  await page.locator('#ui button[aria-label="Catalog"], #ui button[title="Catalog"]').first().click({ timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(900);
  await page.keyboard.press('Escape');
  await page.locator('#ui .gm3d-btn').first().click({ timeout: 4000 }).catch(() => {});
  await snap(page, '02c-tavern-orders-pc', 600);
}, { pc: true });
await b.close();
