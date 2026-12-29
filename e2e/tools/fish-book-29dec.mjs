// DEV: the Fish Book at 360 x 780 and 1280 x 800: a page with gaps, a caught fish turned, one not caught yet, and the moment of a full page.
// Usage: PORT=5947 OUT=<dir> node e2e/tools/fish-book-29dec.mjs   (dev server: npx vite --port 5947 in client/)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5947';
const OUT = process.env.OUT ?? 'test-results/fish-book';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const PAGE1 = ['mudfin', 'reed_minnow', 'pebble_perch', 'silver_dace', 'pond_loach'];
try {
  for (const size of [{ w: 360, h: 780, touch: true }, { w: 1280, h: 800, touch: false }]) {
    const page = await (await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, deviceScaleFactor: size.touch ? 2 : 1 })).newPage();
    page.on('pageerror', (e) => console.error('pageerror', e.message));
    page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
    await page.routeWebSocket(/.*/, () => {});
    await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`, { timeout: 120000 });
    const go = page.locator('button:has-text("Open my tavern")').first();
    await go.waitFor({ timeout: 120000 });
    const name = page.locator('input[type="text"], input:not([type])').first();
    if (await name.count()) await name.fill('Tess');
    await go.dispatchEvent('click');
    await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 });
    await page.waitForTimeout(3000);
    const shot = (n) => page.screenshot({ path: `${OUT}/${size.w}-${n}.png` });
    const press = async (sel, wait = 500) => {
      const l = page.locator(sel).first();
      if (size.touch) await l.tap(); else await l.click();
      await page.waitForTimeout(wait);
    };
    const give = (ids, ago) => page.evaluate(([ids, ago]) => {
      const { api } = window.__ph3d;
      const s = api.state, p = s.player, at = Date.now() - ago;
      const cm = { mudfin: 14, reed_minnow: 9, pebble_perch: 25, silver_dace: 17, pond_loach: 22, copper_trout: 41, lantern_carp: 47, moonscale_eel: 96, old_king_barbel: 171 };
      const seen = { ...p.seen }, rec = { ...p.fishRecords };
      for (const id of ids) { seen[id] = { count: 8, firstSeenAt: at }; rec[id] = { cm: cm[id], g: 0, at }; }
      api.state = { ...s, player: { ...p, seen, fishRecords: rec, bookOpenedAt: Date.now() - 60000 } };
    }, [ids, ago]);
    const open = async () => {
      await page.evaluate(() => [...document.querySelectorAll('#ui button')].find((b) => /^Book/.test(b.title || b.getAttribute('aria-label') || b.textContent.trim())).click());
      await page.waitForTimeout(700);
      await press('.book-panel .tab-btn[title="Fish"]', 100);
    };
    const drag = async (dx, dy) => {
      const b = await page.locator('.fish-canvas').boundingBox();
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      await page.mouse.move(x, y); await page.mouse.down();
      for (let i = 1; i <= 8; i++) { await page.mouse.move(x + dx * i / 8, y + dy * i / 8); await page.waitForTimeout(16); }
      await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(700);
    };
    await give([...PAGE1, 'lantern_carp', 'moonscale_eel', 'old_king_barbel'], 90000);
    await open();
    await page.waitForTimeout(400);
    await shot('1-page');
    console.log(size.w, JSON.stringify(await page.evaluate(() => {
      const r = (q) => document.querySelector(q).getBoundingClientRect();
      const body = document.querySelector('.book-panel .panel-body');
      return { body: [r('.book-panel .panel-body').top, r('.book-panel .panel-body').bottom], page: [r('.fish-page').top, r('.fish-page').bottom], flip: [r('.fish-flip').width, r('.fish-flip').height], sideways: body.scrollWidth - body.clientWidth };
    })));
    await press('.fish-card[data-fish="copper_trout"]', 2500); await shot('2-not-caught');
    await press('.fish-back'); await press('.fish-flip.next');
    await press('.fish-card[data-fish="lantern_carp"]', 2500); await shot('3-carp');
    await drag(110, 0); await shot('4-carp-turned');
    await drag(-60, 90); await shot('5-carp-back');
    await press('.fish-canvas', 250); await shot('6-carp-dart');
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    console.log(size.w, 'after Escape: fish closed', await page.locator('.fish-view').isHidden(), 'book open', await page.locator('.book-panel').isVisible());
    await press('.fish-card[data-fish="old_king_barbel"]', 2500); await shot('7-barbel');
    await press('.fish-back'); await press('.fish-card[data-fish="moonscale_eel"]', 2500); await shot('8-eel');
    await press('.book-panel .panel-close', 900);
    await give(['copper_trout'], 0);
    await open();
    await page.waitForTimeout(550); await shot('9-moment');
    await page.waitForTimeout(2600); await shot('10-full');
    await press('.fish-card[data-fish="copper_trout"]', 2500); await shot('11-trout');
    await press('.fish-gold-btn', 900); await shot('12-gold');
    await press('.fish-turn.right', 900); await shot('13-gold-turned');
    await press('.fish-back'); 
    console.log(size.w, 'after Back: book open', await page.locator('.book-panel').isVisible(), 'moment again', await page.locator('.fish-page.now').count());
    await page.locator('.fish-others').scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await shot('14-below');
    await page.context().close();
  }
} finally {
  await browser.close();
}
