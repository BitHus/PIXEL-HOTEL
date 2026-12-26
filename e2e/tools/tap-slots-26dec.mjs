// POUR IN THE WORLD + SLOT AND BAG (26 Dec), played with real touches (or the mouse from 1000 px wide).
// node e2e/tools/tap-slots-26dec.mjs <port> <outdir> [taps|casks]   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4895', out = 'tools/out/tap-slots', only = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch })).newPage();
const cdp = await page.context().newCDPSession(page);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
let n = 0;
const shot = (name) => page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}-${vw}.png` });
const down = (p) => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }) : page.mouse.move(p.x, p.y).then(() => page.mouse.down());
const up = () => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up();
const tap = async (p) => { await down(p); await page.waitForTimeout(50); await up(); };
const wait = (ms) => page.waitForTimeout(ms);
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const set = (part) => page.evaluate(async (part) => {
  const { api, tavern } = window.__ph3d;
  const s = api.state;
  const uid = s.items.find((i) => i.typeId === 'tap_stand').uid;
  const { taps, materials, ...rest } = part;
  api.commit({ ...s, player: { ...s.player, ...(materials ? { materials } : {}) }, tavern: { ...s.tavern, ...rest, ...(taps ? { taps: taps.map((t) => ({ standUid: uid, ...t })) } : {}) } });
  await tavern.store.refresh();
}, part);
const tapPoint = (slot) => page.evaluate((slot) => {
  const { view, rig, api } = window.__ph3d;
  const m = view.model(api.state.items.find((i) => i.typeId === 'tap_stand').uid);
  return rig.toScreen(m.localToWorld(m.position.clone().set(slot === 0 ? -0.31 : 0.31, 0.45, 0.05)));
}, slot);
const state = () => page.evaluate(() => { const { api, tavern, panels } = window.__ph3d; const t = api.state.tavern; return { taps: t.taps.map((x) => `${x.slot}:${x.drink}:${x.mugs}`), tray: t.tray.length, queue: t.serveQueue, casks: t.casks.map((c) => `${c.slot}:${c.drink}:${c.mugs}`), bag: api.state.player.materials, open: panels.open, waiting: tavern.pour.waiting }; });
const item = (id) => `.station-bag:not([hidden]) .sb-item[data-id="${id}"]`;

try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  const bag = { root_ale: 30, sweetmead: 4, dirt: 12, stone: 9, turnip: 5 };
  if (only !== 'casks') {
    await set({ taps: [{ slot: 0, drink: 'root_ale', mugs: 9 }], tray: [], materials: bag });
    log('start', await state());
    // 1. a tap on the filled tap: the doll walks there and the gauge stands over the mug
    for (let i = 0; i < 4 && (await tapPoint(0)).x > vw - 40; i++) { await tap({ x: vw * 0.8, y: vh * 0.56 }); await wait(2200); }
    let t0 = Date.now();
    await tap(await tapPoint(0));
    await wait(900);
    await shot('walk');
    log('point', await tapPoint(0), await state());
    await page.waitForSelector('.pour3d:not([hidden]) .pour3d-gauge', { timeout: 20000 }).catch(async () => { await shot('no-gauge'); throw new Error('no gauge'); });
    log('walk + gauge ms', Date.now() - t0);
    await wait(500);
    await shot('wait');
    // 2. hold on the tap, release in the green
    await down(await tapPoint(0));
    for (const f of [250, 300]) { await wait(f); await shot('hold'); }
    await wait(60);
    await up();
    await wait(120);
    await shot('result');
    log('after one', await state());
    // 3. hold again at once: the next mug, no walk
    await wait(500);
    await down(await tapPoint(0));
    await wait(900);
    await shot('second');
    await up();
    await wait(700);
    log('after two', await state());
    // 4. walk on at once
    t0 = Date.now();
    await tap({ x: vw / 2, y: vh * 0.62 });
    await page.waitForFunction(() => window.__ph3d.me.c.walking, null, { timeout: 3000 }).then(() => log('walks on after ms', Date.now() - t0), () => log('DID NOT WALK ON'));
    await wait(1600);
    // 5. the empty tap: its slot with the bag
    await set({ tray: [] });
    await tap(await tapPoint(1));
    await page.waitForSelector('.station-bag:not([hidden])', { timeout: 20000 });
    await wait(500);
    await shot('empty-tap');
    await tap(await mid(item('dirt')));
    await wait(120);
    await shot('no-dirt');
    log('dirt', await page.locator('.station-bag:not([hidden]) .sb-line').innerText());
    await tap(await mid(item('root_ale')));
    await wait(110);
    await shot('fly');
    await wait(500);
    await shot('filled');
    log('filled', await state());
    await tap(await mid('.station-bag:not([hidden]) .sb-slot[data-slot="0"]'));
    await wait(600);
    log('taken back', await state());
    await down(await mid(item('root_ale')));
    await wait(700);
    await up();
    await wait(500);
    log('hold fills all', await state());
    await shot('hold-all');
    await page.keyboard.press('Escape');
    await wait(400);
    log('escape', (await state()).open);
    // 6. hold / right-click on a filled tap from a few steps away
    await page.evaluate(() => window.__ph3d.api.walkTo?.({ x: 200, y: 300 }));
    await tap({ x: vw / 2, y: vh * 0.66 });
    await wait(1800);
    const p = await tapPoint(0);
    if (touch) { await down(p); await wait(750); await up(); } else await page.mouse.click(p.x, p.y, { button: 'right' });
    await wait(500);
    log('hold/right-click opens', (await state()).open);
    await shot('hold-slots');
    await page.keyboard.press('Escape');
    // 7. from the sides
    for (let i = 0; i < 3; i++) {
      await page.keyboard.down('c'); await wait(700); await page.keyboard.up('c');
      await wait(400);
      if (i === 0) { for (let k = 0; k < 6; k++) { const q = await tapPoint(0); if (q.x > 50 && q.x < vw - 50 && q.y < vh * 0.7) break; await page.evaluate(() => { const { api, tavern } = window.__ph3d; const it = api.state.items.find((x) => x.typeId === 'tap_stand'); void tavern; return api.pourAt(it.uid, 0); }); await wait(2500); } await set({ tray: [] }); await tap(await tapPoint(0)); await page.waitForSelector('.pour3d:not([hidden]) .pour3d-gauge', { timeout: 20000 }).catch(() => log('no gauge turned')); }
      await wait(600);
      await shot(`turned${i}`);
    }
  }
  if (only !== 'taps') {
    await page.evaluate(async () => {
      const { api } = window.__ph3d;
      api.commit({ ...api.state, player: { ...api.state.player, staged: false, level: 20, wallet: { ...api.state.player.wallet, gems: 90000 } } });
      await api.buildCellar();
    });
    await set({ materials: { root_ale: 20, sweetmead: 7, dirt: 5, root_ale_aged: 2 } });
    await page.reload();
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    await wait(3000);
    await page.evaluate(() => window.__ph3d.places.walkToDoor('tavern_to_cellar'));
    await page.waitForFunction(() => window.__ph3d.view.room.kind === 'cellar', null, { timeout: 25000 });
    await wait(2500);
    const rack = () => page.evaluate(() => {
      const { view, rig, api } = window.__ph3d;
      const m = view.model(api.state.items.find((i) => (i.typeId === 'cellar_cask' || i.typeId === 'keg_rack') && i.roomId === view.room.id).uid);
      return rig.toScreen(m.localToWorld(m.position.clone().set(0, 0.6, 0)));
    });
    await tap(await rack());
    await page.waitForSelector('.station-bag:not([hidden])', { timeout: 20000 });
    await wait(500);
    await shot('cask-empty');
    await tap(await mid(item('root_ale')));
    await wait(700);
    await shot('cask-filled');
    log('cask filled', await state(), await page.locator('.station-bag:not([hidden]) .sb-slots').innerText());
    await tap(await mid('.station-bag:not([hidden]) .sb-slot:not(.empty)'));
    await wait(700);
    log('cask taken back', await state());
    await tap(await mid(item('root_ale')));
    await wait(700);
    await tap(await mid(item('root_ale_aged')));
    await wait(100);
    log('aged', await page.locator('.station-bag:not([hidden]) .sb-line').innerText());
    await page.keyboard.press('Escape');
    await page.evaluate(async () => {
      const { api, tavern } = window.__ph3d;
      const s = api.state;
      api.commit({ ...s, tavern: { ...s.tavern, casks: s.tavern.casks.map((c) => ({ ...c, startedAt: Date.now() - 300 * 60000 })) } });
      await tavern.store.refresh();
    });
    await wait(1500);
    await shot('cask-ready');
    await tap(await rack());
    await wait(1200);
    log('ready tap', await state());
    await shot('cask-in-bag');
  }
} finally {
  log('errors', errors);
  await browser.close();
}
