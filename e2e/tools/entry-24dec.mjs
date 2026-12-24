// ENTRY 24 DEC: what appears when you go to the mine and the crypt, 360 x 780. node e2e/tools/entry-24dec.mjs <port> <outdir> [deepest]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5491', out = 'tools/out/entry', deepest = '1'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const newPage = async () => (await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage());
let page;
const errors = [];
const open = async () => {
page = await newPage();
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
};
const seen = () => page.evaluate(() => [...document.querySelectorAll('.place-ribbon.on, .confirm-shade, .ui-panel, .toast, .mine3d-descend:not([hidden]), .mine3d-top, .crypt3d-top')].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').map((e) => `${e.className}: ${e.textContent.replace(/\s+/g, ' ').slice(0, 160)}`));
const shot = async (name) => { await page.screenshot({ path: `${out}/${name}.png` }); console.log(name, JSON.stringify(await seen())); };
try {
  for (const place of ['mine', 'crypt']) {
  await open();
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=12`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.evaluate((d) => {
    const { api } = window.__ph3d;
    const s = api.state;
    api.commit({ ...s, player: { ...s.player, level: 20, mineDeepest: d, materials: { ...s.player.materials }, seen: { ...s.player.seen } } });
  }, Number(deepest));
    await page.evaluate((p) => void window.__ph3d[p].askEnter(), place);
    await page.waitForTimeout(1200);
    // the free pickaxe first, when asked
    const take = page.getByText('Take it', { exact: true });
    if (await take.count()) { await take.first().click(); await page.waitForTimeout(1500); }
    await shot(`${place}-1-ask`);
    const go = page.locator('.mine-lift-btn[data-depth="4"], .crypt-run[data-run="daily"]');
    if (await go.count()) await go.first().click(); // one tap: the choice itself
    await page.waitForTimeout(700);
    await shot(`${place}-2-arrive`);
    await page.waitForTimeout(3500);
    await shot(`${place}-3-after`);
    for (const [i, turn] of [[4, Math.PI / 2], [5, Math.PI]]) { await page.keyboard.down('c'); await page.waitForTimeout(350 * (i - 3)); await page.keyboard.up('c'); await page.waitForTimeout(400); await shot(`${place}-${i}-turn`); }
    await page.context().close();
  }
} finally {
  console.log('errors', errors);
  await browser.close();
}
