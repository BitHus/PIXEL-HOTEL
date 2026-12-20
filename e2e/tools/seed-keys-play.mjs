// After integration, from Studio: node tools/out/seed-keys/e2e/tools/seed-keys-play.mjs [desktop|short]
// Reuse seed-return's quiet local start. Only keyboard input from the stall onwards.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';

const mode = process.argv[2] ?? 'desktop';
assert.ok(['short', 'desktop'].includes(mode));
const short = mode === 'short';
const viewport = short ? { width: 320, height: 568 } : { width: 1280, height: 800 };
const server = await createServer({ root: resolve('client'), logLevel: 'warn',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null } });
let browser, page;
const errors = [];
const shot = name => page.screenshot({ scale: 'css', path: resolve('tools/out/seed-keys/evidence', mode + '-' + name + '.png') });
const bag = () => page.evaluate(() => {
  const { player } = window.__ph3d.api.state;
  return { gems: player.wallet.gems, seeds: player.materials.turnip_seed ?? 0, crops: player.materials.turnip ?? 0 };
});

try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  page = await browser.newPage({ viewport, hasTouch: short, isMobile: short, serviceWorkers: 'block' });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    localStorage.setItem('ph3d:updateLettersOff', '1');
    window.seedKeys = [];
    window.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === 'Escape')
        window.seedKeys.push([e.key, e.repeat, e.target.className, e.target.textContent?.slice(0, 40)]);
    }, true);
  });
  await page.goto(server.resolvedUrls.local[0] + 'three.html?e2e&square=1', { timeout: 90000 });
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
  const price = await page.evaluate(async () => {
    window.dispatchEvent(new Event('guide-skip-all'));
    const { api, places, tavern } = window.__ph3d;
    const s = api.state;
    const materials = { ...s.player.materials, turnip: 0, turnip_seed: 0, potato: 1, root_ale: 0 };
    api.commit({ ...s, player: { ...s.player, materials },
      tavern: { ...s.tavern, guests: [], serveQueue: [], tray: [], taps: [], brews: [], nextGuestInMs: 600000 } });
    await tavern.store.refresh();
    await places.square().enter('tavern');
    const barrow = (await api.getSquare()).stalls.find(r => r.id === 'seed_barrow');
    places.square().talk('seed_barrow');
    return barrow.rows.find(r => r.id === 'turnip_seed').price;
  });
  const initial = await bag();
  assert.ok(price > 0 && initial.gems >= 5 * price);
  assert.equal(initial.seeds, 0);
  const panel = page.locator('.stall-panel:visible');
  const seed = panel.locator('.stall-all .shop-card').filter({ hasText: /Turnip seeds/i });
  const back = panel.locator('.seed-return');
  const sheet = page.locator('.seed-sheet:visible');
  const one = sheet.locator('.confirm-yes').filter({ hasText: /^Buy 1 for/ });
  const pack = sheet.locator('.confirm-yes').filter({ hasText: /^Buy 5 for/ });
  const cancel = sheet.locator('.confirm-buttons .quiet');
  const key = k => page.keyboard.press(k);
  const focused = target => target.evaluate(b => b === document.activeElement, undefined, { timeout: 5000 });
  const check = async (label, target, n = 0) => {
    const state = await bag();
    console.log(label, state, await page.evaluate(() => document.activeElement?.className));
    assert.deepEqual(state, { gems: initial.gems - price * n, seeds: n, crops: 0 });
    assert.equal(await back.count(), n ? 1 : 0);
    assert.ok(await focused(target), label + ' focus');
    assert.ok(await page.evaluate(() => window.__ph3d.places.square().inSquare && !window.__ph3d.me.c.walking));
  };
  const restored = async () => {
    await sheet.waitFor({ state: 'hidden', timeout: 5000 });
    await page.waitForFunction(() => document.activeElement?.matches('.stall-all [data-seed="turnip_seed"]'), null, { timeout: 5000 });
  };
  const hold = async (wait, verify) => {
    await page.keyboard.down('Enter');
    try {
      await wait();
      // Playwright repeats a held key only on further down calls.
      await page.keyboard.down('Enter');
      await page.keyboard.down('Enter');
      await page.waitForTimeout(300);
      await verify();
    } finally { await page.keyboard.up('Enter'); }
  };

  await seed.waitFor({ timeout: 90000 });
  for (let i = 0; i < 120 && !await focused(seed); i++) await key('Tab');
  await check('Seed card via Tab', seed);
  await hold(() => one.waitFor(), () => check('Holding Enter on seed', one));
  await key('Shift+Tab');
  await check('Cancel focused', cancel);
  await shot('01-cancel');
  await hold(restored, () => check('Held Enter on Cancel', seed));
  await shot('02-restored');

  await key('Enter');
  await one.waitFor();
  await key('Tab');
  await check('Pack focused', pack);
  await key('Escape');
  await restored();
  await check('Escape from pack', seed);

  await key('Enter');
  await one.waitFor();
  await key('Shift+Tab');
  await key('Shift+Tab');
  assert.ok(await focused(sheet.locator('.seed-plan button').last()), 'Review focused');
  await hold(() => sheet.locator('.panel-title').filter({ hasNotText: 'Buy seeds?' }).waitFor({ timeout: 5000 }),
    () => check('Holding Enter on Review', sheet.locator('.confirm-yes')));
  await shot('03-review');
  await key('Escape');
  await restored();
  await check('Escape from review', seed);

  await key('Enter');
  await one.waitFor();
  await key('Tab');
  await check('Buy 5 before confirmation', pack);
  await hold(() => back.waitFor({ timeout: 10000 }), () => check('Exactly one pack, no walk yet', back, 5));
  await shot('04-bought');
  const keys = await page.evaluate(() => window.seedKeys);
  console.log(mode, keys);
  assert.equal(keys.filter(([key, repeat]) => key === 'Enter' && repeat).length, 8);
  await key('Enter');
  await panel.waitFor({ state: 'hidden', timeout: 5000 });
  await page.locator('.door-offer3d:visible').filter({ hasText: 'Into your tavern' }).waitFor({ timeout: 90000 });
  await page.waitForFunction(() => !window.__ph3d.me.c.walking);
  assert.ok(await page.evaluate(() => window.__ph3d.places.square().inSquare));
  assert.deepEqual(await bag(), { gems: initial.gems - 5 * price, seeds: 5, crops: 0 });
  await shot('05-door');
  assert.deepEqual(errors, []);
} catch (error) {
  if (page) {
    console.error(mode, await bag().catch(() => null), await page.evaluate(() => window.seedKeys).catch(() => null), errors);
    await shot('failed').catch(() => {});
  }
  throw error;
} finally {
  await browser?.close();
  await server.close();
}
