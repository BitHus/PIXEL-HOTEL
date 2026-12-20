// node e2e/tools/prize-play.mjs. Local room, staged prizes, real pointer and touch actions.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../../client/', import.meta.url));

async function play(browser, base, device, width, height, touch) {
  const folder = new URL('../../tools/out/studio-prizes/' + device + '/', import.meta.url);
  await mkdir(folder, { recursive: true });
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: touch, isMobile: touch,
    reducedMotion: 'no-preference', serviceWorkers: 'block',
  });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  const shot = name => page.screenshot({ path: fileURLToPath(new URL(name + '.png', folder)), scale: 'css' });
  const press = locator => touch ? locator.tap() : locator.click();
  const tapModel = async (uid, x, y, z) => {
    const p = await page.evaluate(({ uid, x, y, z }) => {
      const { view, rig } = window.__ph3d;
      const m = view.model(uid);
      if (!m?.visible) throw Error('Hidden model ' + uid);
      return rig.toScreen(m.localToWorld(m.position.clone().set(x, y, z)));
    }, { uid, x, y, z });
    assert(p.x > 0 && p.x < width && p.y > 0 && p.y < height, JSON.stringify({ uid, p }));
    if (touch) await page.touchscreen.tap(p.x, p.y);
    else await page.mouse.click(p.x, p.y);
  };
  const result = { device, automated: true, goal: 'Squish the toy, select a trophy and rehang three stickers', actions: [], errors };
  let start;
  const note = action => result.actions.push({ action, ms: Math.round(performance.now() - start) });
  try {
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === new URL(base).origin ? route.continue() : route.abort();
    });
    await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
    await page.goto(base + 'three.html?notitle&e2e&hour=15&stage=0', { timeout: 90000 });
    await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
    await press(page.getByText('Open my tavern', { exact: true }));
    await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
    await page.waitForTimeout(1400);
    // Use the same camera for each run. Keep both windows and the suite door clear.
    result.materials = await page.evaluate(async () => {
      window.dispatchEvent(new Event('guide-skip-all'));
      const { api, view, rig, tavern, build } = window.__ph3d;
      const s = api.state;
      const roomId = view.room.id;
      const common = { roomId, ownerId: view.room.ownerId, facing: 'down', onItemUid: null };
      const pieces = [
        ...['star', 'moon', 'sun'].map((name, i) => ({
          ...common, uid: 99001 + i, typeId: 'claw_sticker_' + name,
          wallSide: 'left', x: 0, y: 336 + i * 64, z: 30,
        })),
        ...['brews', 'ores', 'fish'].map((name, i) => ({
          ...common, uid: 99004 + i, typeId: 'trophy_' + name, x: 16, y: 352 + i * 40,
        })),
        { ...common, uid: 99007, typeId: 'claw_plush_slime', x: 72, y: 400 },
        { ...common, uid: 99008, typeId: 'claw_toy_blocks', x: 72, y: 352 },
      ];
      const items = [...s.items, ...pieces];
      api.commit({ ...s, items, nextUid: Math.max(s.nextUid, 99009), tavern: { ...s.tavern, closed: true, guests: [], serveQueue: [] } });
      view.setItems(items);
      build.setItems(items);
      await window.__ph3d.inventory.refresh();
      await tavern.store.refresh();
      const points = [];
      for (const x of [-0.5, 3]) for (const z of [9.7, 15.3]) for (const y of [0, 2.6]) {
        points.push(rig.camera.position.clone().set(x, y, z));
      }
      rig.frame(points, { x: 10, y: 75, w: innerWidth - 30, h: innerHeight - 170 }, 3);
      rig.jumpTo = () => {};
      rig.frame = () => rig.camera.zoom;
      rig.pan = () => {};
      return pieces.map(({ uid, typeId }) => {
        const model = view.model(uid);
        if (!model) throw Error('Missing ' + typeId);
        const surfaces = [];
        model.traverse(o => {
          if (o.isMesh) surfaces.push([o.material.roughness, o.material.metalness]);
        });
        return { typeId, surfaces };
      });
    });
    for (const { typeId, surfaces } of result.materials.filter(m => m.typeId.startsWith('trophy_'))) {
      assert(surfaces.length && surfaces.every(([r, m]) => r >= 0.8 && m === 0), typeId);
    }
    await page.waitForTimeout(650);
    await shot('display');
    await page.evaluate(() => {
      let part;
      window.__ph3d.view.model(99007).traverse(o => { if (o.userData.poke === 'squish') part = o; });
      if (!part) throw Error('Missing squish part');
      const rest = part.scale.y;
      const sample = window.prizeTest = { min: 1, now: 1, done: false };
      function frame() {
        sample.now = part.scale.y / rest;
        sample.min = Math.min(sample.min, sample.now);
        if (sample.min < 0.99 && sample.now === 1) sample.done = true;
        else requestAnimationFrame(frame);
      }
      frame();
    });
    start = performance.now();
    note('Tap plush slime');
    await tapModel(99007, 0, 0.25, 0.15);
    await page.waitForFunction(() => window.prizeTest.done, null, { timeout: 10000 });
    result.squish = await page.evaluate(() => window.prizeTest);
    note('Toy compressed and returned to rest');
    await press(page.locator('#ui button[aria-label^="Build"]:visible').first());
    await page.waitForTimeout(850);
    const menu = page.locator('.item-menu:visible');
    await tapModel(99004, 0, 0.72, 0);
    await menu.waitFor();
    assert.match(await menu.locator('.item-name').innerText(), /First Round/i);
    note('Select First Round trophy');
    await shot('trophy');
    await press(menu.locator('[aria-label="Done"]'));
    await page.waitForTimeout(650);
    // The west wall has plain panels at 336, 400 and 464. The suite door ends at 320.
    for (const [name, uid, along, height] of [['moon', 99002, 400, 31], ['star', 99001, 336, 31], ['sun', 99003, 464, 30]]) {
      if (!await page.evaluate(() => window.__ph3d.build.busy)) {
        await press(page.locator('button[aria-label^="Build"]:visible').first());
      }
      await tapModel(uid, name === 'moon' ? -0.24 : 0, 0.5, 0.08);
      await menu.waitFor({ timeout: 8000 });
      assert.match(await menu.locator('.item-name').innerText(), new RegExp(name, 'i'));
      note('Select ' + name);
      await shot(name);
      await press(menu.locator('[aria-label="Pick up"]'));
      await page.waitForFunction(id => {
        const { api, view } = window.__ph3d;
        return api.state.items.find(i => i.uid === id)?.roomId === null && !view.model(id)
          && view.model(99004)?.visible && view.model(99007)?.visible;
      }, uid);
      note(name + ' back in bag and neighbours still visible');
      if (name === 'moon') await shot('picked-up');
      await press(page.locator('.hotbar-bag:visible'));
      const id = 'claw_sticker_' + name;
      await press(page.locator('.inv3d-grid .inv3d-cell[data-id="' + id + '"]:visible'));
      await press(page.locator('.inv3d-place:visible'));
      await page.waitForFunction(type => window.__ph3d.build.placer.typeId === type, id);
      await page.waitForTimeout(700);
      // The starting hooks at 30 px are legal. Normal input snaps to four pixels.
      const p = await page.evaluate(({ along, height }) => {
        const { rig } = window.__ph3d;
        return rig.toScreen(rig.camera.position.clone().set(.01, (28 + height / 2) / 32, along / 32));
      }, { along, height });
      if (touch) await page.touchscreen.tap(p.x, p.y);
      else await page.mouse.click(p.x, p.y);
      await page.waitForFunction(() => window.__ph3d.build.placer.side === 'left', null, { timeout: 8000 });
      const plan = await page.evaluate(() => window.__ph3d.build.placer.planned);
      console.log(device, name, plan);
      assert.deepEqual([plan.x, plan.y, plan.z, plan.wallSide, plan.ok], [0, along, 28, 'left', true]);
      await press(page.locator('.place-bar:visible .ok'));
      await page.waitForFunction(id => window.__ph3d.view.model(id)?.visible && !window.__ph3d.build.placer.active, uid);
      assert.deepEqual(await page.evaluate(id => {
        const { view, api } = window.__ph3d;
        const i = api.state.items.find(item => item.uid === id);
        return [i.roomId === view.room.id, i.x, i.y, i.z, i.wallSide, view.wallCovered(id)];
      }, uid), [true, 0, along, 28, 'left', false]);
      note('Placed ' + name + ' on the clear wall');
    }
    await shot('placed');
    assert.deepEqual(errors, []);
    result.outcome = 'passed';
  } catch (e) {
    result.outcome = 'stopped';
    result.error = String(e);
    await shot('failed').catch(() => {});
    throw e;
  } finally {
    console.log(device, result.outcome, result.actions);
    await writeFile(new URL('attempt.json', folder), JSON.stringify(result, null, 2));
    await page.close();
  }
}

const vite = await createServer({
  root, logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
});
let browser;
try {
  await vite.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  for (const device of [['desktop', 1100, 760, false], ['touch', 360, 780, true]]) {
    await play(browser, vite.resolvedUrls.local[0], ...device);
  }
} finally {
  await browser?.close();
  await vite.close();
}
