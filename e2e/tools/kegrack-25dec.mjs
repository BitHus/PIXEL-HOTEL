// THE BIG CASKS (25 Dec): two loose casks and a rack in the cellar from four sides, a tap on each, and their pictures in the bag.
// node e2e/tools/kegrack-25dec.mjs <port> <outdir>   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5497', out = 'tools/out/kegrack'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 })).newPage();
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
    api.commit({ ...api.state, player: { ...api.state.player, staged: false, level: 20, wallet: { ...api.state.player.wallet, gems: 90000 }, materials: { ...api.state.player.materials } } });
    await api.buildCellar();
  });
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
  await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 25000 });
  await page.waitForTimeout(2500);
  // The two loose casks a new cellar starts with, a bought rack beside them, the doll next to it. Every stage once.
  await page.evaluate(async () => {
    const { api } = window.__ph3d;
    const cellar = api.state.player.cellarRoomId;
    if (!(await api.buyCatalog('keg_rack')) || !(await api.buyCatalog('cellar_cask'))) throw new Error('not for sale');
    const rack = api.state.items.find((i) => i.typeId === 'keg_rack');
    const loose = api.state.items.filter((i) => i.typeId === 'cellar_cask');
    const min = 60_000;
    const cask = (rackUid, slot, ago) => ({ rackUid, slot, drink: 'root_ale', mugs: 5, startedAt: Date.now() - ago * min });
    const bag = { ...api.state.player.materials, root_ale: 9 };
    api.commit({
      ...api.state,
      player: { ...api.state.player, materials: bag, skills: { ranks: { cellar_racks: 1 }, respecs: 0 } },
      items: api.state.items.map((i) => (i === rack ? { ...i, roomId: cellar, x: 192, y: 32, facing: 'down' } : i)),
      tavern: { ...api.state.tavern, casks: [cask(loose[0].uid, 0, 40), cask(rack.uid, 0, 1), cask(rack.uid, 1, 40), cask(rack.uid, 3, 2000)] },
    });
  });
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'cellar' || window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  if (await page.evaluate(() => window.__ph3d.view.room.kind === 'shop')) {
    await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
    await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 25000 });
    await page.waitForTimeout(2500);
  }
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(700);
    await shot(`side-${i}`);
    await page.keyboard.down('c');
    await page.waitForTimeout(1000);
    await page.keyboard.up('c');
  }
  // A tap on the empty loose cask, then on the upper cask of the rack: each opens its own panel.
  for (const [name, typeId, k, y] of [['loose', 'cellar_cask', 1, 0.7], ['rack', 'keg_rack', 0, 1.6]]) {
    const at = await page.evaluate(({ typeId, k, y }) => {
      const { view } = window.__ph3d;
      const m = view.model(window.__ph3d.api.state.items.filter((i) => i.typeId === typeId)[k].uid);
      const cam = window.__ph3d.camera ?? window.__ph3d.stage?.camera ?? window.__ph3d.rig?.camera;
      if (!cam) return { keys: Object.keys(window.__ph3d) };
      const v = m.localToWorld(m.position.clone().set(0, y, 0.58)).project(cam);
      return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
    }, { typeId, k, y });
    console.log(name, JSON.stringify(at));
    if (at.x === undefined) continue;
    if (touch) await page.touchscreen.tap(at.x, at.y);
    else await page.mouse.click(at.x, at.y);
    await page.waitForTimeout(3500);
    await shot(`tap-${name}`);
    console.log(name, await page.evaluate(() => [...document.querySelectorAll('.cask-panel')].map((p) => `${p.querySelector('h2')?.textContent} | ${[...p.querySelectorAll('.cask-head')].map((b) => b.getAttribute('aria-label')).join(' ; ')} | on ${[...p.querySelectorAll('.cask-head')].findIndex((b) => b.classList.contains('on'))}`)));
    if (name === 'rack') {
      await page.getByRole('button', { name: 'All casks' }).click();
      await page.waitForTimeout(600);
      await shot('ledger');
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    if (name !== 'loose') continue;
    // The doll stands at the cask now: a close look from four sides.
    await page.evaluate(() => window.__ph3d.rig.zoomBy(2));
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(700);
      await shot(`near-${i}`);
      await page.keyboard.down('c');
      await page.waitForTimeout(1000);
      await page.keyboard.up('c');
    }
    await page.evaluate(() => window.__ph3d.rig.zoomBy(0.5));
    await page.waitForTimeout(500);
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
