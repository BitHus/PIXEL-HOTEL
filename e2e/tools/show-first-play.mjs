// From the studio root, after integration, run node e2e/tools/show-first-play.mjs [touch|desktop|spend|keep|compare].
// The same script can run from tools/out/show-first/e2e/tools. It always exercises the studio client.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const devices = [
  ['touch', 320, 740, true],
  ['desktop', 1280, 800, false],
  ['spend', 360, 780, true],
  ['keep', 360, 780, true],
  ['compare', 320, 740, true],
].filter(([name]) => !process.argv[2] || name === process.argv[2]);
assert.ok(devices.length, 'Expected touch, desktop, spend, keep or compare');

async function play(browser, url, device, width, height, touch, turnips = 2) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const press = locator => touch ? locator.tap() : locator.click();
  const prefix = device === 'compare' ? device + '-' + turnips : device;
  const shot = step => page.screenshot({ path: resolve('tools/out/studio-show-first', prefix + '-' + step + '.png'), scale: 'css' });
  const menu = page.locator('.menu-panel:visible');
  const find = menu.locator('[data-regular="fenna_dibble"][data-find="turnip"]');
  const stove = page.locator('.cooking-panel:visible');
  const barrel = page.locator('.brewing-panel:visible');
  const cook = stove.locator('[data-food="potato_stew"] > button.primary');
  const brew = barrel.locator('[data-tap-recipe="root_ale"] > button.primary');
  const read = () => page.evaluate(async () => {
    const { api } = window.__ph3d;
    const { materials } = await api.getInventory();
    const { player, tavern } = api.state;
    return {
      turnips: materials.turnip ?? 0, potatoes: materials.potato ?? 0, seeds: materials.turnip_seed ?? 0,
      pending: player.seen['world_ask:fenna_dibble:turnip']?.count,
      thanks: player.seen['world_thanks:fenna_dibble']?.count ?? 0,
      cooks: tavern.cooks.length, brews: tavern.brews.length,
    };
  });
  const before = { turnips, potatoes: 4, seeds: 0, pending: 1, thanks: 0, cooks: 0, brews: 0 };
  const thanked = { ...before, pending: 0, thanks: 1, seeds: 3 };
  const regulars = async () => {
    const locate = () => page.evaluate(() => {
      const { view, rig } = window.__ph3d;
      const p = view.topOf(view.items.find(i => i.typeId === 'register').uid).clone();
      p.y -= .2;
      return rig.toScreen(p);
    });
    // The walk to the stove can put the register beyond the left edge on a phone.
    // Drag the room with two fingers, then project the till again after the camera settles.
    let { x, y } = await locate();
    if (touch && (x < 28 || x > width - 28)) {
      const session = await page.context().newCDPSession(page);
      const dir = x < 28 ? 1 : -1;
      const drag = (type, fraction) => session.send('Input.dispatchTouchEvent', {
        type, touchPoints: fraction == null ? [] : [1, 2].map(id => ({
          id, x: width * (.5 + dir * (fraction - .5) * .55), y: height * (.34 + .12 * id),
        })),
      });
      await drag('touchStart', 0);
      for (let i = 1; i <= 8; i++) await drag('touchMove', i / 8);
      await page.waitForTimeout(170);
      await drag('touchEnd');
      await session.detach();
      await page.waitForTimeout(450);
      ({ x, y } = await locate());
      await shot('register');
    }
    assert.ok(x > 0 && x < width && y > 0 && y < height, 'Register outside screen ' + [x, y]);
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await press(menu.locator('.tab-btn[aria-label="Menu"]'));
    for (const fold of ['.menu-more', '.regulars-fold']) {
      if (!(await menu.locator(fold + '[open]').count())) await press(menu.locator(fold + ' > summary'));
    }
    await menu.locator('.regulars-tonight').waitFor();
  };
  const recipe = async id => {
    const link = menu.locator('[data-request="' + id + '"] .tonight-prepare');
    assert.equal(await link.innerText(), 'Recipe');
    await press(link);
    await (id === 'root_ale' ? brew : cook).waitFor({ timeout: 90000 });
  };
  const close = async panel => {
    await press(panel.locator('.panel-close'));
    await panel.waitFor({ state: 'hidden' });
    await page.waitForTimeout(700);
  };
  const checkButton = async (button, label, warned, step) => {
    // This checks a button after bringing it into view, not the initial panel scroll position.
    if (step === 'two') await shot('after-plus');
    await button.evaluate(b => (b.closest('[data-food]') ?? b).scrollIntoView({ block: 'nearest' }));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    assert.ok(await button.isEnabled());
    const hint = button.locator('.show-first');
    assert.equal(await hint.count(), warned ? 1 : 0, step);
    if (warned) assert.equal(await hint.innerText(), 'Last turnip for Fenna');
    assert.equal(await button.evaluate(b => b.firstChild.textContent), label);
    assert.ok(await button.evaluate(b => {
      const r = b.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
        b.scrollWidth <= b.clientWidth + 1 && b.scrollHeight <= b.clientHeight + 1 &&
        b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    }), step + ' clipped or obstructed');
    await shot(step);
  };
  try {
    await page.addInitScript(() => {
      localStorage.setItem('ph3d:updateLettersOff', '1');
      const now = Date.now;
      const offset = Date.UTC(2026, 11, 21, 19) - now();
      Date.now = () => now() + offset;
    });
    await page.goto(url + 'three.html?e2e', { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await press(page.getByText('Open my tavern', { exact: true }));
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    await page.evaluate(async turnip => {
      window.dispatchEvent(new Event('guide-skip-all'));
      const { api, tavern } = window.__ph3d;
      const s = api.state;
      // Monday. Tam and Hob lead to both stations. Fenna's pending find persists off her evening.
      const visit = { count: 1, firstSeenAt: api.now() - 86400000 };
      const seen = {
        ...s.player.seen, 'regular:tam_rook': visit, 'regular:hob_wicket': visit,
        'regular:fenna_dibble': { ...visit, count: 4 },
        'world_ask:fenna_dibble:turnip': { count: 1, firstSeenAt: api.now() - 60000 },
      };
      const materials = { ...s.player.materials, turnip, potato: 4, turnip_seed: 0, potato_stew: 0, root_ale: 0 };
      api.commit({
        ...s, player: { ...s.player, seen, materials },
        tavern: { ...s.tavern, guests: [], taps: [], stash: [], brews: [], cooks: [], tray: [], serveQueue: [], nextGuestInMs: 600000 },
      });
      await tavern.store.refresh();
    }, turnips);
    await page.waitForTimeout(1700);
    await regulars();
    assert.match(await find.innerText(), /In bag.*Turnip/i);
    assert.deepEqual(await read(), before);
    await recipe('potato_stew');
    if (device === 'compare') {
      // Four potatoes limit both runs to one stew if the player also wants a barrel.
      // Max on Roasted turnip would cook a second plate with the fourth turnip.
      const filter = stove.locator('.cook-crop[data-crop="turnip"]');
      await press(filter);
      assert.equal(await filter.getAttribute('aria-pressed'), 'true');
      await press(stove.locator('.cook-max'));
      const choice = stove.locator('[data-food="potato_stew"] > button.cook-split');
      const last = turnips === 3;
      assert.equal(await choice.count(), 1);
      assert.equal(await choice.locator('span').first().innerText(), 'Cook x1 (2 total)');
      assert.equal(await choice.locator('span').last().innerText(),
        'Leaves enough for Root ale' + (last ? ' or keep one for Fenna' : ''));
      assert.equal(await cook.locator('.show-first').count(), 0);
      // Record the initial fold before any Playwright scroll. A cropped button is not a legible choice.
      const visibility = () => choice.evaluate(b => {
        const r = b.getBoundingClientRect(), panel = b.closest('.panel-body').getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const fits = r.left >= panel.left && r.right <= panel.right && r.top >= panel.top && r.bottom <= panel.bottom;
        return { x, y, height: r.height, fits, hit: b.contains(document.elementFromPoint(x, y)) };
      });
      const first = await visibility();
      console.log(prefix, 'before scrolling', first);
      await shot('filtered');
      if (!first.fits || !first.hit) await choice.scrollIntoViewIfNeeded();
      const shown = await visibility();
      assert.ok(shown.fits && shown.hit && shown.height >= 44, JSON.stringify(shown));
      assert.ok(await choice.evaluate(b => [b, ...b.children].every(n =>
        n.scrollWidth <= n.clientWidth + 1 && n.scrollHeight <= n.clientHeight + 1)));
      await shot('choice');
      assert.deepEqual(await read(), before);
      await page.touchscreen.tap(shown.x, shown.y);
      await page.waitForFunction(() => window.__ph3d.api.state.tavern.cooks.some(c => c.food === 'potato_stew' && c.qty === 1));
      const meal = { ...before, cooks: 1, turnips: turnips - 1, potatoes: 2 };
      assert.deepEqual(await read(), meal);
      await close(stove);
      await regulars();
      await recipe('root_ale');
      await checkButton(brew, 'Brew', last, 'barrel');
      const shortcut = barrel.locator('.brew-harvest');
      await checkButton(shortcut, 'Brew Root ale', last, 'predict');
      assert.deepEqual(await read(), meal);
      await press(shortcut);
      await page.waitForFunction(() => window.__ph3d.api.state.tavern.brews.some(b => b.drink === 'root_ale'));
      const result = await read();
      assert.deepEqual(result, { ...meal, turnips: last ? 0 : 1, potatoes: 1, brews: 1 });
      await close(barrel);
      await regulars();
      await find.scrollIntoViewIfNeeded();
      assert.match(await find.innerText(), last ? /Bring.*Turnip/i : /In bag.*Turnip.*Keep one to show/i);
      await shot('result');
      console.log(prefix, 'before, after stew, after ale', before, meal, result);
      assert.deepEqual(errors, []);
      return;
    }
    await checkButton(cook, 'Cook', false, 'one');
    const smaller = stove.locator('[data-food="potato_stew"] > button.cook-split');
    assert.equal(await smaller.count(), 0);
    await press(stove.locator('.cook-step').filter({ hasText: '+' }));
    await checkButton(cook, 'Cook x2', true, 'two');
    assert.match(await smaller.innerText(), /Cook x1[\s\S]*Keep one for Fenna/);
    if (device === 'keep') {
      await smaller.scrollIntoViewIfNeeded();
      await shot('choice');
      await press(smaller);
      await page.waitForFunction(() => window.__ph3d.api.state.tavern.cooks.some(c => c.food === 'potato_stew' && c.qty === 1));
      assert.deepEqual(await read(), { ...before, turnips: 1, potatoes: 2, cooks: 1 });
      await close(stove);
      await regulars();
      await find.scrollIntoViewIfNeeded();
      assert.match(await find.innerText(), /In bag.*Turnip.*Keep one to show/i);
      await shot('last');
      console.log(device, await read());
      assert.deepEqual(errors, []);
      return;
    }
    assert.deepEqual(await read(), before);
    await close(stove);
    await regulars();
    await recipe('root_ale');
    await checkButton(brew, 'Brew', true, 'brew');
    assert.deepEqual(await read(), before);

    if (device === 'spend') {
      // A warning must never lock the action or count a thank-you.
      await press(brew);
      await page.waitForFunction(() => window.__ph3d.api.state.tavern.brews.some(b => b.drink === 'root_ale'));
      assert.deepEqual(await read(), { ...before, turnips: 0, potatoes: 3, brews: 1 });
      await close(barrel);
      await regulars();
      await find.scrollIntoViewIfNeeded();
      assert.match(await find.innerText(), /Bring.*Turnip.*Your garden/i);
      await shot('spent');
    } else {
      await close(barrel);
      // Only the random arrival is staged here. The real sit-down tick owns the dialogue, mark and seeds.
      await page.evaluate(() => {
        const { api } = window.__ph3d;
        const s = api.state;
        const seat = s.items.find(i => i.roomId === s.tavern.roomId && /chair|bench|stool/.test(i.typeId));
        const guest = {
          id: -942, groupId: -942, kind: 'browser', regular: 'fenna_dibble', look: s.look,
          x: seat.x, y: seat.y, facing: 'up', path: [], speed: 72, phase: 'to_seat',
          seat: { uid: seat.uid, index: 0 }, seated: false, tolerance: 2, waitMs: 0, order: null,
          patienceMs: 120000, warned: false, talkInMs: 90000, sipInMs: 0, reaction: null,
        };
        const key = 'regular:fenna_dibble';
        const seen = { ...s.player.seen, [key]: { ...s.player.seen[key], count: s.player.seen[key].count + 1 } };
        api.commit({ ...s, player: { ...s.player, seen }, tavern: { ...s.tavern, guests: [guest] } });
      });
      await page.locator('.regular-tag:visible .regular-line:visible').filter({ hasText: /fresh from your land/i }).waitFor();
      assert.deepEqual(await read(), thanked);
      await shot('thanks');
      await regulars();
      assert.equal(await find.count(), 0);
      await recipe('potato_stew');
      await checkButton(cook, 'Cook x2', false, 'two-cleared');
      assert.equal(await smaller.count(), 0);
      if (device === 'desktop') {
        await press(cook);
        await page.waitForFunction(() => window.__ph3d.api.state.tavern.cooks.some(c => c.food === 'potato_stew' && c.qty === 2));
        assert.deepEqual(await read(), { ...thanked, turnips: 0, potatoes: 0, cooks: 1 });
        assert.deepEqual(errors, []);
        console.log(device, await read());
        return;
      }
      await close(stove);
      await regulars();
      await recipe('root_ale');
      await checkButton(brew, 'Brew', false, 'brew-cleared');
      assert.deepEqual(await read(), thanked);
      await press(brew);
      await page.waitForFunction(() => window.__ph3d.api.state.tavern.brews.some(b => b.drink === 'root_ale'));
      assert.deepEqual(await read(), { ...thanked, turnips: 0, potatoes: 3, brews: 1 });
    }
    console.log(device, await read());
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(device, await read().catch(() => null), errors);
    await shot('failed').catch(() => {});
    throw e;
  } finally { await page.close(); }
}

const server = await createServer({
  root: resolve('client'), logLevel: 'warn',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  for (const device of devices) {
    for (const turnips of device[0] === 'compare' ? [3, 4] : [2])
      await play(browser, server.resolvedUrls.local[0], ...device, turnips);
  }
} finally {
  await browser?.close();
  await server.close();
}
