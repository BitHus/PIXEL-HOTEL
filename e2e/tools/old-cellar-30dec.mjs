// AN OLD PLAYER'S CELLAR (SAVE 93): loads a save file into the game at 360 x 780 and shows its cellar from the four sides.
// node e2e/tools/old-cellar-30dec.mjs <port> <out> <save.json> [yaws 1|4]
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [port, out, file, sides = '4'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const save = readFileSync(file, 'utf8');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 200)));
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(([text, version]) => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
    localStorage.setItem('ph3d:pixel-hotel.world-epoch', '1');
    if (!sessionStorage.getItem('put')) { localStorage.setItem(`ph3d:pixel-hotel.save.v${version}`, text); sessionStorage.setItem('put', '1'); }
  }, [save, JSON.parse(save).version]);
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 120000 });
  await page.waitForTimeout(9000);
  await page.screenshot({ path: `${out}/start.png`, timeout: 120000 });
  const go = page.getByText(/^(Continue|Play|Open my tavern)/).first();
  if (await go.isVisible().catch(() => false)) await go.click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  console.log('text', (await page.evaluate(() => document.body.innerText)).match(/Your save was updated[^\n]*/)?.[0] ?? '-');
  await page.screenshot({ path: `${out}/tavern.png`, timeout: 120000 });
  await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 40000 });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${out}/cellar-in.png`, timeout: 120000 });
  await page.evaluate(() => { const { me } = window.__ph3d; me.follow([{ x: me.pos.x, y: 9.5 * 32 }, { x: 8 * 32, y: 6.2 * 32 }], null, false); });
  await page.waitForTimeout(7000);
  for (let i = 0; i < Number(sides); i++) {
    if (i) { await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(900); }
    await page.screenshot({ path: `${out}/cellar-${i}.png`, timeout: 120000 });
  }
  await page.evaluate(() => window.__ph3d.places.walkToDoor('cellar_to_tavern'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'shop', null, { timeout: 40000 });
  console.log('back in the tavern');
} finally { await browser.close(); }
