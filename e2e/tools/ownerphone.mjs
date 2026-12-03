// OWNER PHONE 2 DEC (ui): screenshots of the owner's phone problems at 412x915 and 360x780 on a build served at :4191:
// Book panel, emote wheel vs the rotate cluster, the folded guide button, the realm buttons. node e2e/tools/ownerphone.mjs [only]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const OUT = 'r3d9-shots';
mkdirSync(OUT, { recursive: true });
const only = process.argv[2] ?? '';
const VPS = { o: [412, 915], p: [360, 780] };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] });
const box = (page, sel) =>
  page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().width > 0).map((e) => {
    const b = e.getBoundingClientRect();
    return [e.getAttribute('class')?.slice(0, 30), Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)];
  }), sel);
for (const [name, [w, h]] of Object.entries(VPS)) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto('http://localhost:4191/three.html?notitle&e2e');
  await page.waitForTimeout(3000);
  const nm = page.locator('input[type="text"], input:not([type])').first();
  if (await nm.count()) await nm.fill('Tess');
  for (const sel of ['button:has-text("Next: your room")', 'button:has-text("Open my tavern")']) {
    const l = page.locator(sel).first();
    if (await l.count()) await l.click();
    await page.waitForTimeout(800);
  }
  await page.waitForTimeout(3500);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/op-${name}-base.png` });
  console.log(name, 'guide', JSON.stringify(await box(page, '#ui .g2, #ui .g2 > *')));
  if (!only || only === 'book') {
    await page.locator('#ui .gm3d-btn').first().click();
    await page.waitForTimeout(300);
    const tile = page.locator('#ui .gm3d-tile[aria-label^="Book"]').first();
    if (await tile.count()) {
      await tile.click();
      await page.waitForTimeout(600);
      // The Enemies tab (owner shot): the last tab.
      const tabs = page.locator('#ui .panel:not([hidden]) .tab, #ui .panel-tabs button, #ui .book-tab');
      console.log(name, 'book tabs', await tabs.count());
      await page.screenshot({ path: `${OUT}/op-${name}-book.png` });
      console.log(name, 'book', JSON.stringify(await box(page, '#ui .panel:not([hidden]), #ui .panel:not([hidden]) .panel-body')), 'tags vis', await page.evaluate(() => [...document.querySelectorAll('#ui .service-tags, #ui .regular-tags')].map((e) => getComputedStyle(e).visibility)));
      console.log(name, 'book scroll', await page.evaluate(() => [...document.querySelectorAll('#ui .panel:not([hidden]) *')].filter((e) => e.scrollHeight > e.clientHeight + 2 && e.clientHeight > 40).map((e) => `${e.className.slice(0, 30)} ${e.clientHeight}/${e.scrollHeight} ${getComputedStyle(e).overflowY}`)));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
    }
  }
  if (!only || only === 'emote') {
    // HUD CUT: the wheel opens from the Menu tile "Emotes".
    await page.locator('#ui .gm3d-btn').first().click();
    await page.waitForTimeout(300);
    const em = page.locator('#ui .gm3d-tile[aria-label^="Emotes"]').first();
    console.log(name, 'emote tile', await em.count());
    if (await em.count()) {
      await em.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/op-${name}-emote.png` });
      console.log(name, 'emote', JSON.stringify(await box(page, '#ui .em3d-wheel, #ui .em3d-wheel > *, #ui .rot3d-btn')));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }
  }
  if (!only || only === 'fish') {
    // The reel (shown by hand in its tallest phase) and a toast: no overlap with each other or the corner stack.
    const r = await page.evaluate(() => {
      const bar = document.querySelector('#ui .fish-bar');
      const toast = document.querySelector('#ui .toast');
      if (!bar || !toast) return null;
      bar.hidden = false;
      bar.dataset.phase = 'reel';
      toast.hidden = false;
      const t = toast.querySelector('.toast-text') ?? toast;
      t.textContent = 'Too early! Wait until the bobber goes under.';
      const b = (e) => {
        const q = e.getBoundingClientRect();
        return [Math.round(q.left), Math.round(q.top), Math.round(q.right), Math.round(q.bottom)];
      };
      return { bar: b(bar), toast: b(toast), col: b(document.querySelector('#ui .hud3d-col')) };
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/op-${name}-fish.png` });
    console.log(name, 'fish', JSON.stringify(r));
    await page.evaluate(() => {
      document.querySelector('#ui .fish-bar').hidden = true;
      document.querySelector('#ui .toast').hidden = true;
    });
  }
  if (!only || only === 'guide') {
    await page.evaluate(() => {
      const g = document.querySelector('#ui .g2');
      g?.classList.remove('forced', 'open');
      g?.classList.add('pinned');
    });
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${OUT}/op-${name}-guide-pinned.png`, clip: { x: 0, y: 40, width: 120, height: 80 } });
  }
  if (!only || only === 'realm') {
    await page.evaluate(() => window.__ph3d.realm.askEnter?.());
    await page.waitForTimeout(600);
    const yes = page.locator('button:visible').filter({ hasText: /^(Go|Go in|Yes|Enter)/ }).first();
    if (await yes.count()) await yes.click({ timeout: 3000 }).catch(() => {});
    if (!(await page.evaluate(() => window.__ph3d.realm.active))) await page.evaluate(() => window.__ph3d.realm.enter());
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${OUT}/op-${name}-realm.png` });
    console.log(name, 'realm', await page.evaluate(() => window.__ph3d.realm.active), JSON.stringify(await box(page, 'body.in-realm3d #ui button')));
  }
  console.log(name, 'errors', errors.length, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
