// Vanuit de studio: node e2e/tools/levels-play.mjs [desktop|touch]
// Lokale proef met een verse spelstand. Alleen de beginsituatie is voorbereid.
// Menu → Room → Upgrade opent L2 en L3. Build the cellar opent de kelder.
// De proef leest de 3D-projectie voor echte tikken. Geen verplaatsing via de test-API.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const out = fileURLToPath(new URL('../../tools/out/studio-levels/', import.meta.url));
const screens = [
  { name: 'desktop', width: 1280, height: 800, touch: false },
  { name: 'touch', width: 360, height: 780, touch: true },
].filter(screen => !process.argv[2] || screen.name === process.argv[2]);
assert.ok(screens.length, 'Kies desktop of touch');

async function visit(browser, url, { name, width, height, touch }) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const press = button => touch ? button.tap() : button.click();
  const wait = () => page.waitForTimeout(900);
  const shot = async step => {
    await page.screenshot({ path: out + name + '-' + step + '.png', scale: 'css' });
    console.log(name, step, await page.evaluate(() => {
      const { view, me, rig, api } = window.__ph3d;
      const { id, kind, level, w, h } = view.room;
      return { id, kind, level, w, h, player: me.pos, yaw: rig.yaw, zoom: rig.camera.zoom, gems: api.state.player.wallet.gems };
    }));
  };
  const room = page.locator('.room-panel:visible');
  const openRoom = async () => {
    await press(page.locator('.gm3d-btn:visible'));
    await press(page.locator('.gm3d-tile[data-tile="room"]:visible'));
    await room.locator('.room-facts').waitFor();
  };
  const confirm = async (label, cost) => {
    const yes = page.locator('.confirm-panel:visible .confirm-yes');
    assert.equal(await yes.innerText(), label + ' for ' + cost);
    await press(yes);
    await room.waitFor({ state: 'hidden' });
  };
  const arrive = async (kind, level, gems) => {
    await page.waitForFunction(([kind, level]) => {
      const { room } = window.__ph3d.view;
      return room.kind === kind && room.level === level;
    }, [kind, level], { timeout: 60000 });
    await wait();
    assert.equal(await page.evaluate(() => window.__ph3d.api.state.player.wallet.gems), gems);
  };

  // Eén draai via de bediening. Controleer het kompas, de tas en de terugweg naar de beginhoek.
  const controls = async label => {
    if (touch) {
      const cdp = await page.context().newCDPSession(page);
      for (let i = 0; i <= 12; i++) {
        const a = i * Math.PI / 24;
        const touchPoints = [-1, 1].map((side, id) => ({
          id: id + 1, x: width * .65 + side * 72 * Math.cos(a), y: height * .47 + side * 72 * Math.sin(a),
        }));
        await cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints });
        await page.waitForTimeout(35);
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
    } else await page.keyboard.press('c');
    // At home the compass uses opacity:0, which still matches Playwright's :visible.
    const compass = page.locator('.rot3d:not(.rot3d-home) .rot3d-compass:visible');
    await compass.waitFor();
    await wait();
    const bag = page.locator('.hotbar-bag:visible');
    await press(bag);
    await page.waitForFunction(() => window.__ph3d.invDrawer.isOpen);
    await wait();
    await shot(label + '-tas');
    await press(bag);
    await page.waitForFunction(() => !window.__ph3d.invDrawer.isOpen);
    await wait();
    await press(compass);
    await compass.waitFor({ state: 'hidden' });
    await wait();
  };

  // Klik op het zichtbare model of de deur op de gewone spelcamera.
  const tapWorld = async target => {
    const p = await page.evaluate(target => {
      const { view, rig } = window.__ph3d;
      const door = view.doors.children.find(d => d.userData.doorId === target && d.visible);
      const item = view.items.find(i => i.roomId === view.room.id && i.typeId === target);
      const spot = door ? door.position.clone() : item && view.topOf(item.uid)?.clone();
      if (!spot) throw Error('Geen zichtbaar doel voor ' + target);
      spot.y = door ? 0.9 : spot.y - .2;
      return rig.toScreen(spot);
    }, target);
    assert.ok(p.x > 0 && p.x < width && p.y > 0 && p.y < height, target + ' buiten beeld ' + JSON.stringify(p));
    if (touch) await page.touchscreen.tap(p.x, p.y);
    else await page.mouse.click(p.x, p.y);
  };

  try {
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    // stage=0 toont de kamerkaarten. Deze proef meet geen vrijspeelvoorwaarden.
    await page.goto(url + 'three.html?e2e&stage=0', { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await press(page.getByText('Open my tavern', { exact: true }));
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 90000 });
    const tavernId = await page.evaluate(async () => {
      window.dispatchEvent(new Event('guide-skip-all'));
      const { api, tavern, view } = window.__ph3d;
      const s = api.state;
      api.commit({
        ...s,
        player: { ...s.player, level: 2, wallet: { ...s.player.wallet, gems: 1500 }, materials: { ...s.player.materials, root_ale: 1 } },
        tavern: { ...s.tavern, closed: true, guests: [], serveQueue: [], tray: [] },
      });
      await tavern.store.refresh();
      return view.room.id;
    });
    await arrive('shop', 1, 1500);
    await shot('L1');
    let purse = 1500;
    for (const [level, cost] of [[2, 300], [3, 800]]) {
      await openRoom();
      await press(room.getByRole('button', { name: /^Upgrade:/ }));
      await confirm('Upgrade', cost);
      purse -= cost;
      await arrive('shop', level, purse);
      assert.equal(await page.evaluate(() => window.__ph3d.view.room.id), tavernId);
      await shot('L' + level);
      await controls('L' + level);
      await tapWorld('register');
      const bar = page.locator('.menu-panel:visible');
      await press(bar.locator('.tab-btn[aria-label="Menu"]'));
      await shot('L' + level + '-kassa');
      await press(bar.locator('.panel-close'));
      await bar.waitFor({ state: 'hidden' });
    }

    await openRoom();
    await press(room.getByRole('button', { name: /^Build the cellar:/ }));
    await confirm('Build', 300);
    purse -= 300;
    await arrive('cellar', 1, purse);
    await shot('kelder');
    await controls('kelder');
    await tapWorld('keg_rack');
    const rack = page.locator('.cask-panel:visible');
    const slot = rack.locator('.cask-card.empty').first();
    assert.match(await slot.innerText(), /Root ale/i);
    await press(slot.getByRole('button', { name: 'Fill', exact: true }));
    await rack.locator('.cask-card.tier-fresh').waitFor();
    await shot('kelder-gevuld');
    await press(rack.locator('.panel-close'));
    await rack.waitFor({ state: 'hidden' });
    await wait();
    await tapWorld('cellar_to_tavern');
    await arrive('shop', 3, purse);
    await shot('terug-L3');
    const result = await page.evaluate(() => {
      const { api, view } = window.__ph3d;
      const { player, tavern } = api.state;
      return [view.room.id, player.materials.root_ale ?? 0, tavern.casks.map(c => [c.drink, c.mugs])];
    });
    assert.deepEqual(result, [tavernId, 0, [['root_ale', 1]]]);
    assert.deepEqual(errors, []);
  } catch (error) {
    await shot('fout').catch(() => {});
    console.error(name, errors, await page.locator('body').innerText().catch(() => ''));
    throw error;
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
  for (const screen of screens) {
    try { await visit(browser, server.resolvedUrls.local[0], screen); }
    catch (error) { console.error(error); process.exitCode = 1; }
  }
} finally {
  await browser?.close();
  await server.close();
}
