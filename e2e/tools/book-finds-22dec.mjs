// DEV: the Book's Finds page (SURPRISE LADDER V7) at 360 x 780 and 1280 x 800: grey on a new game, then after real grants (grantSurprise),
// with a chest's odds and an unknown piece's sheet. Usage: PORT=5931 OUT=<dir> node e2e/tools/book-finds-22dec.mjs   (dev server: npx vite --port 5931 in client/)
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5931';
const OUT = process.env.OUT ?? 'test-results/book-finds';
const SHARED = `/@fs/${resolve('shared/src/index.ts').replaceAll('\\', '/')}`;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  for (const size of [{ w: 360, h: 780, touch: true }, { w: 1280, h: 800, touch: false }]) {
    const page = await (await browser.newContext({ viewport: { width: size.w, height: size.h }, hasTouch: size.touch, deviceScaleFactor: size.touch ? 2 : 1 })).newPage();
    page.on('pageerror', (e) => console.error('pageerror', e.message));
    page.on('console', (m) => m.type() === 'error' && console.error('console', m.text().slice(0, 300)));
    await page.routeWebSocket(/.*/, () => {});
    await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`);
    await page.locator('button:has-text("Open my tavern")').first().waitFor({ timeout: 60000 });
    const name = page.locator('input[type="text"], input:not([type])').first();
    if (await name.count()) await name.fill('Tess');
    const go = page.locator('button:has-text("Open my tavern")').first();
    if (await go.count()) await go.dispatchEvent('click');
    await page.waitForFunction(() => window.__ph3d?.surprise, null, { timeout: 90000 }).catch(async (e) => { await page.screenshot({ path: `${OUT}/stuck-${size.w}.png` }); throw e; });
    await page.waitForTimeout(3000);
    const shot = (n) => page.screenshot({ path: `${OUT}/${size.w}-${n}.png` });
    const press = async (sel) => {
      const l = page.locator(sel).first();
      await l.scrollIntoViewIfNeeded();
      if (size.touch) await l.tap(); else await l.click();
      await page.waitForTimeout(400);
    };
    const measure = (n) => page.evaluate((n) => {
      const r = (e) => e.getBoundingClientRect();
      const body = document.querySelector('.book-panel .panel-body');
      const cells = [...document.querySelectorAll('.finds-tier, .finds-piece')];
      const over = [...document.querySelectorAll('.finds-set *')].filter((e) => r(e).right > r(body).right + 1 || e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.className);
      return { n, sideways: body.scrollWidth - body.clientWidth, smallest: [Math.min(...cells.map((c) => r(c).width)), Math.min(...cells.map((c) => r(c).height))].map(Math.round), over };
    }, n);
    const openBook = async () => {
      await page.evaluate(() => document.querySelector('.book-panel').hidden !== false || document.querySelector('.book-panel').offsetWidth === 0 ? [...document.querySelectorAll('#ui button')].find((b) => /^Book/.test(b.title || b.getAttribute('aria-label') || b.textContent.trim())).click() : null);
      await page.waitForTimeout(900);
      await press('.book-panel .tab-btn[title="Finds"]');
    };
    await openBook();
    await shot('1-grey');
    console.log(size.w, JSON.stringify(await measure('grey')));
    await page.evaluate(async (url) => {
      const { grantSurprise, seededRng } = await import(url);
      const { api } = window.__ph3d;
      let s = api.state;
      const at = Date.now();
      for (const [source, tier, first] of [['fish_chest', 'bronze', true], ['mine_pouch', 'bronze', true], ['mine_pouch', 'silver'], ['mine_chest', 'gold'], ['mine_chest', 'diamond'], ['run_chest', 'bronze', true], ['run_chest', 'gold'], ['fish_chest', 'diamond']]) s = grantSurprise(s, { source, tier, ...(first ? { first: true } : {}) }, seededRng(7), at).state;
      api.state = s;
    }, SHARED);
    await press('.book-panel .panel-close');
    await page.waitForTimeout(500);
    await openBook();
    await shot('2-found');
    console.log(size.w, JSON.stringify(await measure('found')));
    await press('.finds-tier[aria-label^="Gold mine chest"]');
    await shot('3-odds');
    console.log(size.w, JSON.stringify(await page.evaluate(() => document.querySelector('.book-sheet').innerText)));
    await press('.finds-tier[aria-label^="Gold crypt chest"]');
    await shot('4-crypt');
    console.log(size.w, 'sheet inside the frame', await page.evaluate(() => {
      const s = document.querySelector('.book-sheet'), r = s.getBoundingClientRect(), f = s.parentElement.getBoundingClientRect(), c = document.querySelector('.finds-tier.picked').getBoundingClientRect();
      return [r.bottom <= f.bottom, s.scrollHeight > s.clientHeight, c.bottom <= r.top + 1];
    }));
    await press('.finds-piece.unseen >> nth=-1');
    await shot('5-piece');
    console.log(size.w, JSON.stringify(await page.evaluate(() => document.querySelector('.book-sheet').innerText)));
    await page.context().close();
  }
} finally {
  await browser.close();
}
