// THE BAR AND THE CELLAR (24 Dec, build list 61 + 65): the pour from close by (full tap, last mugs, dry), the casks per stage on the rack, the cask card.
// node e2e/tools/bar-cellar-24dec.mjs <port> <outdir> [bar|cellar]   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5461', out = 'tools/out/bar-cellar', only = ''] = process.argv.slice(2);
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
const report = {};
const shot = (n) => page.screenshot({ path: `${out}/${n}-${vw}.png` });
const taps = (list) => page.evaluate(async (list) => {
  const { api, tavern } = window.__ph3d;
  const s = api.state;
  const uid = s.items.find((i) => i.typeId === 'tap_stand').uid;
  api.commit({ ...s, tavern: { ...s.tavern, taps: list.map((t) => ({ standUid: uid, ...t })) } });
  await tavern.store.refresh();
}, list);
const pour = async (name, ms, turn = 0) => {
  await page.waitForFunction(() => window.__ph3d.api.state.tavern.guests.some((g) => g.phase === 'order' && g.order), null, { timeout: 100000 });
  await page.waitForTimeout(600);
  await page.locator('.orders-chip:visible').first().click();
  await page.waitForSelector('.pour3d:not([hidden])', { timeout: 30000 });
  if (turn) {
    await page.keyboard.down('c');
    await page.waitForTimeout(turn);
    await page.keyboard.up('c');
  }
  await page.waitForTimeout(1200);
  await shot(`${name}-1-wait`);
  report[`${name}-side`] = await page.locator('.pour3d').getAttribute('data-side');
  await page.mouse.move(vw / 2, vh * 0.6);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await shot(`${name}-2-hold`);
  await page.mouse.up();
  await page.waitForTimeout(90);
  await shot(`${name}-3-off`);
  await page.waitForTimeout(260);
  await shot(`${name}-4-result`);
  await page.waitForTimeout(900);
};
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  if (only !== 'cellar') {
    await taps([{ slot: 0, drink: 'root_ale', mugs: 9 }]);
    await pour('bar-full', 620);
    await taps([{ slot: 0, drink: 'root_ale', mugs: 1 }]);
    await page.evaluate(async () => { const { api } = window.__ph3d; const s = api.state; api.commit({ ...s, tavern: { ...s.tavern, tray: [] } }); });
    await pour('bar-last', 620);
    await taps([{ slot: 0, drink: 'root_ale', mugs: 9 }]);
    await page.evaluate(async () => { const { api } = window.__ph3d; const s = api.state; api.commit({ ...s, tavern: { ...s.tavern, tray: [] } }); });
    await pour('bar-turned', 620, 1500);
  }
  if (only !== 'bar') {
    await page.evaluate(async () => {
      const { api } = window.__ph3d;
      api.commit({ ...api.state, player: { ...api.state.player, staged: false, level: 20, materials: { root_ale: 20 }, wallet: { ...api.state.player.wallet, gems: 90000 } } });
      await api.buildCellar();
    });
    await page.reload();
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
    await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 25000 });
    await page.waitForTimeout(2500);
    const casks = (mins) => page.evaluate(async (mins) => {
      const { api, tavern } = window.__ph3d;
      const s = api.state;
      const rackUid = s.items.find((i) => i.typeId === 'keg_rack').uid;
      const list = mins.flatMap((m, slot) => (m === null ? [] : [{ rackUid, slot, drink: 'root_ale', mugs: 6, startedAt: Date.now() - m * 60000 }]));
      api.commit({ ...s, tavern: { ...s.tavern, casks: list } });
      await tavern.store.refresh();
    }, mins);
    await casks([null, null, null]);
    await page.waitForTimeout(1200);
    await shot('cellar-1-empty');
    await casks([2, 60, 200]);
    await page.waitForTimeout(1500);
    await shot('cellar-2-stages');
    await casks([2, null, null]);
    const p = await page.evaluate(() => {
      const { view, rig, api } = window.__ph3d;
      const m = view.model(api.state.items.find((i) => i.typeId === 'keg_rack').uid);
      return rig.toScreen(m.localToWorld(view.topOf(m.userData.uid ?? api.state.items.find((i) => i.typeId === 'keg_rack').uid).clone().set(-0.5, 0.38, 0.36)));
    });
    await (touch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
    await page.locator('.cask-panel:visible').waitFor({ timeout: 15000 });
    await page.waitForTimeout(600);
    await shot('card-1-fresh');
    await casks([60, null, null]);
    await page.waitForTimeout(400);
    await shot('card-2-aged');
    await casks([200, null, null]);
    await page.waitForTimeout(400);
    await shot('card-3-best');
    report.card = await page.locator('.cask-panel .cask-card').allInnerTexts();
    await page.locator('.cask-panel').getByText('Collect', { exact: true }).click();
    await page.waitForTimeout(700);
    await shot('card-4-fill');
    report.bag = await page.evaluate(() => window.__ph3d.api.state.player.materials.root_ale_vintage ?? 0);
    report.fill = await page.locator('.cask-panel .cask-card').allInnerTexts();
    await page.evaluate(() => window.__ph3d.tavern.panels.panels.close());
    await casks([2, 60, 200]);
    await page.waitForTimeout(700);
    await page.keyboard.down('c');
    await page.waitForTimeout(700);
    await page.keyboard.up('c');
    await page.waitForTimeout(900);
    await shot('cellar-3-turned');
    // The casks stir: bubbles and one glint within 15 s; a stage reached while you stand there glints at once.
    report.stir = await page.evaluate(async () => {
      const { view } = window.__ph3d;
      const star = view.group.children.find((o) => o.isMesh && o.geometry.type === 'ShapeGeometry');
      let glints = 0;
      let was = false;
      const t0 = performance.now();
      while (performance.now() - t0 < 15000) {
        await new Promise((r) => requestAnimationFrame(r));
        if (star.visible && !was) glints++;
        was = star.visible;
      }
      return { glints };
    });
    await casks([29.98, null, null]);
    await page.waitForFunction(() => window.__ph3d.view.group.children.find((o) => o.isMesh && o.geometry.type === 'ShapeGeometry').visible, null, { timeout: 6000 }).then(() => { report.turn = true; }, () => { report.turn = false; });
    await page.waitForTimeout(250);
    await shot('cellar-4-turn');
  }
} catch (e) {
  report.fail = String(e);
  await shot('fail');
}
console.log(JSON.stringify({ ...report, errors }, null, 1));
await browser.close();
