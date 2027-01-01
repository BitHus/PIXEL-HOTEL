// node e2e/tools/cask-confirm-taps.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { createServer } from 'vite';

let server, browser;
before(async () => {
  server = await createServer({ root: 'client', server: { host: '127.0.0.1', port: 5618 } });
  await server.listen();
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

for (const [width, height, hasTouch] of [[360, 780, true], [1280, 800, false]]) {
  async function rack(t) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch, reducedMotion: 'no-preference' });
    t.after(() => page.close());
    await page.route('**/fixture', route => route.fulfill({ contentType: 'text/html', body: '<div id="ui"></div>' }));
    await page.goto(server.resolvedUrls.local[0] + 'fixture');
    await page.evaluate(async () => {
      const { createStationBag } = await import('/src/three/station/stationBag3d.ts');
      const icon = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>';
      let seconds = 12;
      window.taken = [];
      const bag = createStationBag(document.querySelector('#ui'), {
        id: 'casks', title: () => 'Casks', entries: () => [], anchor: () => null,
        slots: () => [0, 1].map(slot => ({ slot, icon, name: 'Root ale', count: 3, note: seconds + 's' })),
        ask: () => ({ line: 'Vintage in ' + seconds + 's', label: 'Take now' }),
        take: async slot => { window.taken.push(slot); },
      });
      window.tick = () => { seconds--; bag.update(); };
      bag.open();
      bag.frame();
    });
    const press = selector => hasTouch ? page.locator(selector).tap() : page.locator(selector).click();
    await press('[data-slot="0"]');
    return { page, press };
  }

  test(width + ' - a second cask needs its own confirmation during flight', async t => {
    const { page, press } = await rack(t);
    await page.evaluate(() => document.addEventListener('click', () => {
      document.querySelector('.sb-fly').getAnimations()[0].pause();
    }, { once: true }));
    await press('.sb-need');
    await press('[data-slot="1"]');
    assert.equal(await page.evaluate(() => document.querySelector('.sb-fly')?.getAnimations()[0]?.playState), 'paused');
    await press('.sb-need');
    assert.deepEqual(await page.evaluate(() => window.taken), [0]);
  });

  test(width + ' - a countdown tick during a press keeps the confirmation', async t => {
    const { page, press } = await rack(t);
    await page.locator('.sb-need').evaluate(button => button.addEventListener('pointerdown', () => {
      window.tick();
      window.afterTick = [button.isConnected, document.querySelector('.sb-line span').textContent];
    }, { once: true }));
    await press('.sb-need');
    assert.deepEqual(await page.evaluate(() => window.afterTick), [true, 'Vintage in 11s']);
    assert.deepEqual(await page.evaluate(() => window.taken), [0]);
  });
}
