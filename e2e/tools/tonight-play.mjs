// node e2e/tools/tonight-play.mjs [drink|food]. Fresh saves, local Vite, real menu actions.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const out = fileURLToPath(new URL('../../tools/out/studio-tonight/', import.meta.url));
const cases = [
  { name: 'drink', item: 'root_ale', viewport: { width: 360, height: 780 }, touch: true },
  { name: 'food', item: 'grilled_perch', viewport: { width: 1280, height: 800 }, touch: false },
];
const selected = cases.filter(c => !process.argv[2] || c.name === process.argv[2]);
assert.ok(selected.length, 'Expected drink or food');

async function seed(page) {
  await page.evaluate(async () => {
    const { api, tavern, view } = window.__ph3d;
    const state = api.state;
    // Monday. Hob and Tam are met, Bess is not. Maudie is met but visits on Tue/Sat.
    const seen = Object.fromEntries(['hob_wicket', 'tam_rook', 'maudie_fenn'].map(id =>
      ['regular:' + id, { count: 2, firstSeenAt: api.now() - 86400000 }]));
    const stoveUid = view.items.find(i => i.typeId === 'stove').uid;
    const materials = { ...state.player.materials, root_ale: 0, grilled_perch: 0, turnip: 2, potato: 1 };
    api.commit({
      ...state,
      player: { ...state.player, materials, seen: { ...state.player.seen, ...seen } },
      tavern: {
        ...state.tavern, open: false, taps: [], stash: [], brews: [],
        cooks: [{ stoveUid, food: 'grilled_perch', qty: 1, readyAt: api.now() - 1 }],
      },
    });
    await tavern.store.refresh();
  });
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
    await seed(page);
    await page.waitForTimeout(1700);
    const register = await page.evaluate(() => {
      const { view, rig } = window.__ph3d;
      const till = view.items.find(i => i.typeId === 'register');
      const p = view.topOf(till.uid).clone();
      p.y -= .2;
      return rig.toScreen(p);
    });
    if (touch) await page.touchscreen.tap(register.x, register.y);
    else await page.mouse.click(register.x, register.y);
    const menu = page.locator('.menu-panel:visible');
    await press(menu.locator('.tab-btn[aria-label="Menu"]'));
    await press(menu.locator('.menu-more > summary'));
    await press(menu.locator('.regulars-fold > summary'));
    const tonight = menu.locator('.regulars-tonight');
    await tonight.waitFor();
    await page.waitForFunction(() => {
      const faces = document.querySelectorAll('.regulars-tonight .tonight-face');
      return faces.length === 2 && [...faces].every(face => face.naturalWidth > 0);
    });
    const text = await tonight.innerText();
    assert.match(text, /Hob/);
    assert.match(text, /Tam/);
    assert.doesNotMatch(text, /Bess|Maudie/);
    assert.deepEqual((await tonight.locator('[data-favourite]').evaluateAll(rows => rows.map(r => r.dataset.favourite))).sort(),
      ['grilled_perch', 'root_ale']);
    const action = tonight.locator(`[data-favourite="${item}"] .tonight-prepare`);
    await action.scrollIntoViewIfNeeded();
    await shot('menu');
    const before = await page.evaluate(() => ({ ...window.__ph3d.me.pos }));
    await press(action);
    const target = name === 'drink'
      ? page.locator('.brewing-panel:visible [data-tap-recipe="root_ale"]')
      : page.locator('.cooking-panel:visible .cook-state.ready');
    await target.waitFor({ timeout: 90000 });
    assert.notDeepEqual(await page.evaluate(() => ({ ...window.__ph3d.me.pos })), before);
    if (name === 'drink') {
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
