// THE SHOP PIECES (25 Dec): the food counter on the bar with four dishes, the market pieces in the hotel suite from four sides, and the bag.
// node e2e/tools/shop-pieces-25dec.mjs <port> <outdir>   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5511', out = 'tools/out/shop'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 })).newPage();
const errors = [];
const log = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const shot = (n) => page.screenshot({ path: `${out}/${n}-${vw}.png` });
/** Four sides, with the middle of these pieces held in the middle of the screen. */
const turnRound = async (name, types, zoom = 1.5) => {
  await page.evaluate((z) => window.__ph3d.rig.zoomBy(z), zoom);
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(500);
    for (let n = 0; n < 3; n++) {
      await page.evaluate(([types, x, y]) => {
        const { view, rig } = window.__ph3d;
        const at = view.items.filter((i) => types.includes(i.typeId)).map((i) => rig.toScreen(view.topOf(i.uid).clone()));
        const mid = (k) => (Math.min(...at.map((p) => p[k])) + Math.max(...at.map((p) => p[k]))) / 2;
        rig.pan(x - mid('x'), y - mid('y'), true);
      }, [types, vw / 2, vh * 0.45]);
      await page.waitForTimeout(60);
    }
    await shot(`${name}-${i}`);
    await page.keyboard.down('c');
    await page.waitForTimeout(1000);
    await page.keyboard.up('c');
  }
};
try {
  await page.goto(`http://localhost:${port}/three.html?e2e&stage=0&hour=12`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).dispatchEvent('click');
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2000);
  await page.evaluate((bag) => {
    const { api } = window.__ph3d;
    const s = api.state;
    const taken = new Set(s.items.map((i) => i.onItemUid));
    const bar = s.items.filter((i) => i.typeId === 'bar' && !taken.has(i.uid)).at(-1);
    const uid = s.nextUid;
    const spare = bag.map((typeId, k) => ({ uid: uid + 1 + k, typeId, ownerId: s.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null }));
    api.commit({ ...s, nextUid: uid + 1 + bag.length, player: { ...s.player, staged: false, materials: { ...s.player.materials, roasted_turnip: 7, potato_stew: 6, carrot_soup: 6 } },
      items: [...s.items, { ...bar, uid, typeId: 'food_counter', facing: 'down', onItemUid: bar.uid }, ...spare], tavern: { ...s.tavern, taps: [] } });
  }, ['market_stall', 'market_crate_stack', 'straw_bale', 'market_trade_sign', 'market_price_easel', 'market_banner_pole', 'market_barrel_seat', 'scarecrow', 'pet_basket', 'dice_cup', 'stair_runner', 'brass_post', 'step_block', 'market_scales', 'market_lantern_sign', 'claw_cabinet', 'jelly_settle', 'gumball_chair', 'kings_banner', 'renown_swing_sign']);
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(3000);
  const spot = () => page.evaluate(() => {
    const { view, rig } = window.__ph3d;
    const p = view.topOf(view.items.find((i) => i.typeId === 'food_counter').uid).clone();
    p.y -= 0.15;
    return rig.toScreen(p);
  });
  const p = await spot();
  await (touch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  const panel = page.locator('.stash-panel:visible');
  await panel.waitFor({ timeout: 8000 });
  for (const name of ['Roasted turnip', 'Potato stew', 'Carrot soup']) {
    await panel.locator('.stash-dish', { hasText: name }).first().dispatchEvent('click');
    await page.waitForTimeout(400);
  }
  log.push(['dishes', await page.evaluate(() => window.__ph3d.api.state.tavern.stash.length)]);
  await panel.locator('.panel-close').first().dispatchEvent('click');
  await turnRound('counter', ['food_counter'], 2);
  await page.keyboard.press('i');
  await page.waitForTimeout(1200);
  await shot('bag');
  await page.keyboard.press('Escape');
  log.push(...await page.evaluate(async () => {
    const a = window.__ph3d.api;
    const hotel = a.state.rooms.find((r) => r.kind === 'hotel');
    await a.enterRoom(hotel.id);
    const res = [];
    const want = [['market_stall', 96, 96], ['market_trade_sign', 208, 96], ['market_crate_stack', 48, 160], ['market_price_easel', 160, 160], ['market_barrel_seat', 176, 224], ['pet_basket', 80, 240], ['brass_post', 208, 240], ['market_banner_pole', 272, 128], ['step_block', 128, 272]];
    for (const [typeId, x, y] of want) {
      const uid = a.state.items.find((i) => i.typeId === typeId && i.roomId === null)?.uid;
      const spots = [];
      for (let yy = 32; yy <= hotel.h; yy += 16) for (let xx = 16; xx < hotel.w; xx += 16) spots.push([xx, yy]);
      spots.sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y));
      let ok = false;
      for (const [xx, yy] of spots) if ((ok = (await a.placeItem(uid, { center: { x: xx, y: yy }, facing: 'down', snap: true })) !== null)) break;
      res.push([typeId, ok]);
    }
    return res;
  }));
  await page.evaluate(async () => { const { api, places } = window.__ph3d; await places.open(api.state.rooms.find((r) => r.kind === 'hotel').id); });
  await page.waitForTimeout(4000);
  await page.mouse.move(vw / 2, vh / 2);
  await turnRound('suite', ['market_stall', 'market_trade_sign', 'market_crate_stack', 'market_barrel_seat'], 1.1);
  log.push(['scales on stall', await page.evaluate(async () => {
    const a = window.__ph3d.api;
    const stall = a.state.items.find((i) => i.typeId === 'market_stall' && i.roomId !== null);
    const uid = a.state.items.find((i) => i.typeId === 'market_scales' && i.roomId === null).uid;
    for (const dx of [0, -12, 12, -20, 20]) if ((await a.placeItem(uid, { center: { x: stall.x + dx, y: stall.y - 16 }, facing: 'down', snap: true })) !== null) return a.state.items.find((i) => i.uid === uid).onItemUid === stall.uid;
    return false;
  })]);
  await page.evaluate(() => { const { api, view } = window.__ph3d; view.setRoom(view.room, api.state.items.filter((i) => i.roomId === view.room.id)); });
  await page.waitForTimeout(1200);
  await turnRound('stall-used', ['market_stall'], 1.6);
  // The land: the bale and the scarecrow stand outdoors only.
  log.push(['land', await page.evaluate(async () => {
    const { api: a, places } = window.__ph3d;
    const farm = a.state.rooms.find((r) => r.kind === 'farm');
    if (!farm) return a.state.rooms.map((r) => r.kind);
    await places.open(farm.id);
    const res = [];
    for (const typeId of ['straw_bale', 'scarecrow']) {
      const uid = a.state.items.find((i) => i.typeId === typeId && i.roomId === null).uid;
      let ok = false;
      for (let yy = 32; yy <= farm.h && !ok; yy += 32) for (let xx = 16; xx < farm.w && !ok; xx += 32) ok = (await a.placeItem(uid, { center: { x: xx, y: yy }, facing: 'down', snap: true })) !== null;
      res.push(ok);
    }
    window.__ph3d.view.setRoom?.(farm, a.state.items.filter((i) => i.roomId === farm.id));
    return res;
  })]);
  await page.waitForTimeout(3500);
  await turnRound('land', ['straw_bale', 'scarecrow'], 1.6);
} catch (e) {
  errors.push(String(e));
  await shot('fail');
}
console.log(JSON.stringify({ log, errors }));
await browser.close();
