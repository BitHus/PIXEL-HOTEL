// THE TAVERN LOOP WITH REAL TOUCHES (1 Jan): cook, brew, refill, serve; each tap logs how long until the first answer and what it was.
// node e2e/tools/tavern-loop-01jan.mjs <port> <outdir>   (ONLY=cook,brew,...; VP=WxH)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const [port = '5391', out = 'tools/out/tt'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const only = process.env.ONLY?.split(',');
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: true, isMobile: vw < 1000 })).newPage();
const cdp = await page.context().newCDPSession(page);
page.on('pageerror', (e) => console.log('PAGE ERROR', String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
const wait = (ms) => page.waitForTimeout(ms);
let n = 0;
const shot = (name) => page.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.png` });
const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
const spot = (type, k = 0, y = 0.6) => page.evaluate(([type, k, y]) => { const { view, rig, api } = window.__ph3d; const m = view.model(api.state.items.filter((i) => i.typeId === type && i.roomId === view.room.id)[k].uid); return rig.toScreen(m.localToWorld(m.position.clone().set(0, y, 0))); }, [type, k, y]);
const mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return b && { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
const still = async () => { await wait(250); await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 30000 }); await wait(250); };
/** Starts watching: each change of the answer signals, with the ms since the finger came down. */
const watch = () => page.evaluate(() => {
  const read = () => { const { me, panels, tavern: t } = window.__ph3d; return JSON.stringify({ toast: [...document.querySelectorAll('.toast')].filter((x) => x.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((x) => x.innerText.replace(/\n/g, ' ')).join(' | '), walking: me.c.walking, panel: panels.open, sheets: [...document.querySelectorAll('.brew-row, .station-bag, .stir3d, .pour3d, .chop3d')].filter((x) => x.checkVisibility({ visibilityProperty: true })).map((x) => x.className).join(','), pour: !!t.pour.state, close: t.closeUp, tray: t.store.view.tray.length, queue: t.store.view.serveQueue.length }); };
  const w = (window.__w = { t0: null, log: [], last: read(), on: true });
  addEventListener('pointerdown', () => (w.t0 ??= performance.now()), { capture: true, once: true });
  const tick = () => { if (!w.on) return; const s = read(); if (s !== w.last) { const a = JSON.parse(w.last), b = JSON.parse(s); const d = Object.fromEntries(Object.keys(b).filter((k) => a[k] !== b[k]).map((k) => [k, b[k]])); w.log.push([w.t0 === null ? -1 : Math.round(performance.now() - w.t0), d]); w.last = s; } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
const done = async (name) => { const l = await page.evaluate(() => { window.__w.on = false; return window.__w.log; }); log(`  [${name}]`); for (const [ms, d] of l) log('    ', String(ms), d); };
const tap = async (p, name, ms = 2500, hold = 50) => { if (!p) return log('NO SPOT', name); await watch(); await touch('touchStart', p); await wait(hold); await touch('touchEnd'); await wait(120); await shot(`${name}-at120`); await wait(ms); await done(name); await shot(name); };
const set = (materials, tavern = {}, player = {}) => page.evaluate(async ([materials, tavern, player]) => {
  const { api, tavern: t } = window.__ph3d; const s = api.state;
  api.commit({ ...s, player: { ...s.player, ...player, materials }, tavern: { ...s.tavern, ...tavern } });
  await t.store.refresh();
}, [materials, tavern, player]);
const state = () => page.evaluate(() => { const { api, panels } = window.__ph3d; const t = api.state.tavern; return { brews: t.brews, cooks: t.cooks, taps: t.taps, stash: t.stash, tray: t.tray, bag: Object.fromEntries(Object.entries(api.state.player.materials).filter(([, v]) => v)), open: panels.open, guests: t.guests.map((g) => [g.id, g.phase, g.order?.item]) }; });
const step = async (name, f) => { if (only && !only.includes(name)) return; log('---', name); try { await f(); } catch (e) { await shot(`FAIL-${name}`); log('FAIL', name, String(e).slice(0, 300)); } await page.evaluate(() => window.__ph3d.panels.close()); await wait(500); };
const near = async (type, k = 0) => { await page.evaluate(async ([type, k]) => { const { api, me, view } = window.__ph3d; const it = api.state.items.filter((i) => i.typeId === type && i.roomId === view.room.id)[k]; for (const [dx, dy] of [[0, 90], [60, 70], [-60, 70], [0, 60], [60, 0], [-60, 0], [0, 40]]) { const path = await api.walk({ x: it.x + dx, y: it.y + dy }); if (path?.length) { me.follow(path); break; } } }, [type, k]); await still(); await wait(1200); };
const head = (i = 0) => page.evaluate((i) => { const { tavern: t, rig, me } = window.__ph3d; const g = t.store.view.guests.filter((x) => x.phase === 'order' && x.order)[i]; return g ? rig.toScreen(me.c.root.position.clone().set(g.x / 32, 1.1, g.y / 32)) : null; }, i);
const empty = { brews: [], cooks: [], taps: [], stash: [], tray: [], serveQueue: [], lastLoaded: {}, guests: [], open: false };
const crops = { turnip: 12, potato: 12, carrot: 8, beet: 4, barley: 4 };
try {
  await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=20`, { timeout: 120000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 120000 });
  await wait(3000);
  log(await page.evaluate(() => window.__ph3d.api.state.items.filter((i) => i.roomId === window.__ph3d.view.room.id).map((i) => `${i.typeId}@${i.x},${i.y}`)));
  const tap0 = await page.evaluate(() => window.__ph3d.api.state.items.find((i) => i.typeId === 'tap_stand').uid);
  await step('brew', async () => {
    await set(crops, empty);
    await tap(await spot('brewing_barrel'), 'brew-tap', 3000);
    await tap(await mid('.brew-row .br-item[data-id="root_ale"]'), 'brew-pick', 2000);
    await tap(await spot('brewing_barrel'), 'brew-busy', 1000);
    const s = await state();
    await set(s.bag, { brews: s.brews.map((b) => ({ ...b, readyAt: Date.now() - 1000 })) });
    await wait(3000);
    await tap(await spot('brewing_barrel'), 'brew-collect', 2000);
    log(await state());
  });
  await step('tapfill', async () => {
    await set({ root_ale: 7, carrot_cider: 4 }, empty);
    await tap(await spot('tap_stand', 0, 0.3), 'fill-open', 2500);
    await tap(await mid('.station-bag:not([hidden]) .sb-item'), 'fill-item', 2500);
    log(await state());
  });
  await step('cook', async () => {
    await set(crops, empty);
    await near('stove');
    await tap(await spot('stove'), 'cook-tap', 3500);
    log(await page.evaluate(() => [...document.querySelectorAll('#ui button')].filter((b) => b.checkVisibility({ visibilityProperty: true })).map((b) => [b.className, b.closest('[data-food]')?.dataset.food ?? '', b.innerText.replace(/\n/g, ' ').slice(0, 40)].join('/'))));
    const go = page.locator('[data-food="potato_stew"] button').last();
    await go.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
    const b = await go.boundingBox({ timeout: 4000 });
    await tap({ x: b.x + b.width / 2, y: b.y + b.height / 2 }, 'cook-go', 2000);
    for (let i = 0; i < 6; i++) { await wait(900); await shot('cook-after'); }
    log(await state());
    await tap(await spot('stove'), 'cook-busy', 1500);
    const s = await state();
    await set(s.bag, { cooks: s.cooks.map((b) => ({ ...b, readyAt: Date.now() - 1000 })) });
    await wait(1500); await shot('cook-ready');
    await tap(await spot('stove'), 'cook-collect', 2500);
    log(await state());
    await tap(await mid('.cooking-panel .primary, .panel-frame:not([hidden]) .btn.primary'), 'cook-collected', 1500);
    const btn = page.locator('.toast button').first();
    if (await btn.count()) { log('press', await btn.innerText()); await btn.tap(); await wait(5000); await shot('cook-carried'); log(await state()); }
  });
  await step('stash', async () => {
    await set({ potato_stew: 4 }, empty);
    const t = await page.evaluate(() => window.__ph3d.api.state.items.find((i) => /hatch|food_counter/.test(i.typeId))?.typeId);
    log('counter', t);
    if (!t) return;
    await tap(await spot(t, 0, 0.5), 'stash-open', 2500);
    await tap(await mid('.station-bag:not([hidden]) .sb-item'), 'stash-item', 2500);
    log(await state());
  });
  await step('serve', async () => {
    await set({ root_ale: 2 }, { ...empty, nextGuestInMs: 500, open: true, taps: [{ standUid: tap0, slot: 0, drink: 'root_ale', mugs: 5 }] }, {});
    await page.waitForFunction(() => window.__ph3d.api.state.tavern.guests.some((g) => g.phase === 'order' && g.order && !g.order.riddle), null, { timeout: 150000 });
    await near('tap_stand'); await shot('serve-order');
    log(await state());
    const head = () => page.evaluate(() => { const { tavern: t, rig } = window.__ph3d; const v = t.guideGuest(); return v && rig.toScreen(v); });
    await tap(await head(), 'serve-guest', 4000);
    for (const q of [{ x: 250, y: 420 }, { x: 60, y: 600 }, { x: 330, y: 300 }]) await tap(q, 'serve-quicktap', 400, 40);
    log('after quick taps (panel must be null):', (await state()).open);
    await watch(); const p = { x: 180, y: 420 }; await touch('touchStart', p);
    await wait(600); await shot('serve-pouring'); await wait(900); await touch('touchEnd'); await wait(2500); await done('pour'); await shot('serve-poured');
    log(await state());
    const h0 = await head(); await tap(h0, 'serve-carry', 300); await tap(await head(), 'serve-carry-again', 5000);
    log(await state());
  });
  await step('busy', async () => {
    await page.evaluate(async () => {
      const { api, view, build, tavern: t } = window.__ph3d; const s = api.state; let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
      const table = s.items.find((i) => i.typeId === 'table' && i.roomId === s.tavern.roomId), chair = s.items.find((i) => i.typeId === 'chair' && i.roomId === s.tavern.roomId);
      const extra = [[0, 96], [176, 0], [176, 96]].flatMap(([dx, dy]) => [{ ...table, uid: uid++, x: table.x + dx, y: table.y + dy }, { ...chair, uid: uid++, x: chair.x + dx, y: chair.y + dy }]);
      api.commit({ ...s, player: { ...s.player, nextUid: uid }, items: [...s.items, ...extra] });
      const items = await api.getItems(); view.setItems(items); build.setItems(items); t.itemsMoved(); await t.store.refresh();
    });
    const hatch = await page.evaluate(() => window.__ph3d.api.state.items.find((i) => i.typeId === 'serving_hatch').uid);
    await set({ root_ale: 2, turnip: 4 }, { ...empty, renown: 4000, nextGuestInMs: 500, open: true, taps: [{ standUid: tap0, slot: 0, drink: 'root_ale', mugs: 5 }, { standUid: tap0, slot: 1, drink: 'carrot_cider', mugs: 5 }], stash: [{ pieceUid: hatch, slot: 0, dish: 'potato_stew', plates: 2 }] }, { seen: { root_ale: 9, potato_stew: 3 } });
for (let k = 0; k < 20; k++) { await page.evaluate(() => { const { api } = window.__ph3d; const t = api.state.tavern; if (t.nextGuestInMs > 1000) api.commit({ ...api.state, tavern: { ...t, nextGuestInMs: 500 } }); }); await wait(4000); const g = (await state()).guests; log('guests', g); if (g.filter((x) => x[1] === 'order').length >= 3) break; }
    await near('tap_stand'); await shot('busy-orders'); log(await state());
    await tap(await head(0), 'busy-g0', 300);
    await tap(await head(1), 'busy-g1', 300);
    await tap(await head(2), 'busy-g2', 2500);
    log(await state()); await shot('busy-a');
    for (let r = 0; r < 5; r++) {
      if (await page.evaluate(() => !!window.__ph3d.tavern.pour.state)) { await watch(); await touch('touchStart', { x: 180, y: 720 }); await wait(1450); await touch('touchEnd'); await wait(1500); await done('busy-pour' + r); await shot('busy-pour'); }
      else await wait(2500);
      log(await state());
    }
    await wait(1500);
    for (let r = 0; r < 4; r++) { const p = await mid('.orders-chip'); if (!p) break; await tap(p, 'busy-chip' + r, 400); const q = await mid('.orders-chip'); if (q) await tap(q, 'busy-again' + r, 4000); log(await state()); }
  });
  await step('cask', async () => {
    await page.evaluate(async () => {
      const { api, view, build, tavern: t } = window.__ph3d; const s = api.state; const uid = Math.max(...s.items.map((i) => i.uid)) + 1;
      const b = s.items.find((i) => i.typeId === 'brewing_barrel');
      api.commit({ ...s, player: { ...s.player, nextUid: uid + 1 }, items: [...s.items, { ...b, uid, typeId: 'keg_rack', x: b.x, y: b.y + 176 }] });
      const items = await api.getItems(); view.setItems(items); build.setItems(items); t.itemsMoved(); await t.store.refresh();
    });
    await set({ root_ale: 9, turnip: 2 }, empty);
    await near('keg_rack');
    await tap(await spot('keg_rack'), 'cask-open', 1800);
    await tap(await mid('.station-bag:not([hidden]) .sb-item'), 'cask-fill', 1200);
    await tap(await mid('.station-bag:not([hidden]) .sb-item'), 'cask-fill2', 3500);
    log(await state());
  });
  await step('change', async () => {
    await set(crops, empty);
    const f = await page.evaluate(() => { const { rig, me } = window.__ph3d; return rig.toScreen(me.c.root.position.clone().add({ x: 2, y: 0, z: 3 })); });
    await tap(await spot('stove'), 'chg-stove', 250);
    await tap(await spot('brewing_barrel'), 'chg-barrel', 3500);
    await page.evaluate(() => window.__ph3d.panels.close());
    await tap(f, 'chg-floor', 300);
    await tap(await spot('stove'), 'chg-stove2', 3500);
  });
} catch (e) { log(String(e)); await shot('fail'); }
await browser.close();
