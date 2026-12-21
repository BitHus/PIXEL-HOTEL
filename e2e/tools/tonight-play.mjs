// node e2e/tools/tonight-play.mjs [drink|food|request|serve|pair]. Use pair --garden to follow a shared shortage. Fresh saves, local Vite, real menu actions.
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
  { name: 'pair-touch', item: 'root_ale', viewport: { width: 320, height: 740 }, touch: true },
  { name: 'pair-desktop', item: 'potato_stew', viewport: { width: 1280, height: 800 }, touch: false },
];
const mode = process.argv[2];
const selected = cases.filter(c => !mode || c.name === mode || (['serve', 'pair'].includes(mode) && c.name.startsWith(mode + '-')));
assert.ok(selected.length, 'Expected drink, food, request, serve or pair');

async function seed(page, visits, pair) {
  await page.evaluate(async ({ count, pair }) => {
    if (pair) window.dispatchEvent(new Event('guide-skip-all'));
    const { api, tavern, view } = window.__ph3d;
    const state = api.state;
    // Monday. Hob and Tam are met, Bess is not. Maudie is met but visits on Tue/Sat.
    const seen = Object.fromEntries(['hob_wicket', 'tam_rook', 'maudie_fenn'].map(id =>
      ['regular:' + id, { count, firstSeenAt: api.now() - 86400000 }]));
    const stoveUid = view.items.find(i => i.typeId === 'stove').uid;
    const materials = { ...state.player.materials, root_ale: 0, grilled_perch: 0, turnip: 2, potato: 1 };
    if (pair) Object.assign(materials, { potato_stew: 0, potato: 2, turnip_seed: 3, potato_seed: 0 });
    api.commit({
      ...state,
      player: { ...state.player, materials, seen: { ...state.player.seen, ...seen } },
      tavern: {
        ...state.tavern, taps: [], stash: [], brews: [],
        ...(pair ? { cooks: [], guests: [], serveQueue: [], tray: [], nextGuestInMs: 600000 }
          : { cooks: [{ stoveUid, food: 'grilled_perch', qty: 1, readyAt: api.now() - 1 }] }),
      },
    });
    await tavern.store.refresh();
  }, { count: visits, pair });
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
    const pair = name.startsWith('pair-');
    const request = name === 'request' || serve || pair;
    // Absent: after one meeting the next visit is the request, after two the favourite.
    await seed(page, request ? 1 : 2, pair);
    await page.waitForTimeout(1700);
    const menu = page.locator('.menu-panel:visible');
    const tonight = menu.locator('.regulars-tonight');
    const menuTab = menu.locator('.tab-btn[aria-label="Menu"]');
    const openRegister = async () => {
      const register = await page.evaluate(() => {
        const { view, rig } = window.__ph3d;
        const till = view.items.find(i => i.typeId === 'register');
        const p = view.topOf(till.uid).clone();
        p.y -= .2;
        return rig.toScreen(p);
      });
      if (touch) await page.touchscreen.tap(register.x, register.y);
      else await page.mouse.click(register.x, register.y);
      await menu.waitFor();
    };
    const openRegulars = async () => {
      await openRegister();
      await press(menuTab);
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
    if (request) assert.match(await tonight.locator('[data-request="root_ale"]').innerText(), /Tam[\s\S]*Next visit[\s\S]*Root ale/i);
    else {
      const favourite = tonight.locator('[data-favourite="root_ale"]');
      assert.match(await favourite.locator('[data-later="potato_stew"]').innerText(), /Later.*Potato stew/i);
      assert.match(await favourite.locator('.tonight-prepare').innerText(), /Root ale/i);
      assert.equal(await tonight.locator('[data-request]').count(), 0);
    }
    if (pair) {
      // Tam and Hob can each start a recipe. Together they need three of each crop.
      const shortfall = tonight.locator('.tonight-shortfall');
      const garden = tonight.locator('.tonight-garden');
      const recipe = id => tonight.locator(`[data-request="${id}"] .tonight-prepare`);
      // Playwright considers a clipped button visible and scrolls it into view on click.
      // Measure before touching the list, both on entry and after tapping the active tab.
      const checkReturn = async step => {
        assert.equal(await menu.locator('.tab-btn.on[aria-label="Menu"]').count(), 1);
        assert.equal(await menu.locator('.menu-more[open] .regulars-fold[open]').count(), 1);
        const bounds = await menu.locator('.panel-body').evaluate(body => {
          const viewport = body.getBoundingClientRect();
          const nodes = body.querySelectorAll('.regulars-tonight [data-request] .tonight-prepare');
          return [...nodes].map(button => {
            const box = button.getBoundingClientRect();
            return { width: box.width, height: box.height, above: box.top - viewport.top, below: viewport.bottom - box.bottom };
          });
        });
        assert.equal(bounds.length, 2, step);
        for (const b of bounds) {
          assert.ok(b.width > 0 && b.height > 0 && b.above >= 0 && b.below >= 0, step + ' ' + JSON.stringify(bounds));
        }
      };
      const checkShortfall = async (hint = ' Turnip seeds in bag.') => {
        await shortfall.waitFor({ timeout: 10000 });
        assert.equal(await shortfall.innerText(), 'For both recipes, add 1 Potato + 1 Turnip.' + hint);
        assert.ok(await shortfall.evaluate(el => {
          const box = el.getBoundingClientRect();
          const body = el.closest('.panel-body');
          const panel = body.getBoundingClientRect();
          const css = getComputedStyle(el);
          const line = parseFloat(css.lineHeight) || parseFloat(css.fontSize) * parseFloat(css.getPropertyValue('--lh'));
          return el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight
            && el.clientHeight > 0 && el.clientHeight <= Math.ceil(2 * line)
            && box.top >= panel.top && box.bottom <= panel.bottom - (body.classList.contains('fade-bottom') ? 16 : 0);
        }), 'The shortfall and seed hint must fit in two visible lines');
        for (const id of ['root_ale', 'potato_stew']) {
          assert.equal(await recipe(id).innerText(), 'Recipe');
          assert.ok(await recipe(id).isEnabled());
        }
      };
      const stock = () => page.evaluate(() => {
        const { player, tavern } = window.__ph3d.api.state;
        return [player.materials.turnip ?? 0, player.materials.potato ?? 0, tavern.brews.length, tavern.cooks.length];
      });
      assert.match(await tonight.locator('[data-request="potato_stew"]').innerText(), /Hob[\s\S]*Next visit[\s\S]*Potato stew/i);
      await checkShortfall();
      await shot('opened');
      // Vary only the bag with the fold still open. This also checks the menu redraw cache.
      const original = await recipe(item).elementHandle();
      for (const [qty, turnip_seed, potato_seed, hint] of [
        [2, 0, 0, ''], [2, 0, 1, ' Potato seeds in bag.'], [2, 3, 1, ' Seeds for both in bag.'],
        [3, 3, 1], [2, 3, 0],
      ]) {
        await page.evaluate(async ({ qty, turnip_seed, potato_seed }) => {
          const { api, tavern } = window.__ph3d;
          const s = api.state;
          const materials = { ...s.player.materials, turnip: qty, potato: qty, turnip_seed, potato_seed };
          api.commit({ ...s, player: { ...s.player, materials } });
          await tavern.store.refresh();
        }, { qty, turnip_seed, potato_seed });
        if (qty === 3) {
          await shortfall.waitFor({ state: 'detached', timeout: 10000 });
          await shot('enough');
        } else {
          await checkShortfall(hint);
          if (turnip_seed && potato_seed) await shot('both-seeds');
        }
        assert.equal(await garden.count(), qty < 3 && (turnip_seed || potato_seed) ? 1 : 0);
        assert.ok(await original.evaluate(button => button.isConnected), 'Changing stock replaced a recipe button');
      }
      if (process.argv.includes('--garden')) {
        // Both dishes still fit separately. Only the combined turnip stock is short.
        await page.evaluate(async () => {
          const { api, tavern } = window.__ph3d;
          const s = api.state;
          api.commit({ ...s, player: { ...s.player, materials: { ...s.player.materials, potato: 3 } } });
          await tavern.store.refresh();
        });
        await page.waitForFunction(() => document.querySelector('.tonight-shortfall')?.textContent ===
          'For both recipes, add 1 Turnip. Turnip seeds in bag.');
        assert.equal(await garden.innerText(), 'Walk to garden');
        await garden.scrollIntoViewIfNeeded();
        await shot('garden-offer');
        await press(garden);
        await page.waitForFunction(() => window.__ph3d.realm.active && !window.__ph3d.doorPush.busy,
          null, { timeout: 90000 });
        assert.deepEqual(await stock(), [2, 3, 0, 0]);
        assert.equal(await page.evaluate(() => window.__ph3d.api.state.player.materials.turnip_seed), 3);
        assert.equal(await menu.isVisible(), false);
        await shot('garden');
        assert.deepEqual(errors, []);
        return;
      }
      const brew = item === 'root_ale';
      for (const commit of [false, true]) {
        const drink = commit ? brew : !brew;
        const id = drink ? 'root_ale' : 'potato_stew';
        await press(recipe(id));
        const panel = page.locator(drink ? '.brewing-panel:visible' : '.cooking-panel:visible');
        const row = panel.locator(drink ? '[data-tap-recipe="root_ale"]' : '[data-food="potato_stew"]');
        const start = row.getByRole('button', { name: drink ? 'Brew' : 'Cook', exact: true });
        await start.waitFor({ timeout: 90000 });
        assert.ok(await start.isEnabled());
        assert.deepEqual(await stock(), [2, 2, 0, 0], 'Walking to a recipe must not spend any crops');
        await shot(id);
        if (commit) {
          await press(start);
          await page.waitForFunction(drink => {
            const { brews, cooks } = window.__ph3d.tavern.store.view;
            return drink ? brews.some(b => b.drink === 'root_ale') : cooks.some(c => c.food === 'potato_stew');
          }, drink);
        }
        await press(panel.locator('.panel-close'));
        await panel.waitFor({ state: 'hidden' });
        await page.waitForTimeout(700);
        await openRegister();
        await checkReturn('Back at the till');
        await press(menuTab);
        await checkReturn('Repeated Menu tap');
        if (!commit) {
          assert.deepEqual(await stock(), [2, 2, 0, 0]);
          await checkShortfall();
          await shot('cancelled');
        } else {
          assert.deepEqual(await stock(), brew ? [0, 1, 1, 0] : [1, 0, 0, 1]);
          assert.match(await recipe(id).innerText(), drink ? /Check barrel/i : /Check stove/i);
          assert.equal(await shortfall.count(), 0);
          assert.equal(await tonight.locator('[data-request]').count(), 2);
          await shot('started');
        }
      }
      // Closing the fold restores normal Menu behaviour. A real tab change still starts at the top.
      await press(menu.locator('.regulars-fold > summary'));
      assert.equal(await menu.locator('.regulars-fold[open]').count(), 0);
      await press(menuTab);
      assert.equal(await menu.locator('.panel-body').evaluate(el => el.scrollTop), 0);
      await press(menu.locator('.tab-btn[aria-label="Serve"]'));
      await menu.locator('.tab-btn.on[aria-label="Serve"]').waitFor();
      await press(menuTab);
      assert.equal(await menu.locator('.panel-body').evaluate(el => el.scrollTop), 0);
      assert.equal(await menu.locator('.regulars-fold[open]').count(), 0);
      assert.deepEqual(errors, []);
      return;
    }
    const action = tonight.locator(`[${attr}="${item}"] .tonight-prepare`);
    await action.scrollIntoViewIfNeeded();
    await shot('menu');
    if (serve) {
      await press(menu.locator('.panel-close'));
      await menu.waitFor({ state: 'hidden' });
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
        const key = 'regular:tam_rook';
        const seen = { ...s.player.seen, [key]: { ...s.player.seen[key], count: 2 } };
        api.commit({ ...s, player: { ...s.player, seen }, tavern: { ...s.tavern, guests: [guest], nextGuestInMs: 600000,
          serveQueue: [], tray: [{ item: 'root_ale' }] } });
        await tavern.store.refresh();
      });
      const card = page.locator('.orders-chip[data-guest="-931"][data-state="ready"]:visible');
      await card.waitFor();
      // An actual order always wins on entry, even with both folds left open.
      await openRegister();
      await menu.locator('.tab-btn.on[aria-label="Serve"]').waitFor();
      assert.equal(await tonight.isVisible(), false);
      await menu.getByRole('button', { name: 'Deliver', exact: true }).waitFor();
      await shot('serve-priority');
      await press(menu.locator('.panel-close'));
      await menu.waitFor({ state: 'hidden' });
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
      const next = tonight.locator('[data-favourite="grilled_perch"]');
      await next.scrollIntoViewIfNeeded();
      assert.match(await next.innerText(), /Tam[\s\S]*Grilled perch[\s\S]*Later.*Carp stew/i);
      assert.equal(await next.locator('[data-later="carp_stew"]').count(), 1);
      assert.equal(await tonight.locator('[data-request="carp_stew"]').count(), 0);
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
