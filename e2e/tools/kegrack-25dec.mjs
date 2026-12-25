// THE KEG RACK (25 Dec): the rack in the cellar from four sides, with the skill's fourth cask, and its picture in the bag.
// node e2e/tools/kegrack-25dec.mjs <port> <outdir>   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5497', out = 'tools/out/kegrack'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const shot = (n) => page.screenshot({ path: `${out}/${n}-${vw}.png` });
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.evaluate(async () => {
    const { api } = window.__ph3d;
    api.commit({ ...api.state, player: { ...api.state.player, staged: false, level: 20, wallet: { ...api.state.player.wallet, gems: 90000 }, storage: { ...api.state.player.storage, keg_rack: 1 } } });
    await api.buildCellar();
  });
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 25000 });
  await page.waitForTimeout(2500);
  await page.evaluate(async () => {
    const { api, view } = window.__ph3d;
    const uid = api.state.items.find((i) => i.typeId === 'keg_rack').uid;
    const { CaskHeads3d } = await import('/src/three/tavern/caskHeads3d.ts');
    view.model(uid).getObjectByName('cask-heads')?.removeFromParent();
    new CaskHeads3d(view).sync(new Map([[uid, [{ slot: 0, tier: 'fresh' }, { slot: 1, tier: 'aged' }, { slot: 2, tier: 'vintage' }, { slot: 3, tier: 'reserve' }]]]));
  });
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(700);
    await shot(`side-${i}`);
    await page.keyboard.down('c');
    await page.waitForTimeout(1000);
    await page.keyboard.up('c');
  }
  await page.keyboard.press('i');
  await page.waitForTimeout(1200);
  await shot('bag');
} catch (e) {
  errors.push(String(e));
  await shot('fail');
}
console.log(JSON.stringify({ errors }));
await browser.close();
