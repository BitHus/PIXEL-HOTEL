// LESS WALKING FOR NOTHING (28 Dec, plan 625): a busy barrel, brew again, the refill round, saving an order, cooking for the counter, a cask's worth.
// node e2e/tools/tavern-less-walking-28dec.mjs <port> <outdir>   (OLD=1 on an older tree: pictures of the same moments; VP=WxH; ONLY=busy,again,...)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const [port = '4977', out = 'tools/out/less-walking'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const OLD = !!process.env.OLD;
const [vw, vh] = (process.env.VP ?? '360x780').split('x').map(Number);
const only = process.env.ONLY?.split(',');
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: vw, height: vh }, hasTouch: true, isMobile: vw < 1000 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.routeWebSocket(/.*/, () => {});
await page.addInitScript(() => {
  localStorage.setItem('ph3d:updateLettersOff', '1');
  localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true, done: [], skipped: [], bonus: [] }));
});
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${out}/${OLD ? 'old' : 'new'}-${vw}-${name}.png` });
const toast = () => page.evaluate(() => [...document.querySelectorAll('.toast')].filter((t) => t.checkVisibility({ visibilityProperty: true })).map((t) => t.innerText.replace(/\n/g, ' ')).join(' | '));
const press = async (text) => { const b = page.locator('.toast button', { hasText: text }).first(); if (!(await b.count())) return log('NO BUTTON', text, await toast()); await b.tap(); };
const spot = (type, k = 0, y = 0.6) => page.evaluate(([type, k, y]) => { const { view, rig, api } = window.__ph3d; const m = view.model(api.state.items.filter((i) => i.typeId === type && i.roomId === api.state.tavern.roomId)[k].uid); return rig.toScreen(m.localToWorld(m.position.clone().set(0, y, 0))); }, [type, k, y]);
const tapAt = (p) => page.touchscreen.tap(p.x, p.y);
const still = async () => { await wait(300); await page.waitForFunction(() => !window.__ph3d.me.c.walking, null, { timeout: 30000 }); await wait(300); };
/** `f(state)` in the page gives the new tavern and bag. */
const set = (materials, tavern) => page.evaluate(async ([materials, tavern]) => {
  const { api, tavern: t } = window.__ph3d;
  const s = api.state;
  api.commit({ ...s, player: { ...s.player, materials }, tavern: { ...s.tavern, brews: [], cooks: [], taps: [], stash: [], tray: [], serveQueue: [], lastLoaded: {}, ...tavern } });
  await t.store.refresh();
}, [materials, tavern]);
const state = () => page.evaluate(() => { const { api, panels, me } = window.__ph3d; const t = api.state.tavern; return { brews: t.brews, cooks: t.cooks, taps: t.taps, stash: t.stash, bag: api.state.player.materials, open: panels.open, walking: me.c.walking }; });
const step = async (name, f) => { if (only && !only.includes(name)) return; try { log('---', name); await f(); } catch (e) { await shot(`FAIL-${name}`); log('FAIL', name, String(e).slice(0, 300)); } await page.evaluate(() => window.__ph3d.panels.close()); await wait(400); };

await page.goto(`http://127.0.0.1:${port}/three.html?e2e&stage=0&hour=20`, { timeout: 120000 });
await page.getByLabel('Display name').fill('Tess', { timeout: 90000 });
await page.getByText('Open my tavern', { exact: true }).click();
await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 120000 });
await wait(2500);
// A second barrel, stove and a cask, two cells beside the ones that are there (only for these pictures).
const ids = await page.evaluate(async () => {
  const { api, view, build, tavern: t } = window.__ph3d;
  const s = api.state;
  let uid = Math.max(...s.items.map((i) => i.uid)) + 1;
  const room = s.tavern.roomId;
  const barrel = s.items.find((i) => i.typeId === 'brewing_barrel' && i.roomId === room);
  const stove = s.items.find((i) => i.typeId === 'stove' && i.roomId === room);
  const extra = [{ ...barrel, uid: uid++, y: barrel.y + 72 }, { ...barrel, uid: uid++, typeId: 'keg_rack', x: barrel.x, y: barrel.y + 176 }];
  api.commit({ ...s, player: { ...s.player, nextUid: uid }, items: [...s.items, ...extra], tavern: { ...s.tavern, open: false, guests: [] } });
  const items = await api.getItems();
  view.setItems(items); build.setItems(items); t.itemsMoved();
  await t.store.refresh();
  const it = (type) => api.state.items.filter((i) => i.typeId === type && i.roomId === room).map((i) => [i.uid, i.x, i.y]);
  return { barrels: it('brewing_barrel'), stoves: it('stove'), taps: it('tap_stand'), racks: it('keg_rack'), counters: api.state.items.filter((i) => /hatch|food_counter/.test(i.typeId)).map((i) => [i.uid, i.typeId]), me: window.__ph3d.me.pos };
});
log(ids);
const [b1, b2] = ids.barrels.map((x) => x[0]);
const tapUid = ids.taps[0][0];
const counter = ids.counters[0]?.[0];
const crops = { turnip: 12, potato: 12, carrot: 8 };
const soon = 8 * 60_000;

await step('busy', async () => {
  await set(crops, { brews: [{ barrelUid: b1, drink: 'root_ale', readyAt: Date.now() + soon }] });
  await wait(800);
  await tapAt(await spot('brewing_barrel', 0));
  await wait(OLD ? 250 : 250);
  log('250 ms after the tap:', await toast() || '(nothing)', 'walking', (await state()).walking);
  await shot('busy-first');
  if (OLD) { await still(); await wait(400); log('there:', await toast()); await shot('busy'); return; }
  await wait(500);
  await shot('busy');
  await press('Use free barrel');
  await still();
  await wait(600);
  log('free barrel:', (await state()).open);
  await shot('busy-free');
});
await step('again', async () => {
  await set(crops, { brews: [{ barrelUid: b1, drink: 'root_ale', readyAt: Date.now() - 1000 }] });
  await wait(3500);
  await tapAt(await spot('brewing_barrel', 0));
  await still(); await wait(900);
  log('collected:', await toast(), (await state()).bag);
  await shot('again-collected');
  await press('Carry to tap');
  await still(); await wait(1200);
  log('on tap:', await toast());
  await shot('again-ontap');
  if (OLD) return;
  await press('Brew again');
  await still(); await wait(1200);
  log('brewing:', await toast(), (await state()).brews.map((b) => [b.barrelUid, b.drink]), (await state()).bag);
  await shot('again-brewing');
});
await step('round', async () => {
  const lastLoaded = { [`tap:${tapUid}:0`]: 'root_ale', [`tap:${tapUid}:1`]: 'carrot_cider', ...(counter ? { [`stash:${counter}:0`]: 'potato_stew' } : {}) };
  await set({ root_ale: 7, carrot_cider: 6, potato_stew: 4 }, { lastLoaded });
  await page.evaluate(() => window.__ph3d.tavern.panels.openMenu());
  await wait(1200);
  const b = page.locator('.night-refill');
  log('fold open?', await b.isVisible());
  if (!(await b.isVisible())) { await page.evaluate(() => { for (const d of document.querySelectorAll('.menu-panel details, .panel-frame:not([hidden]) details')) if (d.querySelector('.night-refill')) d.open = true; }); await wait(400); }
  await b.scrollIntoViewIfNeeded(); await wait(300);
  log('button:', await b.innerText());
  await shot('round');
  await b.tap(); await wait(1200);
  log('after:', await toast(), (await state()).taps, (await state()).stash);
  await shot('round-done');
});
await step('cook', async () => {
  await set({ turnip: 12, potato: 12, carrot: 8 }, counter ? { stash: [{ pieceUid: counter, slot: 0, dish: 'potato_stew', plates: 3 }], lastLoaded: { [`stash:${counter}:0`]: 'potato_stew' } } : {});
  await page.evaluate((u) => window.__ph3d.tavern.panels.openCooking(u, 'potato_stew'), ids.stoves[0][0]);
  await wait(1200);
  log('cards:', await page.locator('.cook-fill').allInnerTexts());
  await shot('cook');
  if (OLD) return;
  await page.locator('[data-food="potato_stew"] .cook-fill').tap(); await wait(1500);
  log('cooks:', (await state()).cooks, await toast());
});
await step('cask', async () => {
  const rack = ids.racks[0][0];
  const min = 60_000;
  await set({ root_ale: 4 }, { casks: [{ rackUid: rack, slot: 0, drink: 'root_ale', mugs: 6, startedAt: Date.now() - 12 * min }, { rackUid: rack, slot: 1, drink: 'carrot_cider', mugs: 5, startedAt: Date.now() - 45 * min }, { rackUid: rack, slot: 2, drink: 'root_ale', mugs: 6, startedAt: Date.now() - 900 * min }] });
  await wait(600);
  await page.evaluate((u) => { const { tavern: t, view } = window.__ph3d; t.casks.openSlots(view.items.find((i) => i.uid === u)); }, rack);
  await still(); await wait(900);
  log('notes:', await page.locator('.station-bag:not([hidden]) .sb-cell').allInnerTexts(), await page.locator('.station-bag:not([hidden]) .sb-slot').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label'))));
  await shot('cask');
});
await step('rescue', async () => {
  await page.evaluate(async () => { const { api, tavern: t } = window.__ph3d; const s = api.state; api.commit({ ...s, tavern: { ...s.tavern, casks: [], open: true } }); await t.store.refresh(); });
  await set({ root_ale: 0 }, { taps: [{ standUid: tapUid, slot: 0, drink: 'root_ale', mugs: 12 }] });
  log('waiting for an order');
  await page.waitForFunction(() => window.__ph3d.api.state.tavern.guests.filter((g) => g.phase === 'order' && g.order && !g.order.riddle).length >= 1, null, { timeout: 150000 });
  // The first one has had enough; both wanted the ale that is on the tray.
  await page.evaluate(async () => {
    const { api, tavern: t } = window.__ph3d; const s = api.state;
    const real = s.tavern.guests.find((g) => g.phase === 'order' && g.order && !g.order.riddle);
    const gone = { ...real, id: real.id + 1000, order: { ...real.order, item: 'root_ale' }, patienceMs: 1500 };
    api.commit({ ...s, player: { ...s.player, seen: { ...s.player.seen } }, tavern: { ...s.tavern, renown: 500, tray: [{ item: 'root_ale' }], guests: [gone, ...s.tavern.guests.map((g) => g === real ? { ...g, order: { ...g.order, item: 'root_ale' }, patienceMs: 200000 } : g)] } });
    await t.store.refresh();
  });
  await page.waitForFunction(() => [...document.querySelectorAll('.toast')].some((t) => /guest left/i.test(t.innerText)), null, { timeout: 20000 });
  await wait(250);
  log('left:', await toast());
  await shot('rescue');
  if (OLD) return;
  await press('Serve it');
  await wait(700); await still(); await wait(500);
  log('tray:', await page.evaluate(() => window.__ph3d.api.state.tavern.tray), await toast());
  await shot('rescue-done');
});
log('errors', errors);
await browser.close();
