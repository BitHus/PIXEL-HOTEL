// CARRY IT YOURSELF (27 Dec): dragging from the bag to a slot and back at the taps, and the hammer at the forge, with real touches (or the mouse from
// 1000 px wide). node e2e/tools/station-drag-27dec.mjs <port> <outdir> [taps|forge]   (VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4931', out = 'tools/out/counter-forge', only = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const touch = vw < 1000;
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: touch, isMobile: touch, deviceScaleFactor: Number(process.env.DPR ?? 1) })).newPage();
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
const move = (p) => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y }] }) : page.mouse.move(p.x, p.y);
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
/** Press, move in steps, and call `half` just before letting go. */
const dragTo = async (a, b, half, still = 0, steps = 8) => {
  await down(a);
  await wait(still || 16);
  for (let i = 1; i <= steps; i++) { await move({ x: a.x + ((b.x - a.x) * i) / steps, y: a.y + ((b.y - a.y) * i) / steps }); await wait(16); }
  await half?.();
  await up();
};
const slot = (i) => mid(`${S} .sb-slot[data-slot="${i}"]`);
const lit = () => page.evaluate(() => ({ can: [...document.querySelectorAll('.sb-slot.can')].map((x) => x.dataset.slot), over: document.querySelector('.sb-slot.over')?.dataset.slot ?? null, bag: !!document.querySelector('.sb-sheet.over'), pics: document.querySelectorAll('.sb-drag').length }));
const state = () => page.evaluate(() => { const { api, panels, me } = window.__ph3d; return { taps: api.state.tavern.taps.map((x) => `${x.slot}:${x.drink}:${x.mugs}`), bag: api.state.player.materials, gems: api.state.player.wallet.gems, open: panels.open, at: me.pos }; });
const boxes = () => page.evaluate(() => [...document.querySelectorAll('.station-bag:not([hidden]) :is(button)')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }).filter(([w, h]) => w < 44 || h < 44));

try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&square=1&hour=${process.env.HOUR ?? 12}`, { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await wait(1500);
  if (only !== 'forge') {
    const many = Object.fromEntries(['dirt', 'stone', 'wood', 'turnip', 'potato', 'carrot', 'turnip_seed', 'potato_seed', 'carrot_seed', 'copper_ore', 'iron_ore', 'silver_ore', 'copper_bar', 'iron_bar', 'potato_stew', 'carrot_soup', 'barley', 'honey', 'hops', 'grapes', 'apple', 'flour', 'bread', 'sand', 'grass', 'clay', 'coal', 'gold_ore', 'cobalt_ore', 'silver_bar', 'gold_bar', 'mushroom', 'pumpkin', 'onion', 'cabbage', 'wheat', 'berries', 'egg', 'milk'].map((k) => [k, 3]));
    await give({ ...many, root_ale: 30, sweetmead: 9 }, { taps: [] });
    const tapAt = () => page.evaluate(() => { const { view, rig, api } = window.__ph3d; const it = api.state.items.find((i) => i.typeId === 'tap_stand'); const m = view.model(it.uid); return rig.toScreen(m.localToWorld(m.position.clone().set(0, 0.5, 0))); });
    await tap(await tapAt());
    await page.waitForSelector(S, { timeout: 9000 }).catch(async () => { await wait(1500); await tap(await tapAt()); await page.waitForSelector(S, { timeout: 9000 }); });
    await wait(1500);
    await shot('open');
    log('line', await line(), 'small', await boxes());
    const ale = await mid(item('root_ale'));
    await dragTo(ale, await slot(1), async () => { log('over slot 1', await lit()); await shot('drag'); });
    await wait(500);
    log('ale in 1?', (await state()).taps, await lit());
    await shot('in');
    await dragTo(await mid(item('sweetmead')), { x: vw / 2, y: 90 }, async () => { log('nowhere', await lit()); await shot('nowhere'); });
    await wait(400);
    log('mead stays', (await state()).taps, (await state()).bag.sweetmead, await lit());
    await dragTo(await mid(item('sweetmead')), await slot(1), async () => log('mead on ale', await lit()));
    await wait(400);
    log('refused', (await state()).taps);
    await dragTo(await slot(1), await mid(item('stone')), async () => { log('to bag', await lit()); await shot('back-drag'); });
    await wait(600);
    log('taken back', (await state()).taps, (await state()).bag.root_ale);
    await shot('back');
    await tap(await mid(item('root_ale')));
    await wait(500);
    log('tap still fills', (await state()).taps);
    await down(await mid(item('sweetmead'))); await wait(480); await up(); await wait(500);
    log('hold still fills', (await state()).taps);
    const top = () => page.evaluate(() => { const g = document.querySelector('.station-bag:not([hidden]) .sb-grid'); return [Math.round(g.scrollTop), g.scrollHeight - g.clientHeight]; });
    const g = await page.locator(`${S} .sb-grid`).boundingBox();
    const [before, was] = [await top(), (await state()).taps];
    if (touch) {
      const from = await mid(item('stone'));
      await dragTo({ x: from.x, y: g.y + g.height - 20 }, { x: from.x, y: g.y + 15 }, null, 0, 6);
      await wait(700);
      log('swipe on a dim item', before, await top());
      await page.evaluate(() => { document.querySelector('.station-bag:not([hidden]) .sb-grid').scrollTop = 0; });
      // Everything fits: the first item is lit, and the bag still scrolls from it.
      await tap(await slot(0)); await wait(700);
      const a = await mid(item('root_ale'));
      await dragTo({ x: a.x, y: a.y + 14 }, { x: a.x, y: g.y + 3 }, null, 0, 5);
      await wait(600);
      log('swipe on a lit item inside the bag', await top(), (await state()).taps, 'was', was);
    } else {
      await page.mouse.move(g.x + 60, g.y + 60); await page.mouse.wheel(0, 120); await wait(300);
      log('wheel', before, await top());
    }
    await page.keyboard.press('Escape');
    await wait(400);
  }
  if (only !== 'taps') {
    await give({ copper_ore: 17, iron_ore: 7, dirt: 12, copper_bar: 1, silver_ore: 2 });
    await page.evaluate(() => dispatchEvent(new CustomEvent('pb-square-go')));
    await page.waitForFunction(() => window.__ph3d.places.square()?.inSquare, null, { timeout: 30000 });
    await wait(3000);
    const root = process.cwd().replaceAll('\\', '/');
    await page.evaluate(async (root) => { const sh = await import(`/@fs/${root}/shared/src/square.ts`); window.__anvil = sh.getStall('square_anvil').cell; const { api, me } = window.__ph3d; me.follow(await api.walk(sh.stallFront('square_anvil'))); }, root);
    await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 40000 });
    await wait(1000);
    await tap(await page.evaluate(() => { const { rig } = window.__ph3d; const V = rig.camera.position.constructor; return rig.toScreen(new V(window.__anvil.c + 1.2, 0.8, window.__anvil.r + 1.9)); }));
    await page.waitForSelector('.stall-forge', { timeout: 15000 });
    await tap(await mid('.stall-forge'));
    await page.waitForSelector(S, { timeout: 5000 });
    await wait(1700);
    await shot('forge-open');
    log('stands', await page.evaluate(() => { const { me } = window.__ph3d; const a = window.__anvil; return { x: me.pos.x / 32 - a.c, z: me.pos.y / 32 - a.r, held: me.c.held }; }));
    await dragTo(await mid(item('copper_ore')), await slot(0), async () => { log('ore over', await lit()); await shot('ore-drag'); });
    // A film of the blows: what the canvas shows every 1/20 s.
    const film = Number(process.env.FILM ?? 10);
    for (let i = 0; i < film; i++) { await shot(`blow${i}`); }
    await wait(900);
    log('one bar', (await state()).bag, await page.evaluate(() => window.__ph3d.me.c.gestureNow));
    const ore = await mid(item('copper_ore'));
    for (let i = 0; i < 6; i++) { await tap(ore, 30); await wait(60); }
    await wait(500);
    log('six quick', (await state()).bag, await page.evaluate(() => window.__ph3d.me.c.gestureNow));
    await dragTo(await slot(1), await mid(item('dirt')), async () => log('forge slot is no store', await lit()));
    await wait(3000);
    await page.keyboard.press('Escape');
    await wait(300);
    log('closed', await page.evaluate(() => [window.__ph3d.me.c.held, window.__ph3d.me.c.gestureNow]));
    await shot('closed');
  }
} catch (e) { await shot('FAIL'); log('FAIL', String(e)); }
log('errors', errors);
await browser.close();
