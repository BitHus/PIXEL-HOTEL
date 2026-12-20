// From Studio: node e2e/tools/garden-play.mjs [touch|desktop] [--real-time]
// The start and Hob's seat on visit two are staged. The game makes the order and delivers the food.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const device = process.argv[2] ?? 'touch';
assert.ok(['touch', 'desktop'].includes(device));
const touch = device === 'touch';
const viewport = touch ? { width: 320, height: 740 } : { width: 1280, height: 800 };
const realTime = process.argv.includes('--real-time');
const server = await createServer({
  root: resolve('client'), logLevel: 'warn',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
});
let browser, page;
const errors = [];
const shot = async step => {
  console.log(device, step);
  await page.screenshot({ path: resolve('tools/out/studio-garden', device + '-' + step + '.png'), scale: 'css' });
};
const press = target => touch ? target.tap() : target.click();
const tap = ({ x, y }) => touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
const measure = async (label, button) => {
  const state = await button.evaluate(b => {
    const r = b.getBoundingClientRect();
    const body = b.closest('.panel-body');
    const p = body.getBoundingClientRect();
    return { top: r.top - p.top, bottom: p.bottom - r.bottom, scroll: body.scrollTop,
      reachable: b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) };
  });
  console.log(label, state);
  assert.ok(state.top >= 0 && state.bottom >= 0 && state.reachable, label + ' ' + JSON.stringify(state));
};

try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.clock.install({ time: Date.UTC(2026, 11, 21, 19) });
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(server.resolvedUrls.local[0] + 'three.html?e2e', { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await press(page.getByText('Open my tavern', { exact: true }));
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  await page.evaluate(async () => {
    window.dispatchEvent(new Event('guide-skip-all'));
    const { api, tavern } = window.__ph3d;
    const s = api.state;
    const materials = { ...s.player.materials, turnip: 0, turnip_seed: 3, potato: 2, potato_stew: 0 };
    const seen = { ...s.player.seen, 'regular:hob_wicket': { count: 1, firstSeenAt: api.now() - 86400000 } };
    api.commit({ ...s, player: { ...s.player, materials, seen },
      tavern: { ...s.tavern, taps: [], stash: [], brews: [], cooks: [], guests: [], serveQueue: [], tray: [], nextGuestInMs: 600000 } });
    await tavern.store.refresh();
  });
  await page.waitForTimeout(1700);
  await tap(await page.evaluate(() => {
    const { view, rig } = window.__ph3d;
    const p = view.topOf(view.items.find(i => i.typeId === 'register').uid).clone();
    p.y -= .2;
    return rig.toScreen(p);
  }));
  const menu = page.locator('.menu-panel:visible');
  await press(menu.locator('.tab-btn[aria-label="Menu"]'));
  for (const fold of ['.menu-more', '.regulars-fold']) {
    if (!(await menu.locator(fold + '[open]').count())) await press(menu.locator(fold + ' > summary'));
  }
  const plan = menu.locator('[data-request="potato_stew"]');
  assert.match(await plan.innerText(), /Hob[\s\S]*Next visit[\s\S]*Potato stew/i);
  await press(plan.locator('.tonight-prepare'));
  const stove = page.locator('.cooking-panel:visible');
  const garden = stove.locator('.cook-garden');
  const hob = stove.locator('[data-food="potato_stew"]');
  const cook = hob.getByRole('button', { name: 'Cook', exact: true });
  await garden.waitFor({ timeout: 90000 });
  await page.waitForTimeout(400);
  assert.ok(await cook.isDisabled());
  assert.equal(await hob.locator('.cook-garden').count(), 1);
  assert.match(await hob.innerText(), /Turnip seeds in bag/);
  await measure('Walk to garden before scrolling', garden);
  await shot('01-stove');
  await press(garden);
  await page.waitForFunction(() => window.__ph3d.realm.active && !window.__ph3d.doorPush.busy, null, { timeout: 90000 });
  await page.waitForTimeout(1300);
  await shot('02-garden');
  const slot = page.locator('.hotbar-slot[data-tip-item="turnip_seed"]:visible');
  if (await slot.count()) await press(slot);
  else {
    const bag = page.locator('.hotbar-bag:visible');
    await press(bag);
    await press(page.locator('.inv3d-grid .inv3d-cell[data-id="turnip_seed"]:visible'));
    await page.waitForFunction(() => window.__ph3d.inventory.held === 'turnip_seed');
    if (await page.locator('.inv3d-grid:visible').count()) await press(bag);
  }
  await page.waitForFunction(() => window.__ph3d.inventory.held === 'turnip_seed');
  await page.waitForTimeout(500);
  // Read the same ray as a player tap. Do not call plant, harvest, walk or return APIs.
  const host = await page.evaluate(() => {
    const r = window.__ph3d.realm.e2e, f = r.cell;
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = f.x + dx, y = f.y - 1, z = f.z + dz, key = [x, y, z].join(',');
      if (!['grass', 'dirt'].includes(r.kindAt(x, y, z)) || r.kindAt(x, y + 1, z) !== 'air' || r.realm.plants[key]) continue;
      const p = r.screenOf(x, y, z, [0, 1, 0]);
      const hit = r.pick(p.x, p.y);
      if (hit?.x === x && hit.y === y && hit.z === z && hit.n[1] === 1 && document.elementFromPoint(p.x, p.y))
        return { x, y, z, key, p, gen: r.realm.gen };
    }
  });
  assert.ok(host, 'No visible free soil next to the garden entrance');
  console.log('soil', host);
  assert.equal(host.gen, 2, 'The To stove harvest shortcut requires an island');
  await tap(host.p);
  await page.waitForFunction(k => window.__ph3d.realm.e2e.realm.plants[k]?.seed === 'turnip_seed', host.key, { timeout: 7000 });
  const delay = await page.evaluate(k => {
    const { api, realm } = window.__ph3d;
    const m = api.state.player.materials;
    if (m.turnip_seed !== 2 || m.turnip) throw Error('Expected only one seed spent');
    return Math.max(0, realm.e2e.realm.plants[k].readyAt - api.now()) + 750;
  }, host.key);
  await shot('03-planted');
  console.log(realTime ? 'Wait ms' : 'Clock advance ms', delay);
  if (realTime) await page.waitForTimeout(delay);
  else await page.clock.fastForward(delay);
  await page.waitForTimeout(600);
  await shot('04-grown');
  const ripe = await page.evaluate(({ x, y, z }) => {
    const r = window.__ph3d.realm.e2e;
    const p = r.screenOf(x, y, z, [0, 1, 0]);
    const hit = r.pick(p.x, p.y);
    return hit?.x === x && hit.y === y && hit.z === z ? p : null;
  }, host);
  assert.ok(ripe, 'The tap no longer points at the planted tile');
  await tap(ripe);
  const back = page.locator('.toast-action').filter({ hasText: /^To stove$/ });
  await back.waitFor({ timeout: 12000 });
  await shot('05-harvest');
  await press(back);
  await stove.locator('.cook-crop[data-crop="turnip"][aria-pressed="true"]').waitFor({ timeout: 90000 });
  await page.waitForTimeout(400);
  await shot('06-return');
  await measure('Hob Cook before scrolling', cook);
  assert.ok(await cook.isEnabled());
  assert.match(await hob.innerText(), /Request from Hob/i);
  assert.equal(await garden.count(), 0);
  const result = await page.evaluate(() => {
    const { api, realm, view } = window.__ph3d;
    const { turnip, potato } = api.state.player.materials;
    return { turnip, potato, cooks: api.state.tavern.cooks.length, room: view.room.kind, outside: realm.active };
  });
  console.log(result);
  assert.ok(result.turnip > 0 && result.potato === 2 && !result.cooks && result.room === 'shop' && !result.outside);
  await press(cook);
  await page.waitForFunction(() => window.__ph3d.api.state.tavern.cooks.some(c => c.food === 'potato_stew'));
  const cooked = await page.evaluate(() => {
    const { player, tavern } = window.__ph3d.api.state;
    return [player.materials.turnip ?? 0, player.materials.potato ?? 0, tavern.cooks.length];
  });
  assert.deepEqual(cooked, [result.turnip - 1, 0, 1]);
  await shot('07-cooking');
  const kitchenStock = () => page.evaluate(() => {
    const { player, tavern } = window.__ph3d.api.state;
    const m = player.materials;
    return {
      turnips: m.turnip ?? 0, potatoes: m.potato ?? 0, cooking: tavern.cooks.length,
      bag: m.potato_stew ?? 0, hatch: tavern.stash.reduce((n, s) => n + (s.dish === 'potato_stew' ? s.plates : 0), 0),
      tray: tavern.tray.length, served: player.seen['regular_req:hob_wicket']?.count ?? 0,
    };
  });
  const remaining = { turnips: result.turnip - 1, potatoes: 0, cooking: 0, bag: 0, hatch: 0, tray: 0, served: 0 };
  const cookDelay = await page.evaluate(() => {
    const { api } = window.__ph3d;
    const batch = api.state.tavern.cooks[0];
    if (batch.qty !== 1 || batch.bonus !== 1) throw Error('Expected one dish and one prep table bonus');
    return Math.max(0, batch.readyAt - api.now()) + 750;
  });
  console.log(realTime ? 'Cook wait ms' : 'Cook clock advance ms', cookDelay);
  if (realTime) await page.waitForTimeout(cookDelay);
  else await page.clock.fastForward(cookDelay);
  const ready = stove.locator('.cook-state.ready');
  const collect = ready.locator('.collect-btn');
  await collect.waitFor({ timeout: 10000 });
  assert.match(await ready.innerText(), /2 x Potato stew/i);
  await measure('Collect two dishes', collect);
  await shot('08-ready');
  await press(collect);
  const carry = page.locator('.toast-action').filter({ hasText: /^Carry to hatch$/ });
  await carry.waitFor({ timeout: 10000 });
  assert.deepEqual(await kitchenStock(), { ...remaining, bag: 2 });
  await shot('09-collected');
  await press(carry);
  await page.waitForFunction(() => window.__ph3d.api.state.tavern.stash.some(s => s.dish === 'potato_stew' && s.plates === 2),
    null, { timeout: 60000 });
  assert.deepEqual(await kitchenStock(), { ...remaining, hatch: 2 });
  await shot('10-hatch');
  const offered = () => page.evaluate(async () =>
    (await window.__ph3d.api.getMenu()).find(r => r.id === 'potato_stew'));
  if (!(await offered())?.on) await press(page.locator('.toast-action').filter({ hasText: /^Put on menu$/ }));
  await page.waitForFunction(async () => (await window.__ph3d.api.getMenu()).some(r => r.id === 'potato_stew' && r.on && r.stock === 2));

  // Skip the random choice of visitor. Apply the same visit increment as guests.ts,
  // then seat Hob with no order and let the next tick choose from the actual menu.
  const shared = '/@fs/' + resolve('shared/src/index.ts').replaceAll('\\', '/');
  const guestId = await page.evaluate(async url => {
    const { meetRegular, regularLook, regularOf, kitchenZone, tavernSeats, freeTavernSeats, requestDue } = await import(url);
    const { api, tavern, view } = window.__ph3d;
    const hob = regularOf('hob_wicket');
    const { state: s, visits } = meetRegular(api.state, hob.id, api.now());
    if (visits !== 2) throw Error('Expected the projected second visit');
    const t = s.tavern;
    if (requestDue(s.player.seen, hob) !== 'potato_stew' || t.guests.length || t.tray.length || t.serveQueue.length)
      throw Error('Expected Hob’s open request and an empty dining room');
    const seats = tavernSeats(s.items, t.roomId, kitchenZone(view.room));
    const seat = freeTavernSeats(t, seats)[0];
    const id = t.nextGuestId;
    const guest = {
      id, groupId: id, kind: 'browser', regular: hob.id, look: regularLook(hob), x: seat.x, y: seat.y,
      facing: seat.facing, path: [], speed: 72, phase: 'settle', seated: true, seat: { uid: seat.uid, index: seat.index },
      tolerance: 1, waitMs: 1200, patienceMs: 60000, warned: false, talkInMs: 90000, sipInMs: 0,
      reaction: null, order: null,
    };
    window.hobEvents = [];
    api.onTavern(e => {
      if (e.guestId === id && (e.t === 'order' || e.t === 'served')) window.hobEvents.push([e.t, e.item]);
      if (e.t === 'tray' && e.mugs.some(m => m.item === 'potato_stew')) window.hobEvents.push(['tray', 'potato_stew']);
    });
    api.commit({ ...s, tavern: { ...t, guests: [guest], nextGuestId: id - 1 } });
    await tavern.store.refresh();
    return id;
  }, shared);
  console.log('Staged Hob seated on visit two, before ordering', guestId);
  const card = page.locator(`.orders-chip[data-guest="${guestId}"][data-state="waiting"]:visible`);
  await card.waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  assert.ok(await page.evaluate(id => window.__ph3d.api.state.tavern.guests.some(g =>
    g.id === id && g.regular === 'hob_wicket' && g.order?.item === 'potato_stew' && g.order.request), guestId));
  assert.deepEqual(await kitchenStock(), { ...remaining, hatch: 2 });
  await shot('11-hob-ordered');
  // The card pulses. One tap sends the keeper to the hatch and then to the table.
  const box = await card.boundingBox();
  await tap({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await page.waitForFunction(() => window.hobEvents.some(([name]) => name === 'served'), null, { timeout: 90000 });
  assert.deepEqual(await page.evaluate(() => window.hobEvents),
    [['order', 'potato_stew'], ['tray', 'potato_stew'], ['served', 'potato_stew']]);
  const finalStock = await kitchenStock();
  console.log('After serving Hob', finalStock);
  assert.deepEqual(finalStock, { ...remaining, hatch: 1, served: 1 });
  await shot('12-hob-served');
  assert.deepEqual(errors, []);
} catch (e) {
  if (page) {
    console.error(await page.locator('body').innerText().catch(() => ''), errors);
    await shot('failed').catch(() => {});
  }
  throw e;
} finally {
  await browser?.close();
  await server.close();
}
