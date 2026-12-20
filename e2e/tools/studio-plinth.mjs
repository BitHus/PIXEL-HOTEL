// node e2e/tools/studio-plinth.mjs. Seed only a fresh local tavern, then use real taps and mouse clicks.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const out = fileURLToPath(new URL('../../tools/out/studio-plinth/', import.meta.url));
await mkdir(out, { recursive: true });

async function seed() {
  const { api, me } = window.__ph3d;
  const state = api.state;
  const room = state.rooms.find(r => r.id === state.tavern.roomId);
  Object.assign(state.player.materials, { sunvault: 2, stillfrost: 1, sevenfold: 1, cinderheart: 1 });
  const uid = state.nextUid++;
  state.items.push({ uid, typeId: 'jewel_plinth', ownerId: state.player.id, roomId: null, x: 0, y: 0, facing: 'down', onItemUid: null });
  const { x, z } = me.c.root.position;
  const spots = [];
  for (let y = 16; y < room.h; y += 32) for (let i = 16; i < room.w; i += 32) {
    spots.push({ x: i, y, d: Math.hypot(i - x * 32 - 64, y - z * 32 + 48) });
  }
  for (const { x, y } of spots.sort((a, b) => a.d - b.d)) {
    if (await api.placeItem(uid, { center: { x, y }, facing: 'down', snap: true })) return uid;
  }
  throw new Error('No space for a plinth');
}

async function play(browser, url, width, height, touch) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch,
    reducedMotion: touch ? 'no-preference' : 'reduce', serviceWorkers: 'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const press = button => touch ? button.tap() : button.click();
  const select = name => press(page.locator('.showcase-choice').filter({ hasText: name }));
  const displayed = name => page.waitForFunction(n => document.querySelector('.plinth-label strong')?.textContent === n, name);
  const shot = async label => {
    await page.waitForTimeout(500);
    await page.screenshot({ path: out + width + '-' + label + '.png', timeout: 90000 });
  };
  await page.addInitScript(() => localStorage.setItem('ph3d:updateLettersOff', '1'));
  await page.goto(url + 'three.html?e2e&hour=15&stage=0');
  await page.getByLabel('Display name').fill('Tess', { timeout: 60000 });
  await press(page.getByText('Open my tavern', { exact: true }));
  await page.waitForFunction(() => window.__ph3d?.view.room.kind === 'shop', null, { timeout: 60000 });
  const uid = await page.evaluate(seed);
  const open = () => page.evaluate(u => window.__ph3d.showcase.open(u), uid);
  await open();
  await displayed('Empty');
  await shot('empty');
  await select('Sunvault');
  await displayed('Sunvault');
  await shot('swap');
  assert.equal(await page.locator('.showcase-choice').filter({ hasText: 'Sunvault' }).count(), 0);
  const fits = await page.locator('.showcase-choice,.plinth-display .showcase-off').evaluateAll(all =>
    all.every(b => b.offsetHeight >= 44 && b.offsetWidth >= 44 && b.scrollWidth <= b.clientWidth));
  assert.ok(fits, 'Small or clipped plinth action');
  await select('Stillfrost');
  await displayed('Stillfrost');
  // Observe from before the close gesture, including frames drawn while Playwright waits for the click to settle.
  await page.evaluate(() => {
    window.heights = [];
    const sample = () => {
      const pieces = window.__ph3d.stage.scene.getObjectByName('showcase-things');
      const cube = pieces.children.flatMap(g => g.children).find(c => typeof c.userData.spin === 'number');
      if (cube) window.heights.push(cube.position.y - cube.userData.spin);
      window.frame = requestAnimationFrame(sample);
    };
    sample();
  });
  await press(page.locator('.showcase-panel .panel-close'));
  await page.waitForTimeout(1500);
  const heights = await page.evaluate(() => { cancelAnimationFrame(window.frame); return window.heights; });
  assert.ok(heights.length, 'No jewel in the room');
  const peak = Math.max(...heights);
  assert.ok(touch ? peak > 0.03 : peak === 0, 'Unexpected jewel lift ' + peak);
  assert.ok(Math.abs(heights.at(-1)) < 0.03, 'Jewel did not settle');
  await shot('room');
  await open();
  await displayed('Stillfrost');
  await press(page.locator('.plinth-display .showcase-off'));
  await displayed('Empty');
  const counts = await page.evaluate(() => {
    const { sunvault, stillfrost } = window.__ph3d.api.state.player.materials;
    return [sunvault, stillfrost];
  });
  assert.deepEqual(counts, [2, 1]);
  assert.deepEqual(errors, []);
  console.log(width, 'display, swap, retrieve passed. Peak lift', peak);
  await page.close();
}

const server = await createServer({ root: fileURLToPath(new URL('../../client', import.meta.url)),
  logLevel: 'warn', server: { host: '127.0.0.1', port: 0, open: false, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  await play(browser, server.resolvedUrls.local[0], 320, 658, true);
  await play(browser, server.resolvedUrls.local[0], 1024, 640, false);
} finally {
  await browser?.close();
  await server.close();
}
