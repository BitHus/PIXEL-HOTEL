// Read-only production check. A client-only release can leave the server on an older commit.
// node tools/studio-live.mjs [--client <version.json build>] [--server <server commit>] [--play]
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';

async function get(url) {
  const res = await fetch(url, {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  assert.equal(res.status, 200, `${url} returned HTTP ${res.status}`);
  return res.text();
}

async function check() {
  const { values } = parseArgs({ options: { client: { type: 'string' }, server: { type: 'string' }, play: { type: 'boolean' } } });
  if (values.server !== undefined) assert.match(values.server, /^[0-9a-f]{7,40}$/);
  if (values.client !== undefined) assert.match(values.client, /^[0-9a-f]{16}$/);
  const config = readFileSync(new URL('../shared/src/config/player.ts', import.meta.url), 'utf8');
  const save = Number(config.match(/^export const SAVE_VERSION = (\d+);/m)?.[1]);
  assert.ok(Number.isInteger(save), 'Cannot read local SAVE_VERSION');
  const [html, version, health] = await Promise.all([
    get('https://pocketbarrel.com/'),
    get('https://pocketbarrel.com/version.json').then(JSON.parse),
    get('https://server.pocketbarrel.com/api/health').then(JSON.parse),
  ]);
  console.log(`HTTP 200 • client ${version.build} • server ${health.build} • SAVE ${health.saveVersion} (local ${save})`);
  assert.equal(health.ok, true, 'Server unhealthy');
  assert.equal(health.saveVersion, save, 'Server and checkout SAVE_VERSION differ');
  assert.match(version.build, /^[0-9a-f]{16}$/);
  assert.equal(html.match(/<meta name="pb-build" content="([^"]+)"/)?.[1], version.build,
    'Home page and version.json disagree');
  if (values.client) assert.equal(version.build, values.client, `Expected client build ${values.client}`);
  if (values.play) await playTitle(version.build);
  if (values.server) assert.ok(health.build?.startsWith(values.server), `Expected server commit ${values.server}`);
}

// Fresh, read-only browser. Stop at the next screen before choosing a character or an account.
async function playTitle(build) {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort());
    await page.routeWebSocket('**/*', socket => socket.close());
    await page.goto('https://pocketbarrel.com/', { waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('meta[name=pb-build]').getAttribute('content'), build);
    const play = page.locator('.title3d-play');
    await play.waitFor({ timeout: 60000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'tools/out/live-title-' + build + '.png' });
    // The title button pulses continuously. Tap its visible centre like a player.
    const box = await play.boundingBox();
    assert.ok(box);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.locator('.title3d').waitFor({ state: 'hidden', timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'tools/out/live-play-' + build + '.png' });
    assert.deepEqual(errors, []);
    console.log('Live Play opened, touch 360px');
  } finally { await browser.close(); }
}

check().catch(error => {
  console.error(error.message, error.cause?.code ?? '');
  process.exitCode = 1;
});
