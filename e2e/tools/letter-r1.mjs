// Quill touch regression and screenshots. Run against Vite with node e2e/tools/letter-r1.mjs <port> <outdir>.
import { strict as assert } from 'node:assert';
import { chromium } from 'playwright';
import 'tsx/esm';

const { createNewPlayer, GUIDE_V2_KEY, saveKey, toSaveText, WORLD_EPOCH } = await import('../../shared/src/index.ts');
const port = process.argv[2] ?? '5461';
const out = process.argv[3] ?? 'test-results/letter-r1';
// A new player gets the welcome letter without the archive. Use a returning player in a fresh browser context.
const now = Date.now();
const state = createNewPlayer(undefined, now - 2 * 86400000);
state.playerCreated = true;
const fixture = {
  [saveKey()]: toSaveText(state, now),
  'pixel-hotel.world-epoch': String(WORLD_EPOCH),
  [GUIDE_V2_KEY]: JSON.stringify({ active: false, legacyDone: true }),
};

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const [width, height] of [[360, 780], [412, 915]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.routeWebSocket(/.*/, () => {});
    await page.addInitScript((data) => {
      for (const [key, value] of Object.entries(data)) localStorage.setItem('ph3d:' + key, value);
    }, fixture);
    await page.goto(`http://localhost:${port}/three.html?notitle&e2e`);
    const shot = (name) => page.screenshot({ path: `${out}/${width}-${name}.png`, animations: 'disabled' });
    const envelope = page.locator('.letter-env:not(.letter-env-await)');
    const card = page.locator('.letter-card');
    const title = card.locator('.letter-title');
    const rows = card.locator('.letter-old');
    const tap = (target) => target.tap({ timeout: 8000 });
    const button = (name) => card.getByRole('button', { name, exact: true });

    await envelope.waitFor({ state: 'visible', timeout: 60000 });
    await shot('1-sealed');
    await tap(envelope);
    await button('Past letters').waitFor({ state: 'visible' });
    const latest = await title.innerText();
    await shot('2-open');

    await tap(button('Past letters'));
    await rows.nth(1).waitFor({ state: 'visible' });
    assert.equal(await title.innerText(), 'Past letters');
    assert.equal(await rows.first().locator('.letter-old-text').innerText(), latest);
    await shot('3-bundle');

    const previous = rows.nth(1);
    const previousTitle = await previous.locator('.letter-old-text').innerText();
    const previousDate = await previous.locator('.letter-old-date').innerText();
    await tap(previous);
    await button('Back').waitFor({ state: 'visible' });
    assert.equal(await title.innerText(), previousTitle);
    assert.equal(await card.locator('.letter-date').innerText(), previousDate);
    await shot('4-previous');

    await tap(button('Back'));
    await rows.nth(1).waitFor({ state: 'visible' });
    assert.equal(await title.innerText(), 'Past letters');
    assert.equal(await rows.nth(1).locator('.letter-old-text').innerText(), previousTitle);
    await tap(button('Close'));
    await card.waitFor({ state: 'hidden' });
    assert.equal(await envelope.count(), 0);
    assert.deepEqual(errors, []);
    await shot('5-closed');
    console.log(`${width}x${height}: ${latest} -> archive -> ${previousTitle} -> back -> closed`);
    await ctx.close();
  }
} finally {
  await browser.close();
}
