// THE SET PIECES (27 Dec): box bed, settles, glazed table and sweet shelf in the hotel suite from four sides, sitting, lying, and the bag.
// node e2e/tools/set-pieces-27dec.mjs <port> <outdir>   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '5611', out = 'tools/out/set'] = process.argv.slice(2);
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
const PIECES = ['box_bed', 'sweetheart_settle', 'jelly_settle', 'glazed_table', 'bonbon_shelf'];
/** The middle of these pieces in the middle of the screen. */
const centre = async (types) => {
  for (let n = 0; n < 3; n++) {
    await page.evaluate(([types, x, y]) => {
      const { view, rig } = window.__ph3d;
      const at = view.items.filter((i) => types.includes(i.typeId)).map((i) => rig.toScreen(view.topOf(i.uid).clone()));
      const mid = (k) => (Math.min(...at.map((p) => p[k])) + Math.max(...at.map((p) => p[k]))) / 2;
      rig.pan(x - mid('x'), y - mid('y'), true);
    }, [types, vw / 2, vh * 0.42]);
    await page.waitForTimeout(60);
  }
};
const turnRound = async (name, types) => {
  for (let i = 0; i < 4; i++) {
    await page.waitForTimeout(500);
    await centre(types);
    await shot(`${name}-${i}`);
    await page.keyboard.down('c');
    await page.waitForTimeout(1000);
    await page.keyboard.up('c');
  }
};
/** A tap on the piece, then the walk and the pose. */
const use = async (typeId) => {
  await centre([typeId]);
  const p = await page.evaluate((id) => {
    const { view, rig } = window.__ph3d;
    const q = view.topOf(view.items.find((i) => i.typeId === id).uid).clone();
    q.y -= 0.5;
    return rig.toScreen(q);
  }, typeId);
  await (touch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  await page.waitForTimeout(4500);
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
    const spare = bag.map((typeId, k) => ({ uid: s.nextUid + k, typeId, ownerId: s.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null }));
    api.commit({ ...s, nextUid: s.nextUid + bag.length, player: { ...s.player, staged: false }, items: [...s.items, ...spare] });
  }, [...PIECES, ...PIECES, 'market_scales']);
  await page.reload();
  await page.waitForFunction(() => window.__ph3d?.view?.room.kind === 'shop', null, { timeout: 90000 });
  await page.waitForTimeout(2500);
  await page.keyboard.press('i');
  await page.waitForTimeout(1200);
  await shot('bag');
  await page.keyboard.press('Escape');
  log.push(...await page.evaluate(async () => {
    const a = window.__ph3d.api;
    const hotel = a.state.rooms.find((r) => r.kind === 'hotel');
    await a.enterRoom(hotel.id);
    const res = [];
    const put = async (typeId, x, y) => {
      const uid = a.state.items.find((i) => i.typeId === typeId && i.roomId === null)?.uid;
      const spots = [];
      for (let yy = 32; yy <= hotel.h; yy += 16) for (let xx = 16; xx < hotel.w; xx += 16) spots.push([xx, yy]);
      spots.sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y));
      for (const [xx, yy] of spots) if ((await a.placeItem(uid, { center: { x: xx, y: yy }, facing: 'down', snap: true })) !== null) return res.push([typeId, true]);
      return res.push([typeId, false]);
    };
    for (const [id, x, y] of [['box_bed', 80, 112], ['bonbon_shelf', 176, 80], ['sweetheart_settle', 176, 144], ['glazed_table', 176, 208], ['jelly_settle', 80, 224]]) await put(id, x, y);
    // Something of the player's own on the table: it must stand on the sugar.
    const t = a.state.items.find((i) => i.typeId === 'glazed_table' && i.roomId !== null);
    const uid = a.state.items.find((i) => i.typeId === 'market_scales' && i.roomId === null).uid;
    for (const dx of [0, -12, 12]) if ((await a.placeItem(uid, { center: { x: t.x + dx, y: t.y - 16 }, facing: 'down', snap: true })) !== null) break;
    res.push(['scales on table', a.state.items.find((i) => i.uid === uid).onItemUid === t.uid]);
    return res;
  }));
  await page.evaluate(async () => { const { api, places } = window.__ph3d; await places.open(api.state.rooms.find((r) => r.kind === 'hotel').id); });
  await page.waitForTimeout(4000);
  await page.evaluate(() => window.__ph3d.rig.zoomBy(1.15));
  await turnRound('suite', PIECES);
  await page.evaluate(() => window.__ph3d.rig.zoomBy(1.6));
  for (const id of PIECES) await turnRound(id, [id]);
  for (const [name, id] of [['sit', 'sweetheart_settle'], ['lie', 'box_bed']]) {
    await use(id);
    await turnRound(name, [id]);
  }
} catch (e) {
  errors.push(String(e));
  await shot('fail');
}
console.log(JSON.stringify({ log, errors }));
await browser.close();
