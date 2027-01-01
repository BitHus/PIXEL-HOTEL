// node e2e/tools/cask-confirm-mugs.mjs — exercise the station without loading a save.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ root: 'client', server: { host: '127.0.0.1', port: 5617 } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch();
  for (const [width, height, hasTouch] of [[360, 780, true], [1280, 800, false]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch, reducedMotion: 'reduce' });
    await page.route('**/fixture', route => route.fulfill({ contentType: 'text/html', body: '<div id="ui"></div>' }));
    await page.goto(server.resolvedUrls.local[0] + 'fixture');
    await page.evaluate(async () => {
      const { createStationBag } = await import('/src/three/station/stationBag3d.ts');
      const { fitCasks } = await import('/src/three/station/stationFit.ts');
      const ui = document.querySelector('#ui');
      const icon = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>';
      const rack = [{ slot: 0, cask: { drink: 'root_ale', mugs: 3 } }, { slot: 1, cask: null }];
      const bag = createStationBag(ui, {
        id: 'casks', splitMugs: true, title: () => 'Casks', hint: 'Age', empty: 'Empty', anchor: () => null,
        entries: () => [{ id: 'root_ale', name: 'Root ale', kind: 'material', icon, count: 9 }],
        slots: () => rack.map(({ slot, cask }) => ({ slot, icon: cask ? icon : null, name: 'Root ale', count: cask?.mugs ?? 0 })),
        ask: slot => slot === 0 ? { line: 'Take early?', label: 'Take' } : null,
        fit: (...args) => fitCasks(rack, ...args),
        put: async (id, slot, qty) => {
          ui.dataset.put = JSON.stringify({ id, slot, qty });
          return true;
        },
      });
      bag.open();
      bag.frame();
    });
    const press = selector => hasTouch ? page.locator(selector).tap() : page.locator(selector).click();
    await page.getByLabel('Mugs to age').selectOption('2');
    await press('[data-slot="0"]');
    await page.getByRole('button', { name: 'Take', exact: true }).waitFor();
    await press('[data-id="root_ale"]');
    await page.waitForSelector('#ui[data-put]', { state: 'attached' });
    const put = JSON.parse(await page.locator('#ui').getAttribute('data-put'));
    console.log(width, height, put);
    assert.deepEqual(put, { id: 'root_ale', slot: 1, qty: 2 });
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
