// node e2e/tools/cabinet-play.mjs. Load a legacy room, recover its curtains and try the same hook again.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const out = fileURLToPath(new URL('../../tools/out/cabinet/', import.meta.url));
const vite = await createServer({
  root: fileURLToPath(new URL('../../client/', import.meta.url)),
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
});
let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  for (const [device, width, height, touch] of [['desktop', 1100, 760, false], ['phone', 360, 780, true]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    const press = l => touch ? l.tap() : l.click();
    const shot = async name => {
      await page.waitForTimeout(450);
      await page.screenshot({ path: out + ['after', device, name].join('-') + '.png', scale: 'css' });
    };
    const tapWorld = async (x, y, z) => {
      const p = await page.evaluate(([x, y, z]) => {
        const { rig } = window.__ph3d;
        return rig.toScreen(rig.camera.position.clone().set(x, y, z));
      }, [x, y, z]);
      assert(p.x > 0 && p.x < width && p.y > 0 && p.y < height, JSON.stringify(p));
      if (touch) await page.touchscreen.tap(p.x, p.y);
      else await page.mouse.click(p.x, p.y);
    };
    const menu = page.locator('.item-menu:visible');
    const choose = async name => {
      await press(page.locator('.pieces-btn:visible'));
      const row = page.locator('.pieces-row').filter({ has: page.getByText(name, { exact: true }) });
      await row.scrollIntoViewIfNeeded();
      if (name === 'Window curtains') {
        await shot('02-pieces');
        assert.match(await row.locator('.pieces-count').innerText(), /1 hidden/i);
      }
      await press(row);
      assert.equal(await menu.locator('.item-name').innerText(), name);
    };
    const pickUp = async uid => {
      await press(menu.locator('[aria-label="Pick up"]'));
      await page.waitForFunction(id => {
        const { view, api } = window.__ph3d;
        return !view.model(id) && api.state.items.find(i => i.uid === id)?.roomId === null;
      }, uid);
    };
    const aimFromBag = async () => {
      await page.waitForTimeout(500);
      // Only a quiet Build session in the keeper's own tavern can give way to the bag.
      const buildButton = page.locator('button[aria-label="Build (B)"]').first();
      assert.equal(await buildButton.getAttribute('aria-pressed'), 'true');
      assert.deepEqual(await page.evaluate(() => {
        const { view, build } = window.__ph3d;
        return [view.room.kind, build.busy, build.placer.active];
      }), ['shop', true, false]);
      assert.equal(await page.locator('.inv3d-grid:visible').count(), 0);
      await press(page.locator('.hotbar-bag:visible'));
      await page.locator('.inv3d-grid:visible').waitFor({ timeout: 5000 });
      await page.waitForFunction(() => !window.__ph3d.build.busy, null, { timeout: 5000 });
      assert.equal(await buildButton.getAttribute('aria-pressed'), 'false');
      assert.equal(await page.locator('.pieces-btn:visible').count(), 0);
      console.log(device, 'Opened bag with one press and left Build');
      await shot('bag');
      await press(page.locator('.inv3d-grid .inv3d-cell[data-id="window_curtains"]:visible'));
      await press(page.locator('.inv3d-place:visible'));
      await page.waitForFunction(() => window.__ph3d.build.placer.typeId === 'window_curtains');
      await page.waitForTimeout(700);
      // The left wall's face, at the exact middle height of the old curtain (57 px tall).
      await tapWorld(0.01, (4 + 57 / 2) / 32, 400 / 32);
      await page.waitForFunction(() => window.__ph3d.build.placer.side === 'left');
      const plan = await page.evaluate(() => window.__ph3d.build.placer.planned);
      assert.deepEqual([plan.x, plan.y, plan.z, plan.wallSide], [0, 400, 4, 'left']);
      return plan.ok;
    };
    try {
      await page.addInitScript(() => {
        localStorage.setItem('ph3d:updateLettersOff', '1');
        localStorage.setItem('ph3d:pixel-hotel.guide-v2', JSON.stringify({ active: false, legacyDone: true }));
      });
      await page.goto(vite.resolvedUrls.local[0] + 'three.html?e2e&hour=15&stage=0', { timeout: 90000 });
      await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
      await press(page.getByText('Open my tavern', { exact: true }));
      await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
      await page.waitForTimeout(1400);
      await page.evaluate(async () => {
        window.dispatchEvent(new Event('guide-skip-all'));
        const { api, view, rig, build, inventory, tavern } = window.__ph3d;
        const s = api.state;
        const common = { roomId: view.room.id, ownerId: view.room.ownerId, facing: 'down', onItemUid: null };
        // Curtains can cover a window. A refusal here must come from the cabinet.
        const hook = { ...common, uid: 99901, typeId: 'window_curtains', x: 0, y: 400, wallSide: 'left', z: 4 };
        const cabinet = { ...common, uid: 99902, typeId: 'shelf', x: 32, y: 416 };
        const items = [...s.items.filter(i => !['window_curtains', 'shelf'].includes(i.typeId)), hook, cabinet];
        api.commit({ ...s, items, nextUid: Math.max(s.nextUid, 99903), tavern: { ...s.tavern, closed: true, guests: [], serveQueue: [] } });
        view.setItems(items);
        build.setItems(items);
        await inventory.refresh();
        await tavern.store.refresh();
        const pts = [];
        for (const x of [-1, 3]) for (const z of [10.5, 14.5]) for (const y of [0, 2.3]) pts.push(rig.camera.position.clone().set(x, y, z));
        rig.frame(pts, { x: 0, y: 0, w: innerWidth, h: innerHeight }, 3);
        rig.jumpTo = () => {};
        rig.frame = () => rig.camera.zoom;
        rig.pan = () => {};
      });
      await shot('01-old-room');
      const hook = () => page.evaluate(() => {
        const { api, view } = window.__ph3d;
        const item = api.state.items.find(i => i.uid === 99901);
        return [item.x, item.y, item.z, item.wallSide, view.model(item.uid)?.visible];
      });
      assert.deepEqual(await hook(), [0, 400, 4, 'left', false]);
      await press(page.locator('button[aria-label^="Build"]:visible').first());
      assert.match(await page.locator('.pieces-btn:visible').innerText(), /1 hidden/i);
      await choose('Window curtains');
      assert.match(await menu.locator('.item-line').innerText(), /Hidden. Tap a clear wall or pick up/i);
      await shot('03-old-hook');
      await press(menu.locator('[aria-label="Done"]'));
      await choose('Shelf');
      await pickUp(99902);
      await shot('04-restored');
      assert.equal((await page.locator('.pieces-btn:visible .pieces-word').innerText()).trim(), 'Pieces');
      assert.deepEqual(await hook(), [0, 400, 4, 'left', true]);
      await tapWorld(0.16, 1.05, 400 / 32);
      assert.equal(await menu.locator('.item-name').innerText(), 'Window curtains');
      await pickUp(99901);
      // Put only the cabinet back for the new placement attempt.
      await page.evaluate(async () => {
        const { api, build, view, inventory } = window.__ph3d;
        const s = api.state;
        const items = s.items.map(i => i.uid === 99902 ? { ...i, roomId: view.room.id, x: 32, y: 416, facing: 'down' } : i);
        api.commit({ ...s, items });
        build.setItems(items);
        view.setItems(items);
        await inventory.refresh();
      });
      const allowed = await aimFromBag();
      await shot('05-same-hook');
      assert.equal(allowed, false);
      assert.equal(await page.locator('.place-bar:visible .ok').isDisabled(), true);
      assert.match(await page.locator('.prep-preview:visible').innerText(), /free spot/i);
      await press(page.locator('.place-bar:visible .no'));
      await page.waitForFunction(() => !window.__ph3d.build.placer.active);
      assert.deepEqual(await page.evaluate(async () => {
        const { api, view } = window.__ph3d;
        return [(await api.getInventory()).furniture.filter(i => i.uid === 99901).length, !!view.model(99901), !!view.model(99902)];
      }), [1, false, true]);
      await shot('06-cancelled');
      if (!await page.evaluate(() => window.__ph3d.build.busy)) await press(page.locator('button[aria-label^="Build"]:visible').first());
      await choose('Shelf');
      await pickUp(99902);
      assert.equal(await aimFromBag(), true);
      await shot('07-free-hook');
      await press(page.locator('.place-bar:visible .ok'));
      await page.waitForFunction(() => window.__ph3d.view.model(99901)?.visible);
      assert.deepEqual(await hook(), [0, 400, 4, 'left', true]);
      await shot('08-placed');
      assert.deepEqual(errors, []);
      console.log(device, { allowed, cancelledToBag: true, restored: true });
    } catch (error) {
      await shot('failed');
      console.error(device, errors);
      throw error;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await vite.close();
}
