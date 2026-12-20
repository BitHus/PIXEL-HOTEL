// node tools/studio-play.mjs. Fresh local saves, real input. The e2e hook only observes.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { VIEWPORTS } from './shots/states.mjs';

const out = fileURLToPath(new URL('./out/studio-play/', import.meta.url));
await mkdir(out, { recursive: true });

async function play(browser, url, device, [width, height, touch]) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' && !/favicon|GPU stall|ReadPixels/.test(m.text())) errors.push(m.text());
  });
  const shot = async name => {
    await page.screenshot({ path: out + device + '-' + name + '.png', scale: 'css' });
    console.log(device, name);
  };
  const press = locator => touch ? locator.tap() : locator.click();
  // Order cards pulse continuously. Let the entrance animation finish, then hit the centre.
  const pressCard = async locator => {
    await locator.waitFor({ state: 'visible' });
    await page.waitForTimeout(800);
    const box = await locator.boundingBox();
    const px = box.x + box.width / 2, py = box.y + box.height / 2;
    if (touch) await page.touchscreen.tap(px, py);
    else await page.mouse.click(px, py);
  };
  const cdp = await page.context().newCDPSession(page);
  const fingers = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const x = width / 2, y = height / 2;
  try {
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(url + 'three.html?e2e&hour=15', { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await press(page.getByText('Open my tavern', { exact: true }));
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
    await page.evaluate(() => {
      const { api } = window.__ph3d;
      window.startWallet = { gems: api.state.player.wallet.gems, lastId: api.state.ledger.at(-1)?.id ?? 0 };
      window.service = [];
      api.onTavern(e => {
        if (['served', 'coins', 'collected', 'cleared', 'pour_ready'].includes(e.t)) window.service.push(e);
      });
    });
    await page.waitForTimeout(1800);
    await shot('tavern');
    // Turn before ordering. An arbitrary floor coordinate can hit a seated guest
    // and start a pour, which intentionally locks the camera.
    const before = await page.evaluate(() => window.__ph3d.rig.yaw);
    if (touch) {
      for (let i = 0; i <= 10; i++) {
        const points = [-1, 1].map((s, j) => ({ id: j + 1, x: x + s * 55 * Math.cos(i * .08), y: y + s * 55 * Math.sin(i * .08) }));
        await fingers(i ? 'touchMove' : 'touchStart', points);
      }
      await fingers('touchEnd', []);
    } else await page.keyboard.press('c');
    await page.waitForFunction(yaw => Math.abs(window.__ph3d.rig.yaw - yaw) > .1, before, { timeout: 60000 });
    await page.waitForTimeout(650);
    await shot('turned');

    const orders = page.locator('.orders-strip:not([hidden]) .orders-chip:visible');
    const order = orders.first();
    await order.waitFor({ timeout: 120000 });
    const guest = Number(await order.getAttribute('data-guest'));
    await pressCard(order);
    await page.locator('.pour3d:visible').waitFor();
    await shot('pour');
    if (touch) await fingers('touchStart', [{ id: 1, x, y }]);
    else { await page.mouse.move(x, y); await page.mouse.down(); }
    await page.waitForTimeout(950);
    if (touch) await fingers('touchEnd', []);
    else await page.mouse.up();
    await pressCard(page.locator(`.orders-chip[data-guest="${guest}"][data-state="ready"]`));
    await page.waitForFunction(id => window.service.some(e => e.t === 'served' && e.guestId === id), guest, { timeout: 90000 });
    await shot('served');

    const bag = page.locator('.hotbar-bag:visible');
    await press(bag);
    await page.waitForFunction(() => window.__ph3d.invDrawer.isOpen);
    await page.waitForTimeout(500);
    await shot('bag');
    await press(bag);
    await page.waitForFunction(() => !window.__ph3d.invDrawer.isOpen);
    await page.waitForTimeout(500);

    // The guide grants gems on serving. The customer's own bill follows the drink.
    await page.waitForFunction(id => {
      const bill = window.service.find(e => e.t === 'coins' && e.guestId === id);
      return bill && window.service.some(e => e.t === 'cleared' && e.messId === bill.mess.id);
    }, guest, { timeout: 120000 });
    const receipt = await page.evaluate(id => {
      const { api } = window.__ph3d;
      const events = window.service;
      const served = events.findIndex(e => e.t === 'served' && e.guestId === id);
      const bill = events.findIndex(e => e.t === 'coins' && e.guestId === id);
      const pile = events[bill].mess;
      const payments = events.filter(e => e.t === 'collected' && e.messId === pile.id);
      const paid = payments.flatMap(e => e.gains).reduce((n, g) => n + (g.itemId === 'gems' ? g.count : 0), 0);
      const changes = api.state.ledger.filter(e => e.id > window.startWallet.lastId && e.gemsDelta);
      const total = rows => rows.reduce((n, row) => n + row.gemsDelta, 0);
      return {
        ordered: served < bill && bill < events.indexOf(payments[0]),
        payments: payments.length, expected: pile.coins + (pile.gems ?? 0), paid,
        guide: total(changes.filter(e => e.reason === 'guide')),
        tavern: total(changes.filter(e => e.reason === 'tavern')),
        delta: api.state.player.wallet.gems - window.startWallet.gems, ledger: total(changes),
      };
    }, guest);
    console.log(device, 'receipt', receipt);
    assert.ok(receipt.ordered && receipt.guide > 0 && receipt.paid > 0);
    assert.equal(receipt.payments, 1);
    assert.equal(receipt.paid, receipt.expected);
    assert.equal(receipt.tavern, receipt.paid);
    assert.equal(receipt.delta, receipt.ledger);
    // The HUD counts up only after the flying gems land.
    await page.waitForFunction(() =>
      Number(document.querySelector('.hud3d-gems .hud3d-pill-n')?.textContent) === window.__ph3d.api.state.player.wallet.gems);
    await shot('paid');
    const feet = await page.evaluate(() => {
      const { rig, me } = window.__ph3d;
      return rig.toScreen(me.c.root.position);
    });
    assert.ok(feet.x > 0 && feet.x < width && feet.y > 0 && feet.y < height,
      'After closing the bag the innkeeper must remain in view at payment');

    const next = page.locator(`.orders-strip:not([hidden]) .orders-chip:visible[data-state="waiting"]:not([data-guest="${guest}"])`).first();
    await next.waitFor({ timeout: 120000 });
    await shot('next-order');
    const second = Number(await next.getAttribute('data-guest'));
    await pressCard(page.locator(`.orders-chip[data-guest="${second}"][data-state="waiting"]`));
    await page.waitForFunction(id => window.service.some(e => e.t === 'pour_ready' && e.guestId === id), second, { timeout: 90000 });
    await page.locator('.pour3d:visible').waitFor();
    await shot('next');
    if (errors.length) throw new Error(errors.join('\n'));
  } catch (e) {
    console.error(device, errors);
    await shot('failed').catch(() => {});
    throw e;
  } finally { await page.close(); }
}

const server = await createServer({
  root: fileURLToPath(new URL('../client', import.meta.url)), logLevel: 'warn',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  for (const [device, viewport] of [['phone', VIEWPORTS.p], ['desktop', VIEWPORTS.d]]) {
    try { await play(browser, server.resolvedUrls.local[0], device, viewport); }
    catch (e) { console.error(e); process.exitCode = 1; }
  }
} finally {
  await browser?.close();
  await server.close();
}
