// Run with node tools/toast-panel.mjs. Exercise the real toast with a full-screen panel.
import { strict as assert } from 'node:assert';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const bundle = await build({
  entryPoints: ['client/src/ui/toast.ts'], bundle: true, write: false,
  globalName: 'notices', loader: { '.css': 'empty', '.png': 'dataurl', '.svg': 'dataurl' },
  // Use the built-in fallback icons outside Vite.
  define: { 'import.meta.glob': 'emptyIcons', 'import.meta.env': '{}' },
  banner: { js: 'const emptyIcons = () => ({});' },
});
const browser = await chromium.launch();
try {
  for (const width of [360, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 720 }, hasTouch: width === 360 });
    await page.clock.install();
    await page.setContent(`<style>
      .toast { position: fixed; top: 50px; left: 10px; width: 300px; height: 60px; z-index: 45 }
      .ui-panel { position: fixed; inset: 0; background: white }
    </style><main id="ui"><section class="ui-panel" hidden>Panel</section></main>`);
    await page.addStyleTag({ path: 'client/src/ui/layers.css' });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.evaluate(() => {
      window.toast = notices.createToast(document.querySelector('main'), undefined, { place: true });
      window.calls = 0;
      window.offer = () => toast('Level gift', { label: 'Collect', run: () => window.calls++ });
    });
    const panel = (open) => page.locator('section').evaluate((e, value) => { e.hidden = !value; }, open);
    const button = page.getByRole('button', { name: 'Collect' });
    for (const first of [false, true]) {
      if (first) await panel(true);
      await page.evaluate(() => offer());
      if (!first) {
        assert(await button.isVisible());
        await panel(true);
      }
      await page.clock.runFor(50);
      assert.equal(await button.isVisible(), false, 'button over panel');
      await page.clock.runFor(12000);
      await page.evaluate(() => toast('Saved'));
      await page.clock.runFor(500);
      assert.equal(await page.locator('.toast').isVisible(), false);
      await panel(false);
      await page.clock.runFor(500);
      assert(await button.isVisible(), 'offer lost');
      if (width === 360) await button.tap();
      else await button.click();
      await page.clock.runFor(500);
      assert.equal(await page.locator('.toast-text').textContent(), 'Saved');
      assert.equal(await page.evaluate(() => calls), first ? 2 : 1);
      await page.evaluate(() => toast.clear());
    }
    console.log(width, 'OK');
    await page.close();
  }
} finally {
  await browser.close();
}
