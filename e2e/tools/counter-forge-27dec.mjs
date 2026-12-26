// SLOT + BAG at the food counter and the forge (27 Dec), played with real touches (or the mouse from 1000 px wide).
// node e2e/tools/counter-forge-27dec.mjs <port> <outdir> [food|forge]   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4931', out = 'tools/out/counter-forge', only = ''] = process.argv.slice(2);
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
const shot = (name) => page.screenshot({ path: `${out}/${only || 'all'}-${vw}-${String(++n).padStart(2, '0')}-${name}.png` });
const down = (p) => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] }) : page.mouse.move(p.x, p.y).then(() => page.mouse.down());
const up = () => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : page.mouse.up();
const wait = (ms) => page.waitForTimeout(ms);
const tap = async (p, ms = 40) => { await down(p); await wait(ms); await up(); };
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const S = '.station-bag:not([hidden])';
const item = (id) => `${S} .sb-item[data-id="${id}"]`;
const line = () => page.locator(`${S} .sb-line`).innerText();
const give = (materials, tavern = {}) => page.evaluate(async ([materials, tavern]) => {
  const { api, tavern: t } = window.__ph3d;
  const s = api.state;
  api.commit({ ...s, player: { ...s.player, materials, wallet: { ...s.player.wallet, gems: 60 } }, tavern: { ...s.tavern, ...tavern } });
  await t.store.refresh();
}, [materials, tavern]);
const state = () => page.evaluate(() => { const { api, panels, me } = window.__ph3d; return { stash: api.state.tavern.stash.map((x) => `${x.slot}:${x.dish}:${x.plates}`), bag: api.state.player.materials, gems: api.state.player.wallet.gems, open: panels.open, at: me.pos }; });
const boxes = () => page.evaluate(() => [...document.querySelectorAll('.station-bag:not([hidden]) :is(button)')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }).filter(([w, h]) => w < 44 || h < 44));

try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&square=1`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  if (only !== 'forge') {
    await give({ dirt: 12, stone: 9, potato_stew: 7, carrot_soup: 3, root_ale: 5, turnip: 4 }, { stash: [] });
    const hatch = () => page.evaluate(() => {
      const { view, rig, api } = window.__ph3d;
      const it = api.state.items.find((i) => i.typeId === 'serving_hatch' || i.typeId === 'food_counter');
      const m = view.model(it.uid);
      return rig.toScreen(m.localToWorld(m.position.clone().set(0, 0.7, 0)));
    });
    log('counter at', await hatch());
    await page.evaluate(async () => { const { api, me } = window.__ph3d; const it = api.state.items.find((i) => i.typeId === 'serving_hatch' || i.typeId === 'food_counter'); for (const [dx, dy] of [[24, 55], [0, 60], [0, 90], [-80, 60], [80, 60], [0, -90], [-90, 0], [90, 0]]) { const path = await api.walk({ x: it.x + dx, y: it.y + dy }); if (path?.length) { me.follow(path); break; } } });
    await wait(500);
    await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 20000 });
    await wait(900);
    await shot('before');
    log('hatch now', await hatch(), await state(), await page.evaluate(() => { const { api } = window.__ph3d; return api.state.items.filter((i) => /hatch|counter|^bar$|stove|tap_stand/.test(i.typeId)).map((i) => [i.uid, i.typeId, i.x, i.y, i.onItemUid]); }));
    const t0 = Date.now();
    await tap(await hatch());
    await page.waitForSelector(S, { timeout: 5000 });
    log('bag up after ms', Date.now() - t0);
    await wait(150);
    await shot('open-walking');
    await wait(1800);
    await shot('open');
    log('line', await line(), 'small targets', await boxes());
    await tap(await mid(item('dirt')));
    await wait(150);
    log('dirt', await line());
    await shot('no');
    await tap(await mid(item('potato_stew')));
    await wait(130);
    await shot('fly');
    await wait(500);
    log('stew', await state());
    await tap(await mid(item('carrot_soup')));
    await wait(700);
    await shot('filled');
    await tap(await mid(`${S} .sb-slot[data-slot="0"]`));
    await wait(700);
    log('taken back', await state());
    await shot('back');
    await page.keyboard.press('Escape');
    await wait(500);
    await shot('world');
  }
  if (only !== 'food') {
    await give({ copper_ore: 17, iron_ore: 7, dirt: 12, copper_bar: 1, silver_ore: 2 });
    await page.evaluate(() => dispatchEvent(new CustomEvent('pb-square-go')));
    await page.waitForFunction(() => window.__ph3d.places.square()?.inSquare, null, { timeout: 30000 });
    await wait(3000);
    const pin = await page.evaluate(() => Object.keys(window.__ph3d.places.square()));
    log('square', pin);
    const stall = () => page.evaluate(() => { const { rig } = window.__ph3d; const V = rig.camera.position.constructor; return rig.toScreen(new V(window.__anvil.c + 1.2, 0.8, window.__anvil.r + 1.9)); });
    await page.evaluate(async () => { const sh = await import('/@fs/C:/Users/ajren/pb-agent-vaktas/shared/src/square.ts'); window.__anvil = sh.getStall('square_anvil').cell; const { api, me } = window.__ph3d; const f = sh.stallFront('square_anvil'); const path = await api.walk(f); me.follow(path); });
    await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 40000 });
    await wait(1000);
    await tap(await stall());
    await page.waitForSelector('.stall-forge', { timeout: 15000 });
    await wait(300);
    await shot('stall');
    await tap(await mid('.stall-forge'));
    await page.waitForSelector(S, { timeout: 5000 });
    await wait(1600);
    await shot('forge-open');
    log('line', await line(), 'small targets', await boxes());
    const ore = await mid(item('copper_ore'));
    await tap(ore);
    await wait(130);
    await shot('forge-fly');
    await wait(250);
    await shot('forge-work');
    log('one', await state());
    // Quick tapping: six taps on the same spot, 90 ms apart. 14 ore = 4 bars; the last two are refused and never touch the item beside it.
    for (let i = 0; i < 6; i++) { await tap(ore, 30); await wait(60); }
    await wait(700);
    log('six quick', await state(), await line());
    await shot('forge-quick');
    await down(await mid(item('iron_ore')));
    await wait(520);
    await up();
    await wait(600);
    log('hold iron', await state());
    await shot('forge-hold');
    await tap(await mid(item('silver_ore')));
    await wait(120);
    log('silver', await line());
    await tap(await mid(`${S} .sb-more .btn`));
    await wait(500);
    log('gear', (await state()).open);
    await shot('gear');
  }
} catch (e) { await shot('FAIL'); log('FAIL', String(e)); }
log('errors', errors);
await browser.close();
