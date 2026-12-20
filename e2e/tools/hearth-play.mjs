// node e2e/tools/hearth-play.mjs. Disposable local save, real WebGL room and tavern store.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const out = new URL('../../tools/out/hearth-play/', import.meta.url);
await mkdir(out, { recursive: true });
const server = await createServer({
  root: fileURLToPath(new URL('../../client/', import.meta.url)), logLevel: 'warn',
  server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 480 }, serviceWorkers: 'block', reducedMotion: 'no-preference' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(server.resolvedUrls.local[0] + 'three.html?e2e&hour=15');
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await page.getByText('Open my tavern', { exact: true }).click();
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
  await page.evaluate(() => clearInterval(window.__ph3d.api.clock));

  async function sample(name, roaring, seated = true, open = true) {
    const { image, ...data } = await page.evaluate(async ({ roaring, seated, open, kitchen }) => {
      const { api, tavern, view, stage, rig } = window.__ph3d;
      const state = api.state;
      const seat = state.items.find(i => i.roomId === state.tavern.roomId && /stool|chair/.test(i.typeId));
      const guest = { id: -901, kind: 'browser', look: state.look, x: seat.x, y: seat.y, facing: 'up', path: [],
        speed: 72, phase: 'order', groupId: -901, seat: { uid: seat.uid, index: 0 }, seated: true, tolerance: 2,
        waitMs: 60000, order: { item: 'root_ale', price: 5, coins: 5 }, patienceMs: 40000, warned: false,
        talkInMs: 90000, sipInMs: 90000, reaction: null };
      api.commit({ ...state, tavern: { ...state.tavern, guests: seated ? [guest] : [], cheer: roaring ? Array(12).fill(2) : [] } });
      await api.setTavernOpen(open);
      await tavern.store.refresh();
      const world = view.world;
      const fire = world.group.children.find(o => o.isInstancedMesh && o.geometry.hasAttribute('aEmber'));
      // Observe the actual target from the game loop, skipping just the settling time of the fire.
      const adjust = world.hearthCheer;
      let target;
      world.hearthCheer = value => { target = value; adjust(value, 6); };
      try { tavern.update(0, performance.now() / 1000, rig.yaw); }
      finally { world.hearthCheer = adjust; }
      world.cutaway(1, 0.4, 1);
      world.animate(1);
      const matrix = fire.instanceMatrix.array;
      const heights = Array.from({ length: fire.count }, (_, i) => matrix[i * 16 + 5]);
      const lights = [];
      world.group.traverse(o => { if (o.isLight) lights.push([o.color.getHex(), o.intensity]); });
      // Render a close-up from inside the room. Keep both CPU flicker and shader time identical.
      const camera = rig.camera.clone();
      const offset = (kitchen ? 3 : 1) * 16;
      const x = matrix[offset + 12], z = matrix[offset + 14];
      camera.position.set(x + (kitchen ? 3 : 10), 5, z + (kitchen ? 10 : 4));
      camera.lookAt(x, 0.9, z);
      camera.zoom = 3;
      camera.updateProjectionMatrix();
      performance.now = () => 1000;
      try { stage.renderer.render(stage.scene, camera); }
      finally { delete performance.now; }
      return { target, open: tavern.store.view.open, tier: tavern.store.view.house?.tier, heights, lights, image: stage.canvas.toDataURL().split(',')[1] };
    }, { roaring, seated, open, kitchen: name.startsWith('kitchen-') });
    assert.equal(data.open, open);
    await writeFile(new URL(name + '.png', out), Buffer.from(image, 'base64'));
    console.log(name, data.tier, data.target, data.heights);
    return data;
  }
  const quiet = await sample('quiet', false);
  const full = await sample('roaring', true);
  assert.equal(quiet.target, 0);
  assert.equal(full.target, 1);
  assert.equal(full.tier, 'roaring');
  assert.ok(quiet.heights.length >= 3);
  assert.ok(quiet.heights.every(y => y > 0));
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(full.heights[i] / quiet.heights[i] - 1.18) < 0.001);
  assert.deepEqual(full.lights, quiet.lights);
  // The starter stove displaces the built-in kitchen hearth. Free the back wall in this test
  // room to exercise the two kitchen flames in the same instanced mesh as the hall fire.
  await page.evaluate(() => {
    const { view } = window.__ph3d;
    view.setItems(view.items.filter(i => i.typeId !== 'stove' && i.y > 64));
  });
  const kitchen = await sample('kitchen-quiet', false);
  const both = await sample('kitchen-roaring', true);
  assert.equal(kitchen.heights.length, 5);
  assert.ok(kitchen.heights.every(y => y > 0));
  assert.deepEqual(both.heights.slice(3), kitchen.heights.slice(3));
  assert.ok(kitchen.lights.length > 0);
  assert.deepEqual(both.lights, kitchen.lights);
  assert.equal((await sample('empty', true, false)).target, 0);
  assert.equal((await sample('closed', true, true, false)).target, 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const still = await sample('still', false);
  const stillFull = await sample('still-roaring', true);
  assert.equal(stillFull.target, 1);
  assert.deepEqual(still.heights, stillFull.heights);
  assert.deepEqual(errors, []);
  console.log('Passed. Captures in', fileURLToPath(out));
} finally {
  await browser?.close();
  await server.close();
}
