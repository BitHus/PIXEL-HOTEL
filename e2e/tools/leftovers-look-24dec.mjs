// Small art leftovers 24 Dec: the tavern (garden door, wall warmth) and the bag (barley, sword, clothes) at phone and desktop size.
// node e2e/tools/leftovers-look-24dec.mjs <port> <outdir>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5747', out = 'tools/out/leftovers'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [width, height] of [[360, 780], [1280, 800]]) {
  const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 700 ? 2 : 1, hasTouch: width < 700, isMobile: width < 700 })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.routeWebSocket(/.*/, (ws) => { if (ws.url().includes(`:${port}`)) ws.connectToServer(); });
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
  });
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 110000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/tavern-${width}.png` });
  await page.evaluate(() => {
    const { api } = window.__ph3d;
    const s = api.state;
    const p = s.player;
    api.commit({ ...s, player: { ...p, materials: { ...p.materials, barley: 3, wheat: 3, honey_root: 2, emberroot: 2 } } });
  });
  await page.keyboard.press('i');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/bag-${width}.png` });
  console.log(width, 'errors', errors.length, errors.slice(0, 2).join(' | '));
  await page.context().close();
}
await browser.close();
