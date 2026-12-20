// node e2e/tools/dry-play.mjs [ready|idle|busy]. Each scenario gets a fresh local save.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const out = fileURLToPath(new URL('../../tools/out/studio-dry/', import.meta.url));
const scenarios = [['idle', 360, 780, true], ['ready', 1280, 800, false], ['busy', 412, 915, true]];
if (process.argv[2] && !scenarios.some(([name]) => name === process.argv[2])) throw new Error('Expected idle, ready or busy');
const server = await createServer({
  root: fileURLToPath(new URL('../../client/', import.meta.url)), logLevel: 'warn',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
});
let browser;
async function play(test, width, height, touch) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const snap = async name => {
    await page.screenshot({ path: out + test + '-' + name + '.png', scale: 'css' });
    console.log(test, name);
  };
  const press = l => touch ? l.tap() : l.click();
  const go = l => page.locator(l + ':visible').first();
  const pos = () => page.evaluate(() => ({ ...window.__ph3d.me.pos }));
  try {
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(server.resolvedUrls.local[0] + 'three.html?e2e&hour=15', { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await press(page.getByText('Open my tavern', { exact: true }));
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
    // Local disposable state. The remembered slot is not the first free slot.
    const stand = await page.evaluate(async test => {
      const { api, tavern, view } = window.__ph3d;
      const s = api.state;
      const uid = view.items.find(i => i.typeId === 'tap_stand').uid;
      const barrel = view.items.filter(i => i.typeId === 'brewing_barrel').at(-1).uid;
      api.commit({ ...s,
        player: { ...s.player, materials: { ...s.player.materials, root_ale: 0, turnip: 2, potato: 1 } },
        tavern: { ...s.tavern, open: false, taps: [], lastLoaded: { ['tap:' + uid + ':1']: 'root_ale' },
          brews: test === 'idle' ? [] : [{ barrelUid: barrel, drink: 'root_ale', readyAt: api.now() + (test === 'ready' ? -1 : 480000) }] }
      });
      await tavern.store.refresh();
      return uid;
    }, test);
    await page.waitForTimeout(1700);
    const before = await pos();
    const pt = await page.evaluate(uid => {
      const { view, rig } = window.__ph3d;
      const v = view.topOf(uid).clone();
      v.y -= .23;
      return rig.toScreen(v);
    }, stand);
    if (touch) await page.touchscreen.tap(pt.x, pt.y);
    else await page.mouse.click(pt.x, pt.y);
    await go('.taps-panel').waitFor({ timeout: 9000 });
    await snap('tap');
    // At 360px the Recipe button appears under the release point. A synthetic
    // click on that button must not start a walk without another press.
    assert.ok(await go('.taps-panel').isVisible(), 'A single press must leave Taps open');
    assert.deepEqual(await pos(), before);
    const action = page.locator('.taps-panel .tap-card').nth(1).locator('.tap-brew:visible');
    assert.equal(await page.locator('.taps-panel .tap-brew:visible').count(), 1);
    assert.match(await action.innerText(), new RegExp(({ idle: 'Recipe', ready: 'Collect', busy: 'Check barrel' })[test] + '.*Root ale', 'i'));
    await press(action);
    await go('.brewing-panel').waitFor({ timeout: 90000 });
    assert.notDeepEqual(await pos(), before);
    await snap('barrel');
    if (test === 'busy') {
      assert.match(await go('.brewing-panel').innerText(), /ready in/i);
      assert.equal(await go('.brewing-panel .collect-btn').count(), 0);
      assert.deepEqual(errors, []);
      return;
    }
    if (test === 'idle') {
      await press(page.locator('.brewing-panel .recipe-card[data-tap-recipe="root_ale"]').getByRole('button', { name: 'Brew', exact: true }));
      await page.waitForFunction(() => window.__ph3d.tavern.store.view.brews.some(b => b.drink === 'root_ale' && b.readyAt > Date.now()));
      await snap('brewing');
      // Skip only the eight minute timer after proving a real Brew press started a batch.
      await page.evaluate(async () => {
        const { api, tavern } = window.__ph3d;
        const s = api.state;
        api.commit({ ...s, tavern: { ...s.tavern, brews: s.tavern.brews.map(b => ({ ...b, readyAt: api.now() - 1 })) } });
        await tavern.store.refresh();
      });
    }
    await page.evaluate(() => {
      const { particles } = window.__ph3d;
      const burst = particles.burst.bind(particles);
      window.brewFoam = [];
      particles.burst = (...args) => {
        if (args[0] === 'foam') window.brewFoam.push(args.slice(1, 5));
        return burst(...args);
      };
    });
    const collect = go('.brewing-panel .collect-btn');
    const handle = await collect.elementHandle();
    await page.waitForTimeout(1500);
    assert.ok(await handle.evaluate(node => node.isConnected), 'Collect moved during a timer tick');
    await press(collect);
    const carry = page.locator('.toast-action:visible').filter({ hasText: /^Carry to tap$/ });
    await carry.waitFor();
    assert.deepEqual(await page.evaluate(() => window.brewFoam), [], 'Foam fired behind the recipe list');
    await press(carry);
    await page.locator('.brewing-panel').waitFor({ state: 'hidden' });
    await page.waitForFunction(uid => window.__ph3d.tavern.store.view.taps.some(t => t.standUid === uid && t.slot === 1 && t.drink === 'root_ale' && t.mugs === 7), stand, { timeout: 90000 });
    const state = await page.evaluate(async () => {
      const { api } = window.__ph3d;
      const { taps, brews } = await api.getTavern();
      return [taps.length, brews.length, (await api.getInventory()).materials.root_ale ?? 0];
    });
    assert.deepEqual(state, [1, 0, 0]);
    const foam = await page.evaluate(() => window.brewFoam);
    console.log(test, 'foam', foam);
    assert.equal(foam.length, 1);
    assert.equal(foam[0][3], 7);
    await snap('refilled');
  } catch (e) {
    console.error(test, await page.locator('body').innerText().catch(() => ''), errors);
    await snap('failed').catch(() => {});
    throw e;
  } finally { await page.close(); }
  assert.deepEqual(errors, []);
}
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  for (const [test, w, h, touch] of scenarios) {
    if (process.argv[2] && process.argv[2] !== test) continue;
    try { await play(test, w, h, touch); }
    catch (e) { console.error(e); process.exitCode = 1; }
  }
} finally {
  await browser?.close();
  await server.close();
}
