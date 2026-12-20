// node e2e/tools/find-play.mjs [touch|desktop|off|busy]. Local saves only. Two staged visits to the same table.
// Set FIND_VIDEO=1 to keep a local WebM of each emulated touch scenario in tools/out/studio-find/.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const out = fileURLToPath(new URL('../../tools/out/studio-find/', import.meta.url));
const devices = [
  ['touch', 360, 780, true],
  ['desktop', 1280, 800, false],
  ['off', 320, 740, true],
  ['busy', 320, 740, true],
].filter(([name]) => !process.argv[2] || name === process.argv[2]);
assert.ok(devices.length, 'Expected touch, desktop, off or busy');

async function reachRecipe(page, menu, shot) {
  const cdp = await page.context().newCDPSession(page);
  const button = menu.locator('[data-request="root_ale"] .tonight-prepare');
  await button.waitFor();
  assert.match(await button.innerText(), /recipe/i);
  const body = menu.locator('.panel-body');
  const area = await body.boundingBox();
  const mid = area.y + area.height / 2;
  const start = await body.evaluate(el => el.scrollTop);
  for (let i = 0; i < 6; i++) {
    const { x, y, hit } = await button.evaluate(el => {
      const b = el.getBoundingClientRect();
      const x = b.left + b.width / 2, y = b.top + b.height / 2;
      return { x, y, hit: el.contains(document.elementFromPoint(x, y)) };
    });
    const scroll = await body.evaluate(el => el.scrollTop);
    if (i && hit && Math.abs(start - scroll) > 5) {
      await shot('recipe');
      await page.touchscreen.tap(x, y);
      await page.locator('.brewing-panel:visible [data-tap-recipe="root_ale"]').waitFor({ timeout: 90000 });
      await page.waitForFunction(() => document.activeElement?.dataset.tapRecipe === 'root_ale');
      console.log('Recipe reached after', i, 'swipe(s)');
      await shot('barrel');
      return;
    }
    // Physical touch events only. A locator tap would silently scroll the recipe into view.
    const distance = Math.min(area.height * .45, Math.max(100, Math.abs(y - mid))) * (y < mid ? -1 : 1);
    for (let n = 0; n <= 10; n++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: n ? 'touchMove' : 'touchStart',
        touchPoints: [{ id: 1, x: area.x + area.width / 2, y: mid + distance * (.5 - n / 10) }],
      });
    }
    await page.waitForTimeout(140);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(350);
  }
  assert.fail('Could not swipe to the Root ale recipe');
}

async function play(browser, url, device, width, height, touch) {
  const viewport = { width, height };
  const recordVideo = touch && process.env.FIND_VIDEO === '1' ? { dir: out, size: viewport } : undefined;
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch, serviceWorkers: 'block', recordVideo });
  const video = page.video();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const press = locator => touch ? locator.tap() : locator.click();
  const menu = page.locator('.menu-panel:visible');
  const find = menu.locator('.regulars-finds [data-regular="fenna_dibble"][data-find="turnip"]');
  const soup = menu.locator('.regulars-tonight .regular-row').filter({ hasText: /Fenna/ });
  const shot = async step => {
    const file = device + '-' + step + '.png';
    await page.screenshot({ path: out + file, scale: 'css' });
    console.log(new Date().toISOString(), width, height, file);
  };
  const regulars = async () => {
    const { x, y } = await page.evaluate(() => {
      const { view, rig } = window.__ph3d;
      const p = view.topOf(view.items.find(i => i.typeId === 'register').uid).clone();
      p.y -= .2;
      return rig.toScreen(p);
    });
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await press(menu.locator('.tab-btn[aria-label="Menu"]'));
    for (const fold of ['.menu-more', '.regulars-fold']) {
      if (!(await menu.locator(fold + '[open]').count())) await press(menu.locator(fold + ' > summary'));
    }
    if (device === 'busy') {
      await find.waitFor();
      assert.equal(await menu.locator('.regulars-finds [data-find]').count(), 4);
      return;
    }
    // Fenna's food order is independent of the item she wants to see.
    if (device === 'off') {
      await find.waitFor();
      assert.equal(await menu.locator('.regulars-tonight').count(), 0);
      return;
    }
    await soup.waitFor();
    assert.match(await soup.innerText(), /Fenna[\s\S]*(Next visit|Later|Request).*Carrot soup/i);
  };
  const read = () => page.evaluate(async () => {
    const { api } = window.__ph3d;
    const { seen } = api.state.player;
    const { materials } = await api.getInventory();
    return {
      turnips: materials.turnip ?? 0,
      pending: seen['world_ask:fenna_dibble:turnip']?.count,
      thanks: seen['world_thanks:fenna_dibble']?.count ?? 0,
    };
  });
  const sit = async id => {
    await press(menu.locator('.panel-close'));
    await menu.waitFor({ state: 'hidden' });
    // Skip the random arrival. The actual tavern tick handles sitting, speaking and rewards.
    await page.evaluate(guestId => {
      const { api } = window.__ph3d;
      const s = api.state;
      const seat = s.items.find(i => i.roomId === s.tavern.roomId && /chair|bench|stool/.test(i.typeId));
      const guest = {
        id: guestId, groupId: guestId, kind: 'browser', regular: 'fenna_dibble', look: s.look,
        x: seat.x, y: seat.y, facing: 'up', path: [], speed: 72, phase: 'to_seat',
        seat: { uid: seat.uid, index: 0 }, seated: false, tolerance: 2, waitMs: 0, order: null,
        patienceMs: 120000, warned: false, talkInMs: 90000, sipInMs: 0, reaction: null,
      };
      const key = 'regular:fenna_dibble';
      const seen = { ...s.player.seen, [key]: { ...s.player.seen[key], count: s.player.seen[key].count + 1 } };
      api.commit({ ...s, player: { ...s.player, seen }, tavern: { ...s.tavern, guests: [guest] } });
    }, id);
    await page.waitForFunction(guestId => window.__ph3d.api.state.tavern.guests.some(g => g.id === guestId && g.seated), id);
  };
  try {
    await page.addInitScript(day => {
      localStorage.setItem('ph3d:updateLettersOff', '1');
      const now = Date.now;
      const offset = Date.UTC(2026, 11, day, 19) - now();
      Date.now = () => now() + offset;
    }, ['off', 'busy'].includes(device) ? 21 : 24); // Monday off, Thursday one of Fenna's evenings.
    await page.goto(url + 'three.html?e2e', { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await press(page.getByText('Open my tavern', { exact: true }));
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    await page.evaluate(async busy => {
      // Returning keeper. The first-steps tutorial intentionally holds back guest dialogue.
      window.dispatchEvent(new Event('guide-skip-all'));
      const { api, tavern } = window.__ph3d;
      const s = api.state;
      const seen = {
        ...s.player.seen,
        'regular:fenna_dibble': { count: 3, firstSeenAt: api.now() - 86400000 },
        'world_ask:fenna_dibble:turnip': { count: 1, firstSeenAt: api.now() - 60000 },
      };
      if (busy) {
        for (const [id, item] of Object.entries({ brannoc_flint: 'iron_ore', nell_brackwater: 'shell', odo_lantry: 'crypt_shard' })) {
          seen['regular:' + id] = seen['regular:fenna_dibble'];
          seen['world_ask:' + id + ':' + item] = seen['world_ask:fenna_dibble:turnip'];
        }
        seen['regular:tam_rook'] = seen['regular:fenna_dibble'];
      }
      api.commit({
        ...s, player: { ...s.player, seen, materials: { ...s.player.materials, turnip: 0, root_ale: 0 } },
        tavern: { ...s.tavern, ...(busy ? { taps: [], stash: [], brews: [] } : {}), guests: [], serveQueue: [], nextGuestInMs: 600000 },
      });
      await tavern.store.refresh();
    }, device === 'busy');
    await page.waitForTimeout(1700);
    await regulars();
    await shot('opened');
    if (device === 'busy') {
      await reachRecipe(page, menu, shot);
      assert.deepEqual(errors, []);
      return;
    }
    await find.scrollIntoViewIfNeeded();
    assert.match(await find.innerText(), /Fenna[\s\S]*Bring[\s\S]*Turnip/i);
    if (device !== 'off') assert.equal(await soup.getAttribute('data-request'), 'carrot_soup');
    await shot('missing');
    if (device === 'off') {
      assert.deepEqual(errors, []);
      return;
    }
    await sit(-941);
    assert.deepEqual(await read(), { turnips: 0, pending: 1, thanks: 0 });

    // Stand in for a trip to the garden. Preserve the observed request and thanks counters.
    await page.evaluate(async () => {
      const { api, tavern } = window.__ph3d;
      const s = api.state;
      api.commit({
        ...s, player: { ...s.player, materials: { ...s.player.materials, turnip: 2 } },
        tavern: { ...s.tavern, guests: [], serveQueue: [] },
      });
      await tavern.store.refresh();
    });
    await regulars();
    await find.scrollIntoViewIfNeeded();
    assert.match(await find.innerText(), /Fenna[\s\S]*In bag[\s\S]*Turnip/i);
    assert.equal(await soup.locator('[data-later="carrot_soup"]').count(), 1);
    assert.deepEqual(await read(), { turnips: 2, pending: 1, thanks: 0 });
    await shot('in-bag');
    await sit(-942);
    const thanks = page.locator('.regular-tag:visible .regular-line:visible').filter({ hasText: /turnip/i });
    await thanks.waitFor();
    assert.match(await thanks.innerText(), /fresh from your land/i);
    await shot('thanks');
    await regulars();
    await soup.scrollIntoViewIfNeeded();
    assert.equal(await menu.locator('.regulars-finds').count(), 0);
    const result = await read();
    assert.deepEqual(result, { turnips: 2, pending: 0, thanks: 1 });
    console.log(device, result);
    await shot('cleared');
    // Touching the register must leave the bar open, even with Renown under the finger.
    // A deliberate second press (or keyboard activation) should still work.
    const rank = menu.locator('button.renown-row');
    await rank.scrollIntoViewIfNeeded();
    if (touch) await press(rank);
    else await rank.press('Enter');
    await page.locator('.renown-panel:visible').waitFor();
    await shot('renown');
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(device, await read().catch(() => null), errors);
    await shot('failed').catch(() => {});
    throw e;
  } finally {
    await page.close();
    if (video) {
      await video.saveAs(out + device + '.webm');
      await video.delete();
      console.log('Video', device + '.webm');
    }
  }
}

const server = await createServer({
  root: fileURLToPath(new URL('../../client/', import.meta.url)), logLevel: 'warn',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  for (const device of devices) {
    try { await play(browser, server.resolvedUrls.local[0], ...device); }
    catch (e) { console.error(e); process.exitCode = 1; }
  }
} finally {
  await browser?.close();
  await server.close();
}
