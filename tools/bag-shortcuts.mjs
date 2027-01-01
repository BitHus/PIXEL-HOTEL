// Fresh local game. Use GameAPI for stock, then move the items through the drawer.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const server = await createServer({
  root: fileURLToPath(new URL('../client', import.meta.url)), logLevel: 'error',
  server: { host: '127.0.0.1', port: 5198, open: false, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--disable-gpu'] });
  for (const [width, height, touch] of [[1280, 800, false], [360, 780, true]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
    const press = locator => touch ? locator.tap() : locator.click();
    const slot = index => page.locator('.hotbar-slot').nth(index);
    const cell = id => page.locator('.inv3d-cell[data-id="' + id + '"]');
    const shot = name => page.screenshot({ path: 'tools/out/1209/' + width + '-' + name + '.png' });
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(server.resolvedUrls.local[0] + 'three.html?e2e&stage=0&hour=15', { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await press(page.getByText('Open my tavern', { exact: true }));
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
    const bar = await page.evaluate(async () => {
      const { api, inventory, invDrawer } = window.__ph3d;
      await api.forge('basic_axe');
      if (!await api.buyBlocks('dirt', 2)) throw Error('Could not buy blocks');
      await inventory.refresh();
      invDrawer.open();
      return inventory.inventory.hotbar;
    });
    assert(!bar.includes('dirt'));
    await cell('starter_axe').waitFor();
    await shot('bag');
    await press(cell('starter_axe'));
    await page.locator('.hotbar-slot[title^="Basic axe"]').waitFor();
    await press(cell('dirt'));
    await page.locator('.hotbar-slot[title^="Dirt block"]').waitFor();
    assert.match(await slot(1).getAttribute('title'), /^Basic axe/);
    const label = await slot(0).getAttribute('title');
    assert.equal(label, 'Dirt block (2)');
    if (!touch) {
      for (const index of [6, 7, 8, 2]) {
        await press(slot(index));
        await page.locator('.hotbar-slot[data-index="' + index + '"][title^="Dirt block"]').waitFor();
        const titles = await page.locator('.hotbar-slot').evaluateAll(nodes => nodes.map(n => n.title));
        assert.equal(titles.filter(t => t === label).length, 1);
        assert.equal(titles[index], label);
      }
    }
    await shot('chosen');
    console.log(width, 'purchase, tool shortcut and block placement on bar passed');
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
