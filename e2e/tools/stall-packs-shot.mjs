// R21-PACK-1: the pack rows at the seed barrow and the mason, and the parcel counter, at 360 x 780 (needs `npx vite --port <port>` in client/).
// Usage: node e2e/tools/stall-packs-shot.mjs <port> <out dir>. Prints whether every pack row's price is on screen without scrolling.
import { chromium } from 'playwright';

const [port = '5471', out = 'tools/out/stall-packs'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
await page.goto(`http://localhost:${port}/three.html?e2e&square=1`, { timeout: 120000 });
await page.getByLabel('Display name').fill('Tess', { timeout: 120000 });
await page.getByText('Open my tavern', { exact: true }).click();
await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 120000 });
await page.evaluate(async () => {
  window.dispatchEvent(new Event('guide-skip-all'));
  const { api, places } = window.__ph3d;
  const s = api.state;
  api.commit({ ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems: 800 } } });
  await places.square().enter('tavern');
});
const shot = (n) => page.screenshot({ path: `${out}/${n}.png` });
const onScreen = () => page.evaluate(() => [...document.querySelectorAll('.stall-panel .catalog-price')].map((e) => {
  const r = e.getBoundingClientRect();
  const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return [e.closest('.shop-card, .pack-card')?.querySelector('.shop-card-name, .catalog-name')?.textContent, Math.round(r.y), e === top || e.contains(top)];
}));
const SIGN = { seed_barrow: 'The Seed Barrow', chip_chisel: 'Chip & Chisel', parcel_counter: 'The Parcel Counter' };
for (const id of ['seed_barrow', 'chip_chisel', 'parcel_counter']) {
  await page.evaluate((x) => window.__ph3d.places.square().talk(x), id);
  await page.locator('.stall-panel').filter({ hasText: SIGN[id] }).locator('.catalog-price').first().waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  console.log(id, JSON.stringify(await onScreen()));
  await shot(id);
  if (id === 'parcel_counter') break;
  await page.locator('.stall-pack').nth(1).click();
  await page.waitForTimeout(400);
  await shot(`${id}-card`);
}
// Buy one: rare_seeds at the seed barrow (800 gems, 720 a pack).
await page.evaluate(() => window.__ph3d.places.square().talk('seed_barrow'));
await page.waitForTimeout(1500);
await page.locator('.stall-pack[data-pack="rare_seeds"]').click();
await page.locator('.stall-packs .pack-open').click();
await page.waitForTimeout(500);
await shot('confirm');
await page.locator('.confirm-yes:visible').click();
await page.waitForTimeout(3500);
await shot('after');
console.log(await page.evaluate(() => { const p = window.__ph3d.api.state.player; return JSON.stringify([p.wallet.gems, p.packsOpened, Object.entries(p.materials).filter(([k, n]) => n && k.endsWith('_seed'))]); }));
console.log('errors', errors);
await browser.close();
