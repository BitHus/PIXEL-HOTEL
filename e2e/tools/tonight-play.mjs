// node e2e/tools/tonight-play.mjs [drink|food|request|serve]. Fresh saves, local Vite, real menu actions.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const out = fileURLToPath(new URL('../../tools/out/studio-tonight/', import.meta.url));
const cases = [
  { name: 'drink', item: 'root_ale', viewport: { width: 360, height: 780 }, touch: true },
  { name: 'food', item: 'grilled_perch', viewport: { width: 1280, height: 800 }, touch: false },
  { name: 'request', item: 'root_ale', viewport: { width: 320, height: 740 }, touch: true },
  { name: 'serve-touch', item: 'root_ale', viewport: { width: 360, height: 780 }, touch: true },
  { name: 'serve-desktop', item: 'root_ale', viewport: { width: 1280, height: 800 }, touch: false },
];
const selected = cases.filter(c => !process.argv[2] || c.name === process.argv[2] || (process.argv[2] === 'serve' && c.name.startsWith('serve-')));
assert.ok(selected.length, 'Expected drink, food, request or serve');

async function seed(page, visits) {
  await page.evaluate(async count => {
    const { api, tavern, view } = window.__ph3d;
    const state = api.state;
    // Monday. Hob and Tam are met, Bess is not. Maudie is met but visits on Tue/Sat.
    const seen = Object.fromEntries(['hob_wicket', 'tam_rook', 'maudie_fenn'].map(id =>
      ['regular:' + id, { count, firstSeenAt: api.now() - 86400000 }]));
    const stoveUid = view.items.find(i => i.typeId === 'stove').uid;
    const materials = { ...state.player.materials, root_ale: 0, grilled_perch: 0, turnip: 2, potato: 1 };
    api.commit({
      ...state,
      player: { ...state.player, materials, seen: { ...state.player.seen, ...seen } },
      tavern: {
        ...state.tavern, taps: [], stash: [], brews: [],
        cooks: [{ stoveUid, food: 'grilled_perch', qty: 1, readyAt: api.now() - 1 }],
      },
    });
    await tavern.store.refresh();
  }, visits);
}

async function play(browser, url, { name, item, viewport, touch }) {
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async step => {
    await page.screenshot({ path: out + name + '-' + step + '.png', scale: 'css' });
    console.log('tonight', name, step);
  };
  const press = locator => touch ? locator.tap() : locator.click();
  try {
    await page.addInitScript(() => {
      localStorage.setItem('ph3d:updateLettersOff', '1');
      // Start on a known UTC evening and keep the clock advancing through the walk.
      const now = Date.now;
      const offset = Date.UTC(2026, 11, 21, 19) - now();
      Date.now = () => now() + offset;
    });
    await page.goto(url + 'three.html?e2e', { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await press(page.getByText('Open my tavern', { exact: true }));
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    const serve = name.startsWith('serve-');
    const request = name === 'request' || serve;
    await seed(page, request ? 2 : 1);
    await page.waitForTimeout(1700);
    const menu = page.locator('.menu-panel:visible');
    const tonight = menu.locator('.regulars-tonight');
    const openRegulars = async () => {
      const register = await page.evaluate(() => {
        const { view, rig } = window.__ph3d;
        const till = view.items.find(i => i.typeId === 'register');
        const p = view.topOf(till.uid).clone();
        p.y -= .2;
        return rig.toScreen(p);
      });
      if (touch) await page.touchscreen.tap(register.x, register.y);
      else await page.mouse.click(register.x, register.y);
      await press(menu.locator('.tab-btn[aria-label="Menu"]'));
      for (const fold of ['.menu-more', '.regulars-fold']) {
        if (!(await menu.locator(fold + '[open]').count())) await press(menu.locator(fold + ' > summary'));
      }
      await tonight.waitFor();
    };
    await openRegulars();
    await page.waitForFunction(() => {
      const faces = document.querySelectorAll('.regulars-tonight .tonight-face');
      return faces.length === 2 && [...faces].every(face => face.naturalWidth > 0);
    });
    const text = await tonight.innerText();
    assert.match(text, /Hob/);
    assert.match(text, /Tam/);
    assert.doesNotMatch(text, /Bess|Maudie/);
    const attr = request ? 'data-request' : 'data-favourite';
    assert.equal(await tonight.locator('.regular-row').count(), 2);
    assert.deepEqual((await tonight.locator(`[${attr}]`).evaluateAll((rows, key) => rows.map(r => r.getAttribute(key)), attr)).sort(),
      request ? ['potato_stew', 'root_ale'] : ['grilled_perch', 'root_ale']);
    if (request) assert.match(await tonight.locator('[data-request="root_ale"]').innerText(), /Tam[\s\S]*Request[\s\S]*Root ale/i);
    const action = tonight.locator(`[${attr}="${item}"] .tonight-prepare`);
    await action.scrollIntoViewIfNeeded();
    await shot('menu');
    if (serve) {
      await press(menu.locator('.panel-close'));
      // Skip brewing and the random arrival. Only the player's handover can mark this request served.
      await page.evaluate(async () => {
        const { api, tavern } = window.__ph3d;
        const s = api.state;
        const seat = s.items.find(i => i.roomId === s.tavern.roomId && /chair|stool|bench/.test(i.typeId));
        const guest = {
          id: -931, groupId: -931, kind: 'browser', regular: 'tam_rook', look: s.look, x: seat.x, y: seat.y,
          facing: 'up', path: [], speed: 72, phase: 'order', seated: true, seat: { uid: seat.uid, index: 0 },
          tolerance: 2, waitMs: 0, patienceMs: 900000, warned: false, talkInMs: 90000, sipInMs: 90000,
          reaction: null, order: { item: 'root_ale', price: 5, coins: 5, request: true },
        };
        api.commit({ ...s, tavern: { ...s.tavern, guests: [guest], nextGuestInMs: 600000,
          serveQueue: [], tray: [{ item: 'root_ale' }] } });
        await tavern.store.refresh();
      });
      const card = page.locator('.orders-chip[data-guest="-931"][data-state="ready"]:visible');
      await card.waitFor();
      await shot('ready');
      // Cards pulse continuously, so click their centre after the entrance.
      const box = await card.boundingBox();
      const x = box.x + box.width / 2, y = box.y + box.height / 2;
      if (touch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await page.waitForFunction(() => {
        const { player, tavern } = window.__ph3d.api.state;
        return player.seen['regular_req:tam_rook']?.count === 1 && !tavern.tray.length;
      }, null, { timeout: 90000 });
      await shot('served');
      await openRegulars();
      const next = tonight.locator('[data-request="carp_stew"]');
      await next.scrollIntoViewIfNeeded();
      assert.match(await next.innerText(), /Tam[\s\S]*Carp stew/i);
      assert.equal(await tonight.locator('[data-request="root_ale"]').count(), 0);
      assert.equal(await tonight.locator('[data-request="potato_stew"]').count(), 1);
      await shot('cleared');
      assert.deepEqual(errors, []);
      return;
    }
    const before = await page.evaluate(() => ({ ...window.__ph3d.me.pos }));
    await press(action);
    const target = item === 'root_ale'
      ? page.locator('.brewing-panel:visible [data-tap-recipe="root_ale"]')
      : page.locator('.cooking-panel:visible .cook-state.ready');
    await target.waitFor({ timeout: 90000 });
    assert.notDeepEqual(await page.evaluate(() => ({ ...window.__ph3d.me.pos })), before);
    if (item === 'root_ale') {
      await page.waitForFunction(() => document.activeElement?.dataset.tapRecipe === 'root_ale');
      assert.ok(await target.getByRole('button', { name: 'Brew', exact: true }).isEnabled());
    } else {
      assert.match(await target.innerText(), /Grilled perch/i);
      assert.ok(await target.locator('.collect-btn').isEnabled());
    }
    await shot('destination');
    const state = await page.evaluate(async () => {
      const { api } = window.__ph3d;
      const { brews, cooks } = await api.getTavern();
      return [brews.length, cooks.map(c => c.food), (await api.getInventory()).materials.turnip];
    });
    assert.deepEqual(state, [0, ['grilled_perch'], 2], 'A route must never spend crops or collect the batch');
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(name, await page.locator('body').innerText().catch(() => ''), errors);
    await shot('failed').catch(() => {});
    throw e;
  } finally { await page.close(); }
}

const server = await createServer({
  root: fileURLToPath(new URL('../../client/', import.meta.url)), logLevel: 'warn',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  for (const c of selected) {
    try { await play(browser, server.resolvedUrls.local[0], c); }
    catch (e) { console.error(e); process.exitCode = 1; }
  }
} finally {
  await browser?.close();
  await server.close();
}
