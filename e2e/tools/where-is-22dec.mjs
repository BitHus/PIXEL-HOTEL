// DEV: R21-HB-E the bag's search says in which room a thing stands (+ Show me), and 'See in Book' in a pack's closing row.
// Usage (dev server running): PORT=5877 OUT=<dir> node e2e/tools/where-is-22dec.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const PORT = process.env.PORT ?? '5877';
const OUT = process.env.OUT ?? 'test-results/where-is';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => console.error('pageerror', e.message));
  await page.routeWebSocket(/.*/, () => {});
  await page.goto(`http://localhost:${PORT}/three.html?notitle&e2e&stage=0`);
  const go = page.locator('button:has-text("Open my tavern")').first();
  await go.waitFor({ timeout: 90000 });
  await page.locator('input[type="text"], input:not([type])').first().fill('Tess');
  await go.dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.places, null, { timeout: 90000 });
  await page.waitForTimeout(5000);
  const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` });
  console.log('placed', JSON.stringify(await page.evaluate(() => window.__ph3d.api.getPlacedPlaces())));

  const search = async (word) => {
    if (!(await page.locator('.inv3d input[type=search]').first().isVisible().catch(() => false))) await page.locator('.hotbar-bag').dispatchEvent('click'); // the guide hides the button in the first minutes
    await page.waitForTimeout(900);
    const box = page.locator('.inv3d input[type=search]').first();
    await box.fill(word);
    await page.waitForTimeout(400);
    console.log(word, '->', (await page.locator('.inv3d-empty').innerText()).replace(/\n/g, ' | '));
    console.log('  small buttons', await page.evaluate(() => [...document.querySelectorAll('.inv3d-where button')].map((b) => b.getBoundingClientRect()).filter((r) => r.height < 44 || r.right > innerWidth).length));
  };
  if (!process.env.PACK_ONLY) {
  await search('stool');
  await shot('1-search');
  await search('zzz');
  await shot('2-nothing');
  await search('stove');
  await page.locator('.inv3d-where button').first().click();
  for (const [n, t] of [['3-show-early', 900], ['4-show', 900], ['5-show-gone', 4500]]) { await page.waitForTimeout(t); await shot(n); }
  }

  await page.evaluate(() => {
    const { api } = window.__ph3d;
    api.state = { ...api.state, player: { ...api.state.player, wallet: { ...api.state.player.wallet, gems: 5000 } } };
    window.dispatchEvent(new CustomEvent('catalog-tab', { detail: 'packs' }));
  });
  await page.waitForTimeout(500);
  if (!(await page.locator('.pack-open').first().isVisible())) await page.locator('button[aria-label="Catalog"]').first().dispatchEvent('click');
  await page.waitForTimeout(800);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('catalog-tab', { detail: 'packs' })));
  await page.waitForTimeout(800);
  await shot('6-packs');
  await page.locator('.catalog-panel :text-is("Common Blocks")').first().click();
  await page.waitForTimeout(600);
  await page.locator('.catalog-panel .pack-open:visible, .catalog-panel .hub-info-act:visible').first().click();
  await page.locator('.confirm-panel button:has-text("Open")').click();
  await page.waitForSelector('.pbx');
  await page.waitForTimeout(500);
  await page.locator('.pbx-btn').first().click();
  await page.waitForTimeout(1500);
  await shot('7-closing-row');
  console.log('rows', (await page.locator('.pbx-row').allInnerTexts()).map((t) => t.replace(/\n/g, ' ')).join(' / '));
  await page.locator('.pbx-book').first().click();
  await page.waitForTimeout(1500);
  await shot('8-book');
  console.log('book sheet', (await page.locator('.book-sheet').first().innerText()).slice(0, 160).replace(/\n/g, ' | '));
} catch (e) {
  console.log('FAILED', e.message.split('\n')[0]);
  await browser.contexts()[0]?.pages()[0]?.screenshot({ path: `${OUT}/fail.png` });
  process.exitCode = 1;
} finally {
  await browser.close();
}
