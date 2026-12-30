// THE BIG TAVERN AND CELLAR (30 Dec): a new game's cellar and tavern at 360 x 780, from the four sides.  node e2e/tools/groot-look-30dec.mjs <port> <out> [yaws 1|4]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port, out, sides = '4'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 200)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const round = async (name) => {
  for (let i = 0; i < Number(sides); i++) {
    if (i) { await page.keyboard.down('c'); await page.waitForTimeout(900); await page.keyboard.up('c'); await page.waitForTimeout(900); }
    await page.screenshot({ path: `${out}/${name}-${i}.png`, timeout: 120000 });
  }
};
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 120000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(6000);
  if (!process.env.CELLAR) await round('tavern');
  await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 30000 });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${out}/cellar-in.png`, timeout: 120000 });
  console.log('door', JSON.stringify(await page.evaluate(() => window.__ph3d.me.pos)));
  await page.evaluate(([x, z]) => { const { me } = window.__ph3d; me.follow([{ x: me.pos.x, y: 9.5 * 32 }, { x: x * 32, y: z * 32 }], null, false); }, (process.env.STAND ?? '8,6.2').split(',').map(Number)); // STAND=x,z in cells
  await page.waitForTimeout(7000);
  console.log('middle', JSON.stringify(await page.evaluate(() => window.__ph3d.me.pos)));
  await round('cellar');
} finally { await browser.close(); }
