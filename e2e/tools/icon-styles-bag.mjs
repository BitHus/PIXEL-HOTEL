// The style trial in the REAL bag at 360 x 780 (3 phone pixels per point): the browser gets the trial pictures instead of the shipped ones, no file changes.
//   node e2e/tools/icon-styles-bag.mjs <port> <dir with <style>/<id>.png> <outdir> old,now,a,b,c id ...
import fs from 'fs';
import { chromium } from 'playwright';

const [port, src, out, styles, ...ids] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const root = process.cwd().replace(/\\/g, '/');
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  for (const style of styles.split(',')) {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    let served = 0;
    await page.routeWebSocket(/.*/, () => {});
    await page.route(/sprites\/icons\/\w+\.png/, (r) => {
      const id = /icons\/(\w+)\.png/.exec(r.request().url())[1];
      if (!ids.includes(id) || r.request().resourceType() !== 'image') return r.continue();
      served++;
      return r.fulfill({ path: `${src}/${style}/${id}.png`, contentType: 'image/png' });
    });
    await page.addInitScript(() => {
      localStorage.setItem('ph3d:updateLettersOff', '1');
      localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
    });
    await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await page.getByText('Open my tavern', { exact: true }).click();
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    await page.waitForTimeout(2500);
    await page.evaluate(async ([mod, ids]) => {
      const { applyChange } = await import(mod);
      const { api, tavern } = window.__ph3d;
      const s = { ...api.state, player: { ...api.state.player, materials: {} } };
      api.commit(applyChange(s, { reason: 'debug', addFurniture: ids }, Date.now()));
      await tavern.store.refresh();
    }, [`/@fs/${root}/shared/src/ledger.ts`, ids]);
    await page.keyboard.press('KeyI');
    await page.waitForTimeout(1200);
    await page.keyboard.press('KeyI'); // open it twice: the NEW words are gone the second time
    await page.waitForTimeout(700);
    await page.keyboard.press('KeyI');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${style}.png` });
    const cells = await page.evaluate(() => [...document.querySelectorAll('.inv3d-cell')].map((c) => { const r = c.getBoundingClientRect(); return { id: c.dataset.id, x: r.x, y: r.y, w: r.width }; }));
    fs.writeFileSync(`${out}/${style}.json`, JSON.stringify(cells, null, 1));
    console.log(style, 'served', served, 'cells', cells.length);
    await ctx.close();
  }
} finally {
  await browser.close();
}
